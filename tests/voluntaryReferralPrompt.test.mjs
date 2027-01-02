import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const REPO_ROOT = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") {
      return {
        shortCircuit: true,
        url: "data:text/javascript,export default undefined;",
      };
    }
    if (specifier.startsWith("@/")) {
      const targetBase = path.join(REPO_ROOT, specifier.slice(2));
      for (const candidate of [
        `${targetBase}.ts`,
        `${targetBase}.tsx`,
        path.join(targetBase, "index.ts"),
      ]) {
        if (fs.existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier) &&
      context.parentURL?.startsWith("file:")
    ) {
      const parentDir = path.dirname(
        new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1")
      );
      const targetBase = path.resolve(parentDir, specifier);
      for (const candidate of [`${targetBase}.ts`, path.join(targetBase, "index.ts")]) {
        if (fs.existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const rp = await import("../lib/referralPrompt.ts");
const bi = await import("../lib/admin/businessDashboard.ts");
const utmReport = await import("../lib/admin/utmReport.ts");

function createMockClient({
  user = { id: "u-1" },
  authError = null,
  rpcResult = { should_show: true },
  rpcError = null,
  rpcThrow = false,
} = {}) {
  const calls = [];
  return {
    calls,
    auth: {
      async getUser() {
        return { data: { user }, error: authError };
      },
    },
    async rpc(fn, args) {
      calls.push({ fn, args });
      if (rpcThrow) throw new Error("network down");
      return { data: rpcResult, error: rpcError };
    },
  };
}

test("BI.1C fetchMyReferralPromptShouldShow fails closed on anon, errors, and invalid shapes", async () => {
  assert.equal(await rp.fetchMyReferralPromptShouldShow(createMockClient({ user: null })), false);
  assert.equal(await rp.fetchMyReferralPromptShouldShow(createMockClient({ authError: new Error("x") })), false);
  assert.equal(await rp.fetchMyReferralPromptShouldShow(createMockClient({ rpcError: { message: "err" } })), false);
  assert.equal(await rp.fetchMyReferralPromptShouldShow(createMockClient({ rpcThrow: true })), false);
  assert.equal(await rp.fetchMyReferralPromptShouldShow(createMockClient({ rpcResult: null })), false);
  assert.equal(await rp.fetchMyReferralPromptShouldShow(createMockClient({ rpcResult: { should_show: false } })), false);
  assert.equal(await rp.fetchMyReferralPromptShouldShow(createMockClient({ rpcResult: { should_show: "true" } })), false);

  const okClient = createMockClient({ rpcResult: { should_show: true } });
  assert.equal(await rp.fetchMyReferralPromptShouldShow(okClient), true);
  assert.equal(okClient.calls.length, 1);
  assert.equal(okClient.calls[0].fn, "get_my_referral_prompt_status");
});

test("BI.1C submitMyReferralPrompt validates allowlist and handles save, dismiss, race outcomes, and errors", async () => {
  // All 7 allowlisted values succeed
  for (const val of rp.ALLOWED_REFERRAL_SOURCES) {
    const client = createMockClient({ rpcResult: { status: "saved" } });
    const res = await rp.submitMyReferralPrompt(client, "save", `  ${val.toUpperCase()}  `);
    assert.deepEqual(res, { ok: true, status: "saved" });
    assert.deepEqual(client.calls[0], {
      fn: "submit_my_referral_source",
      args: { p_action: "save", p_referral_source: val },
    });
  }

  // Invalid values rejected BEFORE RPC call
  for (const bad of ["", "   ", null, "tiktok", "constructor", "<script>"]) {
    const client = createMockClient({ rpcResult: { status: "saved" } });
    const res = await rp.submitMyReferralPrompt(client, "save", bad);
    assert.deepEqual(res, { ok: false, code: "invalid_input" });
    assert.equal(client.calls.length, 0);
  }

  // Invalid action rejected BEFORE RPC call
  const badActionClient = createMockClient();
  assert.deepEqual(await rp.submitMyReferralPrompt(badActionClient, "delete", "google"), {
    ok: false,
    code: "invalid_input",
  });
  assert.equal(badActionClient.calls.length, 0);

  // Dismiss always sends p_referral_source: null
  const dismissClient = createMockClient({ rpcResult: { status: "dismissed" } });
  assert.deepEqual(await rp.submitMyReferralPrompt(dismissClient, "dismiss", "google"), {
    ok: true,
    status: "dismissed",
  });
  assert.deepEqual(dismissClient.calls[0], {
    fn: "submit_my_referral_source",
    args: { p_action: "dismiss", p_referral_source: null },
  });

  // Anon blocked BEFORE RPC call
  const anonClient = createMockClient({ user: null });
  assert.deepEqual(await rp.submitMyReferralPrompt(anonClient, "save", "google"), {
    ok: false,
    code: "unauthenticated",
  });
  assert.equal(anonClient.calls.length, 0);

  // Idempotent terminal statuses pass through cleanly
  for (const outcome of ["already_answered", "already_dismissed", "no_profile"]) {
    const client = createMockClient({ rpcResult: { status: outcome } });
    assert.deepEqual(await rp.submitMyReferralPrompt(client, "dismiss"), {
      ok: true,
      status: outcome,
    });
  }

  // RPC errors & unknown status return rpc_error
  assert.deepEqual(
    await rp.submitMyReferralPrompt(createMockClient({ rpcError: { message: "boom" } }), "save", "google"),
    { ok: false, code: "rpc_error" }
  );
  assert.deepEqual(
    await rp.submitMyReferralPrompt(createMockClient({ rpcThrow: true }), "dismiss"),
    { ok: false, code: "rpc_error" }
  );
  assert.deepEqual(
    await rp.submitMyReferralPrompt(createMockClient({ rpcResult: { status: "weird" } }), "dismiss"),
    { ok: false, code: "rpc_error" }
  );
});

test("BI.1C integration: dismissed prompt is NOT counted as referral declaration in BI.1 dashboard or CSV", async () => {
  const profiles = [
    { id: "u-answered", referral_source: "linkedin", referral_prompt_dismissed_at: null, created_at: "2026-12-20T10:00:00Z" },
    { id: "u-dismissed", referral_source: null, referral_prompt_dismissed_at: "2026-12-25T10:00:00Z", created_at: "2026-12-20T10:00:00Z" },
    { id: "u-pending", referral_source: null, referral_prompt_dismissed_at: null, created_at: "2026-12-20T10:00:00Z" },
  ];

  const dashClient = {
    from(table) {
      return {
        select() {
          return {
            order() {
              return {
                async range(from, to) {
                  const rows = table === "profiles" ? profiles : [];
                  return { data: rows.slice(from, to + 1), count: rows.length, error: null };
                },
              };
            },
          };
        },
      };
    },
    auth: {
      admin: {
        async listUsers() {
          return { data: { users: [], total: 0 }, error: null };
        },
      },
    },
  };

  const dashReport = await bi.fetchBusinessDashboardReport(
    { now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: dashClient }
  );
  assert.equal(dashReport.referrals.accountsWithReferral, 1);
  assert.equal(dashReport.referrals.accountsWithoutReferral, 2);

  const csv = utmReport.buildUtmCsv([
    {
      userId: "u-answered",
      createdAt: "2026-12-20T10:00:00Z",
      email: "a@example.test",
      fullName: "A",
      role: "user",
      companyId: null,
      companyName: null,
      companyPlan: null,
      companyVerified: false,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      utmCapturedAt: null,
      referralSource: "linkedin",
    },
    {
      userId: "u-dismissed",
      createdAt: "2026-12-20T10:00:00Z",
      email: "b@example.test",
      fullName: "B",
      role: "user",
      companyId: null,
      companyName: null,
      companyPlan: null,
      companyVerified: false,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      utmCapturedAt: null,
      referralSource: null,
    },
  ]);
  assert.ok(csv.includes('"linkedin"'));
  assert.ok(csv.includes('""'));
  assert.ok(!csv.includes("referral_prompt_dismissed_at"));
});

test("BI.1C i18n parity across all 7 languages and UTF-8 without BOM", async () => {
  const { getDictionary } = await import("../lib/i18n/getDictionary.ts");
  const locales = ["pl", "en", "de", "uk", "es", "fr", "zh"];
  const expectedKeys = [
    "badge",
    "title",
    "description",
    "placeholder",
    "save",
    "saving",
    "skip",
    "skipping",
    "errorSelect",
    "errorGeneric",
  ];
  const expectedValues = [...rp.ALLOWED_REFERRAL_SOURCES].sort();

  for (const locale of locales) {
    const filePath = path.join(REPO_ROOT, "lib", "i18n", "dictionaries", `${locale}.ts`);
    const buf = fs.readFileSync(filePath);
    assert.ok(!(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf), `${locale}.ts has UTF-8 BOM`);

    const dict = getDictionary(locale);
    assert.ok(dict.panel.referralPrompt, `${locale} missing panel.referralPrompt`);
    for (const key of expectedKeys) {
      assert.equal(typeof dict.panel.referralPrompt[key], "string");
      assert.ok(dict.panel.referralPrompt[key].trim().length > 0, `${locale}.panel.referralPrompt.${key} empty`);
    }
    const optValues = dict.auth.register.referralOptions.map((o) => o.value).sort();
    assert.deepEqual(optValues, expectedValues, `${locale} referralOptions mismatch`);
  }

  // Exact requested Polish labels
  const pl = getDictionary("pl");
  assert.equal(pl.panel.referralPrompt.title, "Skąd dowiedziałeś się o WolneMoce?");
  assert.equal(pl.panel.referralPrompt.save, "Zapisz odpowiedź");
  assert.equal(pl.panel.referralPrompt.skip, "Pomiń");
});

test("BI.1C static hygiene: no cookies, localStorage, UTM, service_role, or free-text input", () => {
  const files = [
    "lib/referralPrompt.ts",
    "app/(legacy)/panel/referralPromptActions.ts",
    "components/panel/VoluntaryReferralPrompt.tsx",
  ];
  for (const rel of files) {
    const src = fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");
    for (const banned of [
      "document.cookie",
      "localStorage",
      "sessionStorage",
      "utm_source",
      "utm_medium",
      "createAdminClient",
      "SUPABASE_SERVICE_ROLE_KEY",
      "<textarea",
      'type="text"',
      "p_user_id",
    ]) {
      assert.ok(!src.includes(banned), `Banned pattern "${banned}" in ${rel}`);
    }
  }
});

test("BI.1C unified Polish referral source labels match between /admin/pozyskanie and Business Dashboard while CSV preserves technical codes", async () => {
  const expectedLabels = {
    facebook: "Facebook",
    instagram: "Instagram",
    linkedin: "LinkedIn",
    google: "Wyszukiwarka Google",
    recommendation: "Polecenie / znajomy",
    industry_event: "Targi / wydarzenie branżowe",
    other: "Inne",
  };

  assert.deepEqual({ ...rp.REFERRAL_SOURCE_LABELS_PL }, expectedLabels);
  assert.deepEqual({ ...bi.ALLOWED_REFERRAL_LABELS }, expectedLabels);

  for (const [code, label] of Object.entries(expectedLabels)) {
    assert.equal(rp.getReferralSourceLabel(code), label);
    assert.equal(rp.getReferralSourceLabel(`  ${code.toUpperCase()}  `), label);
  }
  assert.equal(rp.getReferralSourceLabel("unknown_raw"), "Nieznane źródło");
  assert.equal(rp.getReferralSourceLabel("constructor"), "Nieznane źródło");
  assert.equal(rp.getReferralSourceLabel(null), "Nieznane źródło");

  // Business Dashboard uses unified labels in bySource
  const profiles = Object.keys(expectedLabels).map((code, idx) => ({
    id: `u-${idx}`,
    referral_source: code,
    created_at: "2026-12-20T10:00:00Z",
  }));
  const dashClient = {
    from(table) {
      return {
        select() {
          return {
            order() {
              return {
                async range(from, to) {
                  const rows = table === "profiles" ? profiles : [];
                  return { data: rows.slice(from, to + 1), count: rows.length, error: null };
                },
              };
            },
          };
        },
      };
    },
    auth: {
      admin: {
        async listUsers() {
          return { data: { users: [], total: 0 }, error: null };
        },
      },
    },
  };
  const dashReport = await bi.fetchBusinessDashboardReport(
    { now: new Date("2027-01-01T12:00:00Z") },
    { adminClient: dashClient }
  );
  const dashByCode = Object.fromEntries(
    dashReport.referrals.bySource.map((item) => [item.code, item.label])
  );
  assert.deepEqual(dashByCode, expectedLabels);

  // /admin/pozyskanie renders unified labels via getReferralSourceLabel
  const pozyskanieSrc = fs.readFileSync(
    path.join(REPO_ROOT, "app/(legacy)/admin/pozyskanie/page.tsx"),
    "utf8"
  );
  assert.match(pozyskanieSrc, /getReferralSourceLabel\(item\.label\)/);
  assert.match(pozyskanieSrc, /getReferralSourceLabel\(row\.referralSource\)/);

  // CSV export strictly keeps raw technical codes (never localized display labels)
  const csv = utmReport.buildUtmCsv(
    Object.keys(expectedLabels).map((code, idx) => ({
      userId: `u-${idx}`,
      createdAt: "2026-12-20T10:00:00Z",
      email: `u${idx}@example.test`,
      fullName: `User ${idx}`,
      role: "user",
      companyId: null,
      companyName: null,
      companyPlan: null,
      companyVerified: false,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      utmCapturedAt: null,
      referralSource: code,
    }))
  );
  for (const [code, label] of Object.entries(expectedLabels)) {
    assert.ok(csv.includes(`"${code}"`), `CSV missing technical code ${code}`);
    if (code !== label.toLowerCase()) {
      assert.ok(!csv.includes(`"${label}"`), `CSV unexpectedly contains display label ${label}`);
    }
  }
});

test("BI.1C legal documents reflect post-login optional survey + dismissal across all 7 locales without altering governance or UTM Safe Mode", async () => {
  const { LEGAL_LOCALES, LEGAL_DOCUMENTS_META } = await import("../lib/legal/governance.ts");
  const { getPrivacyPolicyDocument } = await import("../lib/legal/privacy/index.ts");
  const { getCookiePolicyDocument } = await import("../lib/legal/cookies/index.ts");
  const {
    getTransitionalPrivacyPolicyDocument,
    getTransitionalCookiePolicyDocument,
  } = await import("../lib/legal/transitionalPublicPolicies.ts");

  // Governance / approval status untouched
  assert.equal(LEGAL_DOCUMENTS_META.privacy.approvalStatus, "draft_pending_review");
  assert.equal(LEGAL_DOCUMENTS_META.cookies.approvalStatus, "draft_pending_review");

  const plPrivacyText = getPrivacyPolicyDocument("pl")
    .sections.flatMap((s) => [...s.paragraphs, ...(s.bullets ?? [])])
    .join("\n");
  assert.ok(plPrivacyText.includes("podczas rejestracji lub jednorazowo po zalogowaniu w panelu"));
  assert.ok(plPrivacyText.includes("pominąć"));
  assert.ok(plPrivacyText.includes("zapobieganiu ponownemu wyświetlaniu ankiety"));

  const plTransitionalPrivacyText = getTransitionalPrivacyPolicyDocument("pl")
    .sectionsBeforeProjects.flatMap((s) => [...s.paragraphs, ...(s.bullets ?? [])])
    .join("\n");
  assert.ok(
    plTransitionalPrivacyText.includes("podczas rejestracji lub jednorazowo po zalogowaniu w panelu")
  );
  assert.ok(plTransitionalPrivacyText.includes("zapobieganiu ponownemu wyświetlaniu ankiety"));

  // None of the 7 locales restrict the survey exclusively to the registration form
  const staleRegistrationOnlyPhrases = [
    "w formularzu rejestracji pozostaje dostępna",
    "w formularzu rejestracji jest dobrowolną deklaracją",
    "on the registration form remains available",
    "on the registration form is a voluntary user declaration",
    "im Registrierungsformular bleibt als unabhängige",
    "im Registrierungsformular ist eine freiwillige Angabe",
    "у формі реєстрації залишається доступним",
    "у формі реєстрації є добровільною відповіддю",
    "del formulario de registro sigue disponible",
    "del formulario de registro es una declaración voluntaria",
    "du formulaire d’inscription demeure disponible",
    "du formulaire d’inscription constitue une déclaration volontaire",
    "注册表单中的自愿问卷",
    "注册表单中的“您是如何得知我们的？”下拉框",
  ];

  for (const locale of LEGAL_LOCALES) {
    const texts = [
      getPrivacyPolicyDocument(locale)
        .sections.flatMap((s) => [...s.paragraphs, ...(s.bullets ?? [])])
        .join("\n"),
      getCookiePolicyDocument(locale)
        .sections.flatMap((s) => [...s.paragraphs, ...(s.bullets ?? [])])
        .join("\n"),
      getTransitionalPrivacyPolicyDocument(locale)
        .sectionsBeforeProjects.flatMap((s) => [...s.paragraphs, ...(s.bullets ?? [])])
        .join("\n"),
      getTransitionalCookiePolicyDocument(locale)
        .sections.flatMap((s) => [...s.paragraphs, ...(s.bullets ?? [])])
        .join("\n"),
    ];
    for (const txt of texts) {
      assert.ok(txt.includes("referral_source"), `Missing referral_source in legal doc for ${locale}`);
      for (const stale of staleRegistrationOnlyPhrases) {
        assert.ok(!txt.includes(stale), `Stale registration-only phrase "${stale}" in ${locale}`);
      }
    }
  }
});
