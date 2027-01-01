import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const REPO_ROOT = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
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

const governance = await import("../lib/legal/governance.ts");
const privacyModule = await import("../lib/legal/privacy/index.ts");
const cookiesModule = await import("../lib/legal/cookies/index.ts");
const transitional = await import("../lib/legal/transitionalPublicPolicies.ts");

const {
  LEGAL_LOCALES,
  LEGAL_DOCUMENTS_META,
  evaluateLegalPublicationGate,
  isLegalDocumentPublishable,
  isStableLegalVersion,
  parseStrictIsoCalendarDate,
  getUtcCalendarDateString,
} = governance;

function makeApprovedMeta(overrides = {}) {
  return {
    documentId: "wm-privacy-policy",
    version: "2.0.0",
    sourceLocale: "pl",
    effectiveDate: "2026-06-01",
    approvalStatus: "approved",
    translationStatus: {
      pl: "source",
      en: "verified",
      de: "verified",
      uk: "verified",
      es: "verified",
      fr: "verified",
      zh: "verified",
    },
    ...overrides,
  };
}

function flattenSections(sections) {
  return sections
    .flatMap((section) => [
      section.title,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.afterBulletsParagraphs ?? []),
    ])
    .join("\n");
}

test("LPB-01: Current repository draft metadata is strictly rejected across all 7 locales", () => {
  for (const docMeta of [LEGAL_DOCUMENTS_META.privacy, LEGAL_DOCUMENTS_META.cookies]) {
    assert.equal(docMeta.approvalStatus, "draft_pending_review");
    assert.equal(docMeta.effectiveDate, null);
    assert.equal(docMeta.version, "2.0.0-draft");

    for (const locale of LEGAL_LOCALES) {
      const gate = evaluateLegalPublicationGate(docMeta, locale, "2026-06-01");
      assert.equal(gate.publishable, false, `Expected reject for ${docMeta.documentId}/${locale}`);
      assert.equal(gate.reason, "unapproved_status");
      assert.equal(isLegalDocumentPublishable(docMeta, locale, "2026-06-01"), false);
    }
  }
});

test("LPB-02: Draft status, missing/empty/malformed dates, invalid calendar dates and bad leap years fail closed", () => {
  const ref = "2026-06-01";

  assert.deepEqual(
    evaluateLegalPublicationGate(
      makeApprovedMeta({ approvalStatus: "draft_pending_review" }),
      "pl",
      ref
    ),
    { publishable: false, reason: "unapproved_status" }
  );

  for (const badDate of [
    null,
    undefined,
    "",
    "   ",
    "2026-6-1",
    "01-06-2026",
    "2026/06/01",
    "2026-06-01T00:00:00Z",
    "2026-06-01 ",
    "not-a-date",
  ]) {
    assert.equal(parseStrictIsoCalendarDate(badDate), null, `Date should be invalid: ${String(badDate)}`);
    const res = evaluateLegalPublicationGate(
      makeApprovedMeta({ effectiveDate: badDate }),
      "pl",
      ref
    );
    assert.equal(res.publishable, false, `Expected deny for date=${String(badDate)}`);
    assert.equal(res.reason, "missing_or_invalid_effective_date");
  }

  for (const nonExistentDate of [
    "2026-04-31",
    "2026-02-30",
    "2026-02-31",
    "2026-13-01",
    "2026-00-10",
    "2026-01-00",
    "2025-02-29",
    "2026-02-29",
    "2100-02-29",
  ]) {
    assert.equal(
      parseStrictIsoCalendarDate(nonExistentDate),
      null,
      `Calendar date must not normalize: ${nonExistentDate}`
    );
    const res = evaluateLegalPublicationGate(
      makeApprovedMeta({ effectiveDate: nonExistentDate }),
      "pl",
      ref
    );
    assert.equal(res.publishable, false);
    assert.equal(res.reason, "missing_or_invalid_effective_date");
  }

  assert.equal(parseStrictIsoCalendarDate("2024-02-29"), "2024-02-29");
  assert.equal(parseStrictIsoCalendarDate("2000-02-29"), "2000-02-29");
  assert.equal(
    isLegalDocumentPublishable(makeApprovedMeta({ effectiveDate: "2024-02-29" }), "pl", ref),
    true
  );
});

test("LPB-03: Future effectiveDate is denied; equal and past UTC effectiveDate are allowed", () => {
  const ref = "2026-06-01";

  assert.deepEqual(
    evaluateLegalPublicationGate(makeApprovedMeta({ effectiveDate: "2026-06-02" }), "pl", ref),
    { publishable: false, reason: "future_effective_date" }
  );

  assert.deepEqual(
    evaluateLegalPublicationGate(makeApprovedMeta({ effectiveDate: "2026-06-01" }), "pl", ref),
    {
      publishable: true,
      locale: "pl",
      effectiveDate: "2026-06-01",
      referenceDate: "2026-06-01",
    }
  );

  assert.deepEqual(
    evaluateLegalPublicationGate(makeApprovedMeta({ effectiveDate: "2026-05-15" }), "pl", ref),
    {
      publishable: true,
      locale: "pl",
      effectiveDate: "2026-05-15",
      referenceDate: "2026-06-01",
    }
  );

  const utcDate = new Date("2026-06-01T23:59:59.999Z");
  assert.equal(getUtcCalendarDateString(utcDate), "2026-06-01");
  assert.equal(
    isLegalDocumentPublishable(makeApprovedMeta({ effectiveDate: "2026-06-01" }), "pl", utcDate),
    true
  );
  assert.equal(
    isLegalDocumentPublishable(makeApprovedMeta({ effectiveDate: "2026-06-02" }), "pl", utcDate),
    false
  );

  assert.deepEqual(
    evaluateLegalPublicationGate(makeApprovedMeta(), "pl", new Date("invalid")),
    { publishable: false, reason: "invalid_reference_date" }
  );
  assert.deepEqual(
    evaluateLegalPublicationGate(makeApprovedMeta(), "pl", "2026-02-29"),
    { publishable: false, reason: "invalid_reference_date" }
  );
});

test("LPB-04: Strict MAJOR.MINOR.PATCH version validation rejects prereleases, arbitrary strings, whitespace and non-canonical formats", () => {
  const ref = "2026-06-01";

  for (const goodVersion of ["1.0.0", "2.0.0", "2.1.15", "10.0.3", "3.12.0"]) {
    assert.equal(isStableLegalVersion(goodVersion), true, `Expected valid stable version: ${goodVersion}`);
    assert.equal(
      isLegalDocumentPublishable(makeApprovedMeta({ version: goodVersion }), "pl", ref),
      true,
      `Gate should accept stable version ${goodVersion}`
    );
  }

  for (const badVersion of [
    "banana",
    "2.0.0-rc.1",
    "2.0.0-beta",
    "2.0.0-beta.2",
    "2.0.0-alpha",
    "2.0.0-alpha.1",
    "2.0.0-draft",
    "2.0.0-DRAFT",
    "2.0.0-pre",
    "2.0.0+build.1",
    "draft",
    "2",
    "2.0",
    "2.0.0.0",
    "0.0.0",
    "0.1.0",
    "01.0.0",
    "2.01.0",
    "2.0.01",
    "v2.0.0",
    " 2.0.0",
    "2.0.0 ",
    " 2.0.0 ",
    "2.0.0\n",
    "2. 0.0",
    "",
    "   ",
    null,
    undefined,
  ]) {
    assert.equal(
      isStableLegalVersion(badVersion),
      false,
      `Expected invalid version rejected: ${String(badVersion)}`
    );
    assert.deepEqual(
      evaluateLegalPublicationGate(makeApprovedMeta({ version: badVersion }), "pl", ref),
      { publishable: false, reason: "draft_or_invalid_version" },
      `Gate must deny version=${String(badVersion)} with draft_or_invalid_version`
    );
  }
});

test("LPB-05: Source locale status is mandatory even when publishing a verified foreign locale, while other unverified locales do not block it", () => {
  const ref = "2026-06-01";

  // Single verified foreign locale CAN be published while another locale is still pending
  const partialApproved = makeApprovedMeta({
    translationStatus: {
      pl: "source",
      en: "verified",
      de: "ai_draft_pending_review",
      uk: "ai_draft_pending_review",
      es: "ai_draft_pending_review",
      fr: "ai_draft_pending_review",
      zh: "ai_draft_pending_review",
    },
  });
  assert.equal(isLegalDocumentPublishable(partialApproved, "pl", ref), true);
  assert.equal(isLegalDocumentPublishable(partialApproved, "en", ref), true);
  assert.deepEqual(evaluateLegalPublicationGate(partialApproved, "de", ref), {
    publishable: false,
    reason: "unverified_translation",
  });

  // Missing or invalid source locale ("pl") blocks publishing even a verified foreign locale ("en")
  for (const brokenSourceStatuses of [
    { en: "verified" },
    { pl: undefined, en: "verified" },
    { pl: "ai_draft_pending_review", en: "verified" },
    { pl: "invalid_status", en: "verified" },
  ]) {
    assert.deepEqual(
      evaluateLegalPublicationGate(
        makeApprovedMeta({ translationStatus: brokenSourceStatuses }),
        "en",
        ref
      ),
      { publishable: false, reason: "unverified_translation" }
    );
  }

  // Non-PL cannot use "source" status
  assert.deepEqual(
    evaluateLegalPublicationGate(
      makeApprovedMeta({
        translationStatus: { ...makeApprovedMeta().translationStatus, en: "source" },
      }),
      "en",
      ref
    ),
    { publishable: false, reason: "unverified_translation" }
  );

  // Unknown locales & incomplete metadata
  for (const badLocale of ["it", "ru", "PL", "", null, undefined, "__proto__", "toString"]) {
    assert.deepEqual(evaluateLegalPublicationGate(makeApprovedMeta(), badLocale, ref), {
      publishable: false,
      reason: "unknown_locale",
    });
  }

  for (const badMeta of [
    null,
    undefined,
    {},
    makeApprovedMeta({ documentId: "" }),
    makeApprovedMeta({ sourceLocale: "en" }),
    makeApprovedMeta({ translationStatus: undefined }),
  ]) {
    assert.deepEqual(evaluateLegalPublicationGate(badMeta, "pl", ref), {
      publishable: false,
      reason: "invalid_metadata",
    });
  }
});

test("LPB-06: Both public resolvers select transitional policies on all negative cases and Release 3 only when gate passes", () => {
  const ref = "2026-06-01";

  // Default repository draft metadata
  for (const locale of LEGAL_LOCALES) {
    assert.equal(privacyModule.getPublishedPrivacyPolicyDocument(locale), null);
    assert.equal(cookiesModule.getPublishedCookiePolicyDocument(locale), null);

    const resolvedPrivacy = privacyModule.resolvePublicPrivacyPolicy(locale);
    assert.equal(resolvedPrivacy.mode, "transitional");
    assert.equal(resolvedPrivacy.locale, locale);
    assert.equal(resolvedPrivacy.denyReason, "unapproved_status");
    assert.equal(resolvedPrivacy.document, transitional.getTransitionalPrivacyPolicyDocument(locale));

    const resolvedCookies = cookiesModule.resolvePublicCookiePolicy(locale);
    assert.equal(resolvedCookies.mode, "transitional");
    assert.equal(resolvedCookies.locale, locale);
    assert.equal(resolvedCookies.denyReason, "unapproved_status");
    assert.equal(resolvedCookies.document, transitional.getTransitionalCookiePolicyDocument(locale));
  }

  // Negative cases verified through BOTH privacy and cookie resolvers
  const negativeCases = [
    {
      label: "arbitrary string version",
      locale: "en",
      meta: makeApprovedMeta({ version: "banana" }),
      expectedReason: "draft_or_invalid_version",
    },
    {
      label: "prerelease RC version",
      locale: "de",
      meta: makeApprovedMeta({ version: "2.0.0-rc.1" }),
      expectedReason: "draft_or_invalid_version",
    },
    {
      label: "missing source locale status for foreign locale",
      locale: "fr",
      meta: makeApprovedMeta({ translationStatus: { fr: "verified" } }),
      expectedReason: "unverified_translation",
    },
    {
      label: "future effectiveDate",
      locale: "pl",
      meta: makeApprovedMeta({ effectiveDate: "2026-06-02" }),
      expectedReason: "future_effective_date",
    },
    {
      label: "unknown locale",
      locale: "it",
      meta: makeApprovedMeta(),
      expectedReason: "unknown_locale",
    },
  ];

  for (const tc of negativeCases) {
    const pNull = privacyModule.getPublishedPrivacyPolicyDocument(tc.locale, {
      meta: tc.meta,
      referenceDate: ref,
    });
    const cNull = cookiesModule.getPublishedCookiePolicyDocument(tc.locale, {
      meta: tc.meta,
      referenceDate: ref,
    });
    assert.equal(pNull, null, `Privacy getter must return null for ${tc.label}`);
    assert.equal(cNull, null, `Cookies getter must return null for ${tc.label}`);

    const pRes = privacyModule.resolvePublicPrivacyPolicy(tc.locale, {
      meta: tc.meta,
      referenceDate: ref,
    });
    const cRes = cookiesModule.resolvePublicCookiePolicy(tc.locale, {
      meta: tc.meta,
      referenceDate: ref,
    });
    assert.equal(pRes.mode, "transitional", `Privacy resolver must choose transitional for ${tc.label}`);
    assert.equal(cRes.mode, "transitional", `Cookies resolver must choose transitional for ${tc.label}`);
    assert.equal(pRes.denyReason, tc.expectedReason);
    assert.equal(cRes.denyReason, tc.expectedReason);
  }

  // Positive case when gate passes
  const approvedPrivacy = privacyModule.resolvePublicPrivacyPolicy("en", {
    meta: makeApprovedMeta({ documentId: "wm-privacy-policy", version: "2.1.0" }),
    referenceDate: ref,
  });
  assert.equal(approvedPrivacy.mode, "approved");
  assert.equal(approvedPrivacy.effectiveDate, ref);
  assert.equal(approvedPrivacy.document, privacyModule.getPrivacyPolicyDocument("en"));

  const approvedCookies = cookiesModule.resolvePublicCookiePolicy("pl", {
    meta: makeApprovedMeta({ documentId: "wm-cookie-policy", version: "2.1.0" }),
    referenceDate: ref,
  });
  assert.equal(approvedCookies.mode, "approved");
  assert.equal(approvedCookies.effectiveDate, ref);
  assert.equal(approvedCookies.document, cookiesModule.getCookiePolicyDocument("pl"));
});

test("LPB-07: Transitional policies across all 7 locales maintain structural parity, GDPR Art. 7(3)/13 disclosures, zero draft leakage and no blanket ad-profiling claims", () => {
  const forbiddenTokens = [
    "2.0.0-draft",
    "draft_pending_review",
    "ai_draft_pending_review",
    "Projekt przed zatwierdzeniem release",
    "Draft pending release approval",
    "Do ustalenia przed publikacją",
    "WolneMoce.pl",
    // Unverified unconditional ad-profiling / remarketing claims removed in FIX-02A
    "profilowania reklamowego ani remarketingu",
    "advertising profiling or remarketing",
    "Werbe-Profiling und kein Remarketing",
    "рекламного профілювання або ремаркетингу",
    "perfilado publicitario ni remarketing",
    "profilage publicitaire ni remarketing",
    "广告画像或再营销",
  ];

  const plPrivacy = transitional.getTransitionalPrivacyPolicyDocument("pl");
  const plPrivacySections = [...plPrivacy.sectionsBeforeProjects, ...plPrivacy.sectionsAfterProjects];
  const plCookies = transitional.getTransitionalCookiePolicyDocument("pl");

  for (const locale of LEGAL_LOCALES) {
    const privDoc = transitional.getTransitionalPrivacyPolicyDocument(locale);
    const cookieDoc = transitional.getTransitionalCookiePolicyDocument(locale);
    const privSections = [...privDoc.sectionsBeforeProjects, ...privDoc.sectionsAfterProjects];

    // Exact section-by-section structural parity with Polish source
    assert.equal(privSections.length, plPrivacySections.length, `Privacy section count mismatch in ${locale}`);
    assert.equal(cookieDoc.sections.length, plCookies.sections.length, `Cookies section count mismatch in ${locale}`);

    for (let i = 0; i < plPrivacySections.length; i++) {
      assert.equal(privSections[i].id, plPrivacySections[i].id, `Privacy section ID mismatch at ${i} in ${locale}`);
      assert.equal(
        privSections[i].paragraphs.length,
        plPrivacySections[i].paragraphs.length,
        `Privacy paragraph count mismatch in ${locale}/${privSections[i].id}`
      );
      assert.equal(
        (privSections[i].bullets ?? []).length,
        (plPrivacySections[i].bullets ?? []).length,
        `Privacy bullet count mismatch in ${locale}/${privSections[i].id}`
      );
      assert.equal(
        (privSections[i].afterBulletsParagraphs ?? []).length,
        (plPrivacySections[i].afterBulletsParagraphs ?? []).length,
        `Privacy afterBullets count mismatch in ${locale}/${privSections[i].id}`
      );
    }

    for (let i = 0; i < plCookies.sections.length; i++) {
      assert.equal(cookieDoc.sections[i].id, plCookies.sections[i].id, `Cookies section ID mismatch at ${i} in ${locale}`);
      assert.equal(
        cookieDoc.sections[i].paragraphs.length,
        plCookies.sections[i].paragraphs.length,
        `Cookies paragraph count mismatch in ${locale}/${cookieDoc.sections[i].id}`
      );
      assert.equal(
        (cookieDoc.sections[i].bullets ?? []).length,
        (plCookies.sections[i].bullets ?? []).length,
        `Cookies bullet count mismatch in ${locale}/${cookieDoc.sections[i].id}`
      );
      assert.equal(
        (cookieDoc.sections[i].afterBulletsParagraphs ?? []).length,
        (plCookies.sections[i].afterBulletsParagraphs ?? []).length,
        `Cookies afterBullets count mismatch in ${locale}/${cookieDoc.sections[i].id}`
      );
    }

    const privText = flattenSections(privSections);
    const cookieText = flattenSections(cookieDoc.sections);

    for (const token of forbiddenTokens) {
      assert.ok(!privText.includes(token), `Forbidden token '${token}' in transitional privacy/${locale}`);
      assert.ok(!cookieText.includes(token), `Forbidden token '${token}' in transitional cookies/${locale}`);
    }

    // Core substantive disclosures preserved across all 7 languages
    for (const required of [
      "https://www.wolnemoce.com",
      "Google Analytics 4",
      "Meta Pixel",
      "ad_storage",
      "ad_user_data",
      "ad_personalization",
      "denied",
      "399",
      "wm_utm",
      "referral_source",
      "wm_cookie_consent",
      "180",
      "Data Processing Addendum",
      "Stripe",
      "3D Secure",
      "Credos",
      "LogiMarket",
    ]) {
      assert.ok(privText.includes(required), `Missing '${required}' in transitional privacy/${locale}`);
    }
    assert.match(privText, /signed urls/i, `Missing signed URLs in transitional privacy/${locale}`);

    for (const required of [
      "https://www.wolnemoce.com",
      "Google Analytics 4",
      "Meta Pixel",
      "ad_storage",
      "ad_user_data",
      "ad_personalization",
      "denied",
      "399",
      "wm_cookie_consent",
      "180",
      "wm_utm",
      "referral_source",
      "@supabase/ssr",
      "Signed URLs",
    ]) {
      assert.ok(cookieText.includes(required), `Missing '${required}' in transitional cookies/${locale}`);
    }

    if (locale !== "pl") {
      assert.ok(
        !privText.includes("Administratorem danych osobowych"),
        `Hardcoded Polish text leaked into transitional privacy/${locale}`
      );
      assert.ok(
        !privText.includes("Automatyczna atrybucja kampanii UTM"),
        `Hardcoded Polish text leaked into transitional privacy/${locale}`
      );
      assert.ok(
        !cookieText.includes("Operatorem i administratorem Serwisu"),
        `Hardcoded Polish text leaked into transitional cookies/${locale}`
      );
      assert.ok(
        !cookieText.includes("Jakich kategorii technologii"),
        `Hardcoded Polish text leaked into transitional cookies/${locale}`
      );
    }
  }
});

test("LPB-08: Public view components enforce publication boundary and never render draft labels in transitional mode", () => {
  const privacyViewSrc = fs.readFileSync(
    path.join(REPO_ROOT, "components/views/PrivacyDocumentView.tsx"),
    "utf8"
  );
  const cookiesViewSrc = fs.readFileSync(
    path.join(REPO_ROOT, "components/views/CookiesDocumentView.tsx"),
    "utf8"
  );

  assert.ok(privacyViewSrc.includes("resolvePublicPrivacyPolicy("));
  assert.ok(!privacyViewSrc.includes("getPrivacyPolicyDocument("));
  assert.ok(!privacyViewSrc.includes("reviewStatusDraft"));
  assert.ok(!privacyViewSrc.includes("effectiveDatePending"));

  assert.ok(cookiesViewSrc.includes("resolvePublicCookiePolicy("));
  assert.ok(!cookiesViewSrc.includes("getCookiePolicyDocument("));
  assert.ok(!cookiesViewSrc.includes("reviewStatusDraft"));
  assert.ok(!cookiesViewSrc.includes("effectiveDatePending"));
  assert.ok(cookiesViewSrc.includes('section.id === "consent-management"'));
  assert.ok(cookiesViewSrc.includes("<CookieSettingsButton"));
});

test("LPB-09: All new and modified publication boundary files are valid UTF-8 without BOM or mojibake", () => {
  const files = [
    "lib/legal/governance.ts",
    "lib/legal/transitionalPublicPolicies.ts",
    "lib/legal/privacy/index.ts",
    "lib/legal/cookies/index.ts",
    "components/views/PrivacyDocumentView.tsx",
    "components/views/CookiesDocumentView.tsx",
    "tests/legalPublicationBoundary.test.mjs",
  ];
  const mojibakePattern = /\u00C3[\u0080-\u00BF]|\u00C5[\u0080-\u00BF]|\u00C4[\u0080-\u00BF]|\u00E2\u20AC/;

  for (const relPath of files) {
    const buf = fs.readFileSync(path.join(REPO_ROOT, relPath));
    assert.ok(
      !(buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf),
      `UTF-8 BOM detected in ${relPath}`
    );
    const text = buf.toString("utf8");
    assert.ok(!text.includes("\uFFFD"), `Replacement character U+FFFD in ${relPath}`);
    assert.ok(!mojibakePattern.test(text), `Suspected mojibake in ${relPath}`);
  }
});
