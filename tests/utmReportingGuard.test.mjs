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

const analytics = await import("../lib/analytics.ts");
const utm = await import("../lib/utm.ts");
const reportMod = await import("../lib/admin/utmReport.ts");

function createSyntheticAdminClient() {
  const capturedSelects = [];

  // Synthetic rows intentionally include historical UTM fields to prove the server
  // neither selects them nor leaks them into report rows even if returned by a store.
  const syntheticProfiles = [
    {
      id: "user-1",
      full_name: "Jan Kowalski",
      email: "jan@example.test",
      role: "user",
      utm_source: "secret_fb_campaign",
      utm_medium: "cpc",
      utm_campaign: "secret_q1_2026",
      utm_content: "secret_banner",
      utm_captured_at: "2026-01-10T10:00:00.000Z",
      referral_source: "linkedin",
      created_at: "2026-01-10T10:00:00.000Z",
    },
    {
      id: "user-2",
      full_name: "=SUM(1,2)",
      email: null,
      role: "user",
      utm_source: "secret_google",
      utm_medium: "paid",
      utm_campaign: "secret_q2_2026",
      utm_content: "ad_2",
      utm_captured_at: "2026-02-15T12:00:00.000Z",
      referral_source: "recommendation",
      created_at: "2026-02-15T12:00:00.000Z",
    },
    {
      id: "user-3",
      full_name: "Anna Nowak",
      email: "anna@example.test",
      role: "user",
      referral_source: null,
      created_at: "2026-03-01T08:30:00.000Z",
    },
  ];

  const syntheticCompanies = [
    {
      id: "comp-1",
      user_id: "user-1",
      name: "StalTech Sp. z o.o.",
      plan: "pro",
      is_verified: true,
    },
    {
      id: "comp-2",
      user_id: "user-2",
      name: "+CMD|' /C calc'!A0",
      plan: "free",
      is_verified: false,
    },
  ];

  const syntheticAuthUsers = [
    {
      id: "user-1",
      email: "jan@example.test",
      user_metadata: { utm_source: "auth_meta_fb", utm_campaign: "auth_meta_camp" },
    },
    {
      id: "user-2",
      email: "fallback-user2@example.test",
      user_metadata: { utm_source: "auth_meta_google" },
    },
  ];

  const adminClient = {
    from(table) {
      return {
        select(columns) {
          capturedSelects.push({ table, columns });
          const resolveData = () => {
            if (table === "profiles") {
              // Project only requested columns to simulate PostgreSQL column projection.
              const requested = columns.split(",").map((c) => c.trim());
              return {
                data: syntheticProfiles.map((row) => {
                  const projected = {};
                  for (const col of requested) {
                    if (col in row) projected[col] = row[col];
                  }
                  return projected;
                }),
                error: null,
              };
            }
            if (table === "companies") {
              return { data: syntheticCompanies, error: null };
            }
            return { data: [], error: null };
          };

          return {
            order() {
              return {
                async limit() {
                  return resolveData();
                },
              };
            },
            async limit() {
              return resolveData();
            },
          };
        },
      };
    },
    auth: {
      admin: {
        async listUsers() {
          return { data: { users: syntheticAuthUsers } };
        },
      },
    },
  };

  return { adminClient, capturedSelects };
}

function createSyntheticAuthClient({ authenticated = true, role = "admin" } = {}) {
  return {
    auth: {
      async getUser() {
        if (!authenticated) {
          return { data: { user: null }, error: null };
        }
        return { data: { user: { id: "actor-1" } }, error: null };
      },
    },
    from() {
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  return { data: { role } };
                },
              };
            },
          };
        },
      };
    },
  };
}

test("RG-01: Supabase profiles SELECT query in Safe Mode contains ZERO UTM columns", async () => {
  assert.equal(analytics.UTM_ATTRIBUTION_ENABLED, false);
  const selectStr = reportMod.getAdminAcquisitionProfilesSelect();
  for (const forbiddenCol of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_captured_at",
  ]) {
    assert.ok(!selectStr.includes(forbiddenCol), `SELECT unexpectedly includes ${forbiddenCol}`);
  }
  assert.ok(selectStr.includes("referral_source"));

  const { adminClient, capturedSelects } = createSyntheticAdminClient();
  await reportMod.fetchAdminUtmReport({}, { adminClient });

  const profilesCall = capturedSelects.find((c) => c.table === "profiles");
  assert.ok(profilesCall, "Expected profiles SELECT call");
  assert.equal(profilesCall.columns, reportMod.SAFE_MODE_PROFILES_SELECT);
  assert.doesNotMatch(
    profilesCall.columns,
    /utm_source|utm_medium|utm_campaign|utm_content|utm_captured_at/i
  );
});

test("RG-02: Historical UTM values from profiles or Auth metadata never enter report output", async () => {
  // Even if a faulty/raw store returns extra utm_* properties, Safe Mode strips them completely.
  const dirtyAdminClient = {
    from(table) {
      return {
        select() {
          const data =
            table === "profiles"
              ? [
                  {
                    id: "u-dirty",
                    full_name: "Dirty Row",
                    email: "dirty@example.test",
                    role: "user",
                    utm_source: "leaked_source",
                    utm_medium: "leaked_medium",
                    utm_campaign: "leaked_campaign",
                    utm_content: "leaked_content",
                    utm_captured_at: "2026-01-01T00:00:00.000Z",
                    referral_source: "google",
                    created_at: "2026-01-01T00:00:00.000Z",
                  },
                ]
              : [];
          return {
            order: () => ({ limit: async () => ({ data, error: null }) }),
            limit: async () => ({ data, error: null }),
          };
        },
      };
    },
    auth: {
      admin: {
        listUsers: async () => ({
          data: {
            users: [
              {
                id: "u-dirty",
                email: "dirty@example.test",
                user_metadata: { utm_source: "auth_leak", utm_campaign: "auth_camp" },
              },
            ],
          },
        }),
      },
    },
  };

  const result = await reportMod.fetchAdminUtmReport({}, { adminClient: dirtyAdminClient });
  assert.equal(result.utmReportingEnabled, false);
  assert.equal(result.rows.length, 1);
  assert.equal(result.rows[0].utmSource, null);
  assert.equal(result.rows[0].utmMedium, null);
  assert.equal(result.rows[0].utmCampaign, null);
  assert.equal(result.rows[0].utmContent, null);
  assert.equal(result.rows[0].utmCapturedAt, null);
  assert.equal(result.rows[0].referralSource, "google");
  assert.deepEqual(result.bySource, []);
  assert.deepEqual(result.byCampaign, []);
  assert.deepEqual(result.sourceOptions, []);
  assert.deepEqual(result.campaignOptions, []);
  assert.equal(JSON.stringify(result).includes("leaked_"), false);
  assert.equal(JSON.stringify(result).includes("auth_leak"), false);
});

test("RG-03: Manual source/campaign/onlyUtm filter params cannot reactivate UTM reporting or filtering", async () => {
  const { adminClient } = createSyntheticAdminClient();
  const unfiltered = await reportMod.fetchAdminUtmReport({}, { adminClient });
  const withUtmFilters = await reportMod.fetchAdminUtmReport(
    {
      source: "secret_fb_campaign",
      campaign: "secret_q1_2026",
      onlyUtm: true,
    },
    { adminClient }
  );

  assert.equal(withUtmFilters.utmReportingEnabled, false);
  assert.equal(withUtmFilters.rows.length, unfiltered.rows.length);
  assert.equal(withUtmFilters.rows.length, 3);
  assert.deepEqual(withUtmFilters.bySource, []);
  assert.deepEqual(withUtmFilters.byCampaign, []);
});

test("RG-04: CSV export omits all 5 UTM columns and any historical UTM values, and uses non-UTM filename", async () => {
  const { adminClient } = createSyntheticAdminClient();
  const res = await reportMod.executeAdminAcquisitionCsvExport({
    searchParams: new URLSearchParams("source=secret_fb_campaign&campaign=secret_q1_2026&onlyUtm=1"),
    authClient: createSyntheticAuthClient({ authenticated: true, role: "admin" }),
    fetchReport: (filters) => reportMod.fetchAdminUtmReport(filters, { adminClient }),
    nowDate: new Date("2027-01-01T14:00:00.000Z"),
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.status, 200);
  const headerLine = res.csv.replace(/^\uFEFF/, "").split("\r\n")[0];
  assert.equal(
    headerLine,
    "created_at,email,full_name,company_name,company_plan,referral_source"
  );
  for (const forbidden of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_captured_at",
    "secret_fb_campaign",
    "secret_q1_2026",
    "secret_google",
    "auth_meta_fb",
  ]) {
    assert.ok(!res.csv.includes(forbidden), `CSV unexpectedly contains ${forbidden}`);
  }
  assert.equal(
    res.headers["Content-Disposition"],
    'attachment; filename="wolnemoce-pozyskanie-2027-01-01.csv"'
  );
  assert.ok(!res.headers["Content-Disposition"].includes("utm"));
});

test("RG-05 & RG-06: Voluntary referral_source and account/company statistics remain intact", async () => {
  const { adminClient } = createSyntheticAdminClient();
  const report = await reportMod.fetchAdminUtmReport({}, { adminClient });

  assert.equal(report.totalAccounts, 3);
  assert.equal(report.accountsWithCompany, 2);
  assert.equal(report.accountsWithReferral, 2);
  assert.deepEqual(
    report.byReferralSource.map((item) => item.label).sort(),
    ["linkedin", "recommendation"]
  );
  // Preserves company details, plan, verified flag, and fallback email lookup
  assert.equal(report.rows[0].companyName, "StalTech Sp. z o.o.");
  assert.equal(report.rows[0].companyPlan, "pro");
  assert.equal(report.rows[0].companyVerified, true);
  assert.equal(report.rows[0].referralSource, "linkedin");
  assert.equal(report.rows[1].email, "fallback-user2@example.test");
  assert.equal(report.rows[1].referralSource, "recommendation");
});

test("RG-07: Unauthenticated (401) and non-admin (403) users cannot access CSV export", async () => {
  let fetchCalled = false;
  const fetchReport = async () => {
    fetchCalled = true;
    throw new Error("Should not be called for unauthorized users");
  };

  const unauthRes = await reportMod.executeAdminAcquisitionCsvExport({
    searchParams: new URLSearchParams(),
    authClient: createSyntheticAuthClient({ authenticated: false }),
    fetchReport,
  });
  assert.equal(unauthRes.ok, false);
  assert.equal(unauthRes.status, 401);
  assert.equal(unauthRes.headers["Cache-Control"], "no-store");

  const nonAdminRes = await reportMod.executeAdminAcquisitionCsvExport({
    searchParams: new URLSearchParams(),
    authClient: createSyntheticAuthClient({ authenticated: true, role: "user" }),
    fetchReport,
  });
  assert.equal(nonAdminRes.ok, false);
  assert.equal(nonAdminRes.status, 403);
  assert.equal(nonAdminRes.headers["Cache-Control"], "no-store");
  assert.equal(fetchCalled, false);
});

test("RG-08: Export preserves Cache-Control: no-store, UTF-8 BOM and CSV formula-injection escaping", async () => {
  const { adminClient } = createSyntheticAdminClient();
  const res = await reportMod.executeAdminAcquisitionCsvExport({
    searchParams: new URLSearchParams(),
    authClient: createSyntheticAuthClient({ authenticated: true, role: "admin" }),
    fetchReport: (filters) => reportMod.fetchAdminUtmReport(filters, { adminClient }),
    nowDate: new Date("2027-01-01T14:00:00.000Z"),
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.headers["Cache-Control"], "no-store");
  assert.equal(res.headers["Content-Type"], "text/csv; charset=utf-8");
  assert.ok(res.csv.startsWith("\uFEFF"), "CSV should retain UTF-8 BOM for Excel");
  // Formula-like user input (`=SUM(1,2)` and `+CMD|...`) must be prefixed with a single quote.
  assert.ok(res.csv.includes(`"'=SUM(1,2)"`), "Expected formula prefix protection on full_name");
  assert.ok(
    res.csv.includes(`"'+CMD|' /C calc'!A0"`),
    "Expected formula prefix protection on company_name"
  );
});

test("RG-09: Disabled UTM counts are null (never fake zeros) and /admin/pozyskanie hides UTM widgets and shows Safe Mode notice", async () => {
  const { adminClient } = createSyntheticAdminClient();
  const report = await reportMod.fetchAdminUtmReport({}, { adminClient });

  assert.equal(report.accountsWithUtm, null);
  assert.equal(report.companiesFromUtm, null);

  const pageSource = fs.readFileSync(
    path.join(REPO_ROOT, "app/(legacy)/admin/pozyskanie/page.tsx"),
    "utf8"
  );
  assert.match(pageSource, /UTM_SAFE_MODE_NOTICE/);
  assert.equal(
    reportMod.UTM_SAFE_MODE_NOTICE,
    "Automatyczna atrybucja kampanii UTM jest czasowo wyłączona. Dane o źródłach pozyskania pochodzą z dobrowolnych deklaracji użytkowników."
  );
  // UTM KPI cards, UTM breakdown, UTM filter form, and UTM table columns are gated behind `utmEnabled`.
  assert.match(pageSource, /\{utmEnabled \?/);
  assert.match(pageSource, /\{utmEnabled &&\s*\(report\.bySource\.length > 0/);
  assert.match(pageSource, /\{!utmEnabled \?/);
  assert.match(pageSource, /Konta z profilem firmy/);
  assert.match(pageSource, /Deklaracje „Skąd o nas wiesz\?”/);
});

test("RG-10: Safe Mode contract remains untouched (UTM_ATTRIBUTION_ENABLED=false, no SQL/auth changes)", () => {
  assert.equal(analytics.UTM_ATTRIBUTION_ENABLED, false);
  assert.equal(utm.UTM_ATTRIBUTION_ENABLED, false);
  assert.deepEqual(
    utm.resolveVerifiedServerRegistrationUtm({
      consentCookieRaw: "any",
      utmCookieRaw: "any",
      formUtm: { utm_source: "fb" },
    }),
    {}
  );
});
