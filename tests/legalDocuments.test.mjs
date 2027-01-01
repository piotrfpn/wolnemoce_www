import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { registerHooks } from "node:module";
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
      const parentDir = path.dirname(new URL(context.parentURL).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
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
const { PRIVACY_POLICY_DOCUMENTS, getPrivacyPolicyDocument } = await import("../lib/legal/privacy/index.ts");
const { COOKIE_POLICY_DOCUMENTS, getCookiePolicyDocument } = await import("../lib/legal/cookies/index.ts");
const { getDictionary } = await import("../lib/i18n/getDictionary.ts");
const { createPageMetadata } = await import("../lib/seo.ts");

const {
  LEGAL_LOCALES,
  LEGAL_CONTROLLER,
  LEGAL_TECHNICAL_CONSTANTS,
  LEGAL_DOCUMENTS_META,
  PRIVACY_SECTION_IDS,
  COOKIES_SECTION_IDS,
  SOURCE_LANGUAGE_CLAUSE,
  LEGAL_UI_LABELS,
} = governance;

function flattenPrivacyText(doc) {
  return doc.sections
    .flatMap((section) => [
      section.title,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.afterBulletsParagraphs ?? []),
    ])
    .join("\n");
}

function flattenCookieText(doc) {
  const inventoryText = doc.inventory.flatMap((row) => Object.values(row));
  const sectionText = doc.sections.flatMap((section) => [
    section.title,
    ...section.paragraphs,
    ...(section.bullets ?? []),
    ...(section.afterBulletsParagraphs ?? []),
  ]);
  return [...inventoryText, ...sectionText].join("\n");
}

test("1. All 7 locales exist for both Privacy Policy and Cookie Policy", () => {
  assert.deepEqual([...LEGAL_LOCALES], ["pl", "en", "de", "uk", "es", "fr", "zh"]);
  for (const locale of LEGAL_LOCALES) {
    assert.ok(PRIVACY_POLICY_DOCUMENTS[locale], `Missing privacy policy for ${locale}`);
    assert.ok(COOKIE_POLICY_DOCUMENTS[locale], `Missing cookie policy for ${locale}`);
    assert.equal(getPrivacyPolicyDocument(locale).locale, locale);
    assert.equal(getCookiePolicyDocument(locale).locale, locale);
    assert.ok(LEGAL_UI_LABELS[locale], `Missing UI labels for ${locale}`);
  }
});

test("2-4. Section completeness, stable IDs and exact chapter order across all 7 locales", () => {
  assert.equal(PRIVACY_SECTION_IDS.length, 16);
  assert.equal(COOKIES_SECTION_IDS.length, 10);

  for (const locale of LEGAL_LOCALES) {
    const privacy = getPrivacyPolicyDocument(locale);
    assert.deepEqual(
      privacy.sections.map((s) => s.id),
      [...PRIVACY_SECTION_IDS],
      `Privacy section IDs/order mismatch for ${locale}`
    );
    for (const section of privacy.sections) {
      assert.ok(section.title.trim().length > 3, `Empty privacy title in ${locale}/${section.id}`);
      assert.ok(section.paragraphs.length > 0, `Empty privacy paragraphs in ${locale}/${section.id}`);
      for (const p of section.paragraphs) {
        assert.ok(p.trim().length > 20, `Too short privacy paragraph in ${locale}/${section.id}`);
      }
    }

    const cookies = getCookiePolicyDocument(locale);
    assert.deepEqual(
      cookies.sections.map((s) => s.id),
      [...COOKIES_SECTION_IDS],
      `Cookie section IDs/order mismatch for ${locale}`
    );
    for (const section of cookies.sections) {
      assert.ok(section.title.trim().length > 3, `Empty cookie title in ${locale}/${section.id}`);
      assert.ok(section.paragraphs.length > 0, `Empty cookie paragraphs in ${locale}/${section.id}`);
      for (const p of section.paragraphs) {
        assert.ok(p.trim().length > 20, `Too short cookie paragraph in ${locale}/${section.id}`);
      }
    }

    assert.equal(cookies.inventory.length, 5, `Expected 5 inventory rows in ${locale}`);
    const requiredRowKeys = [
      "name",
      "purpose",
      "category",
      "storage",
      "dataScope",
      "retention",
      "triggerCondition",
      "removalCondition",
      "provider",
    ];
    for (const row of cookies.inventory) {
      for (const key of requiredRowKeys) {
        assert.ok(
          typeof row[key] === "string" && row[key].trim().length > 2,
          `Empty inventory field ${key} in ${locale}`
        );
      }
    }
    const rowNames = cookies.inventory.map((r) => r.name);
    assert.ok(rowNames.some((n) => n.includes("sb-*")), `Missing sb-* in ${locale}`);
    assert.ok(rowNames.some((n) => n === "wm_locale"), `Missing wm_locale in ${locale}`);
    assert.ok(rowNames.some((n) => n === "wm_cookie_consent"), `Missing wm_cookie_consent in ${locale}`);
    assert.ok(rowNames.some((n) => n === "rfq_draft_<offerId>"), `Missing rfq_draft_<offerId> in ${locale}`);
    assert.ok(rowNames.some((n) => n === "wm_utm"), `Missing wm_utm in ${locale}`);
  }
});

test("5-6. Shared version number, sourceLocale='pl', draft status and null effectiveDate (never build date)", () => {
  const { privacy, cookies } = LEGAL_DOCUMENTS_META;
  assert.equal(privacy.documentId, "wm-privacy-policy");
  assert.equal(cookies.documentId, "wm-cookie-policy");
  assert.equal(privacy.version, cookies.version);
  assert.ok(privacy.version.length > 0);
  assert.equal(privacy.sourceLocale, "pl");
  assert.equal(cookies.sourceLocale, "pl");
  assert.equal(privacy.effectiveDate, null);
  assert.equal(cookies.effectiveDate, null);
  assert.equal(privacy.approvalStatus, "draft_pending_review");
  assert.equal(cookies.approvalStatus, "draft_pending_review");

  for (const docMeta of [privacy, cookies]) {
    assert.equal(docMeta.translationStatus.pl, "source");
    for (const locale of LEGAL_LOCALES.filter((l) => l !== "pl")) {
      assert.equal(docMeta.translationStatus[locale], "ai_draft_pending_review");
    }
  }
});

test("7-8. Consistent controller, contact details and canonical domain across all 7 locales", () => {
  assert.equal(LEGAL_CONTROLLER.legalName, "PFConsulting Piotr Fiszer");
  assert.equal(LEGAL_CONTROLLER.nip, "7792017326");
  assert.equal(LEGAL_CONTROLLER.email, "kontakt@wolnemoce.com");
  assert.equal(LEGAL_CONTROLLER.phone, "+48 604 904 150");
  assert.equal(LEGAL_CONTROLLER.domain, "https://www.wolnemoce.com");

  for (const locale of LEGAL_LOCALES) {
    for (const [docType, text] of [
      ["privacy", flattenPrivacyText(getPrivacyPolicyDocument(locale))],
      ["cookies", flattenCookieText(getCookiePolicyDocument(locale))],
    ]) {
      assert.ok(text.includes(LEGAL_CONTROLLER.legalName), `Missing legalName in ${docType}/${locale}`);
      assert.ok(text.includes(LEGAL_CONTROLLER.address), `Missing address in ${docType}/${locale}`);
      assert.ok(text.includes(LEGAL_CONTROLLER.nip), `Missing NIP in ${docType}/${locale}`);
      assert.ok(text.includes(LEGAL_CONTROLLER.email), `Missing email in ${docType}/${locale}`);
      assert.ok(text.includes(LEGAL_CONTROLLER.phone), `Missing phone in ${docType}/${locale}`);
      assert.ok(text.includes(LEGAL_CONTROLLER.domain), `Missing domain in ${docType}/${locale}`);
      assert.ok(!text.includes("WolneMoce.pl"), `Stale domain WolneMoce.pl found in ${docType}/${locale}`);
    }
  }
});

test("9. Source-language clause matches mandated PL/EN wording and exists in all 7 locales", () => {
  assert.equal(
    SOURCE_LANGUAGE_CLAUSE.pl,
    "Niniejszy dokument został opracowany w języku polskim i udostępniony również w innych wersjach językowych. Wersja polska stanowi wersję źródłową. W przypadku rozbieżności interpretacyjnych stanowi ona punkt odniesienia, z zastrzeżeniem bezwzględnie obowiązujących przepisów prawa oraz praw przysługujących użytkownikowi."
  );
  assert.equal(
    SOURCE_LANGUAGE_CLAUSE.en,
    "This document has been prepared in Polish and is also available in other languages. The Polish version is the original source version. In the event of discrepancies in interpretation, it serves as the reference version, subject to mandatory applicable law and the rights afforded to users."
  );
  for (const locale of LEGAL_LOCALES) {
    assert.ok(
      typeof SOURCE_LANGUAGE_CLAUSE[locale] === "string" && SOURCE_LANGUAGE_CLAUSE[locale].length > 40,
      `Missing source-language clause for ${locale}`
    );
  }
});

test("10. Document views wire governance metadata, source clause, cross-links and CookieSettingsButton", () => {
  const privacyView = fs.readFileSync(
    path.join(REPO_ROOT, "components/views/PrivacyDocumentView.tsx"),
    "utf8"
  );
  const cookiesView = fs.readFileSync(
    path.join(REPO_ROOT, "components/views/CookiesDocumentView.tsx"),
    "utf8"
  );

  for (const [name, src] of [
    ["PrivacyDocumentView", privacyView],
    ["CookiesDocumentView", cookiesView],
  ]) {
    assert.ok(src.includes("SOURCE_LANGUAGE_CLAUSE[locale]"), `${name} missing SOURCE_LANGUAGE_CLAUSE`);
    assert.ok(src.includes("LEGAL_DOCUMENTS_META"), `${name} missing LEGAL_DOCUMENTS_META`);
    assert.ok(src.includes("id={section.id}"), `${name} missing stable section anchor IDs`);
    assert.ok(
      !src.includes("for information purposes only"),
      `${name} still contains outdated disclaimer`
    );
    assert.ok(!src.includes("{t.notice}"), `${name} still renders Polish-only notice`);
  }

  assert.ok(privacyView.includes('getLocalizedPath("/polityka-cookies", locale)'));
  assert.ok(cookiesView.includes('getLocalizedPath("/polityka-prywatnosci", locale)'));
  assert.ok(cookiesView.includes("<CookieSettingsButton"));
});

test("11-14. Retention (30/180/365), UTM V3/V2 classification, device vs DB distinction and inactive providers", () => {
  assert.equal(LEGAL_TECHNICAL_CONSTANTS.consentSchemaVersion, 3);
  assert.equal(LEGAL_TECHNICAL_CONSTANTS.utmEnvelopeVersion, 2);
  assert.equal(LEGAL_TECHNICAL_CONSTANTS.consentRetentionDays, 180);
  assert.equal(LEGAL_TECHNICAL_CONSTANTS.utmMaxRetentionDays, 30);
  assert.equal(LEGAL_TECHNICAL_CONSTANTS.localeRetentionDays, 365);

  for (const locale of LEGAL_LOCALES) {
    const privacyText = flattenPrivacyText(getPrivacyPolicyDocument(locale));
    const cookieText = flattenCookieText(getCookiePolicyDocument(locale));

    for (const [docType, text] of [
      ["privacy", privacyText],
      ["cookies", cookieText],
    ]) {
      assert.ok(text.includes("30"), `Missing 30-day retention in ${docType}/${locale}`);
      assert.ok(text.includes("180"), `Missing 180-day retention in ${docType}/${locale}`);
      assert.ok(text.includes("365"), `Missing 365-day retention in ${docType}/${locale}`);
      assert.ok(text.includes("utm_source"), `Missing utm_source in ${docType}/${locale}`);
      assert.ok(text.includes("utm_medium"), `Missing utm_medium in ${docType}/${locale}`);
      assert.ok(text.includes("utm_campaign"), `Missing utm_campaign in ${docType}/${locale}`);
      assert.ok(text.includes("utm_content"), `Missing utm_content in ${docType}/${locale}`);
      assert.ok(text.includes("wm_utm"), `Missing wm_utm in ${docType}/${locale}`);
      assert.ok(text.includes("referral_source"), `Missing referral_source in ${docType}/${locale}`);
      assert.ok(text.includes("Google OAuth"), `Missing Google OAuth distinction in ${docType}/${locale}`);
      assert.ok(text.includes("Supabase"), `Missing Supabase DB distinction in ${docType}/${locale}`);
      assert.ok(text.includes("Google Analytics 4"), `Missing GA4 status in ${docType}/${locale}`);
      assert.ok(text.includes("Meta Pixel"), `Missing Meta Pixel status in ${docType}/${locale}`);
      assert.ok(text.includes("Vercel Web Analytics"), `Missing Vercel Web Analytics note in ${docType}/${locale}`);
    }

    assert.ok(privacyText.includes("Stripe"), `Missing inactive Stripe note in privacy/${locale}`);
    assert.ok(privacyText.includes("Resend"), `Missing inactive Resend note in privacy/${locale}`);
    assert.ok(privacyText.includes("LanguageTool"), `Missing active LanguageTool disclosure in privacy/${locale}`);
    assert.ok(privacyText.includes("GUS"), `Missing GUS REGON disclosure in privacy/${locale}`);
    assert.ok(privacyText.includes("Web Push"), `Missing admin Web Push disclosure in privacy/${locale}`);

    const visibilitySection = getPrivacyPolicyDocument(locale).sections.find(
      (s) => s.id === "production-requests-and-visibility"
    );
    assert.equal(
      visibilitySection?.paragraphs.length,
      4,
      `Expected 4 paragraphs including company verification scope rule in privacy/${locale}`
    );

    assert.ok(cookieText.includes("V3"), `Missing consent V3 reference in cookies/${locale}`);
    assert.ok(cookieText.includes("V2"), `Missing UTM V2 reference in cookies/${locale}`);
    assert.ok(cookieText.includes("399"), `Missing PKE art. 399 reference in cookies/${locale}`);
    assert.ok(cookieText.includes("strict opt-in") || cookieText.includes("Strict-Opt-in"), `Missing strict opt-in in cookies/${locale}`);
    assert.ok(cookieText.includes("Google Ads"), `Missing Google Ads non-consent clarification in cookies/${locale}`);
    assert.ok(cookieText.includes("Signed URLs"), `Missing Signed URLs note in cookies/${locale}`);
    assert.ok(cookieText.includes("HttpOnly"), `Missing HttpOnly limitation note in cookies/${locale}`);
    // LEG-02: Public project showcase bucket explicitly distinguished from private RFQ Signed URLs
    assert.ok(
      privacyText.includes("company-project-images"),
      `Missing LEG-02 public bucket company-project-images in privacy/${locale}`
    );
    assert.ok(
      cookieText.includes("company-project-images"),
      `Missing LEG-02 public bucket company-project-images in cookies/${locale}`
    );
    // LEG-05: localStorage explicitly documented as having no native automatic browser expiry
    assert.ok(
      privacyText.includes("localStorage"),
      `Missing LEG-05 localStorage retention distinction in privacy/${locale}`
    );
    assert.ok(
      cookieText.includes("localStorage"),
      `Missing LEG-05 localStorage retention distinction in cookies/${locale}`
    );
  }
});

test("15-17. No unintended Polish fallbacks, localized footer/button, accurate SEO metadata across 7 locales", () => {
  const footerSrc = fs.readFileSync(path.join(REPO_ROOT, "components/Footer.tsx"), "utf8");
  assert.ok(!footerSrc.includes(">\n              Cookies\n            </Link>"), "Hardcoded 'Cookies' link still in Footer.tsx");

  const buttonSrc = fs.readFileSync(
    path.join(REPO_ROOT, "components/analytics/CookieSettingsButton.tsx"),
    "utf8"
  );
  assert.ok(buttonSrc.includes("ARIA_LABELS"), "CookieSettingsButton missing ARIA_LABELS");
  assert.ok(buttonSrc.includes("aria-label={ariaLabel}"), "CookieSettingsButton missing aria-label");

  const nonPlLocales = LEGAL_LOCALES.filter((l) => l !== "pl");
  for (const locale of nonPlLocales) {
    const privacyText = flattenPrivacyText(getPrivacyPolicyDocument(locale));
    const cookieText = flattenCookieText(getCookiePolicyDocument(locale));

    assert.ok(!privacyText.includes("Administratorem danych osobowych"), `Polish fallback in privacy/${locale}`);
    assert.ok(!cookieText.includes("Operatorem portalu"), `Polish fallback in cookies/${locale}`);

    const dict = getDictionary(locale);
    assert.notEqual(dict.footer.privacy, "Polityka prywatności", `Polish footer.privacy in ${locale}`);
    assert.notEqual(dict.footer.cookies, "Polityka cookies", `Polish footer.cookies in ${locale}`);
  }

  for (const locale of LEGAL_LOCALES) {
    const dict = getDictionary(locale);
    assert.ok(dict.legal.privacy.title.trim().length > 2);
    assert.ok(dict.legal.privacy.description.trim().length > 20);
    assert.ok(dict.legal.cookies.title.trim().length > 2);
    assert.ok(dict.legal.cookies.description.trim().length > 20);

    const lowerCookieDesc = dict.legal.cookies.description.toLowerCase();
    assert.ok(
      !lowerCookieDesc.includes("soft-launch") && !lowerCookieDesc.includes("soft launch"),
      `Outdated soft-launch claim in legal.cookies.description for ${locale}`
    );
    assert.ok(
      !lowerCookieDesc.includes("no analytics or marketing cookies") &&
        !lowerCookieDesc.includes("bez cookies analitycznych i marketingowych"),
      `Outdated 'no marketing cookies' claim in legal.cookies.description for ${locale}`
    );

    const privacyMeta = createPageMetadata({
      title: dict.legal.privacy.title,
      description: dict.legal.privacy.description,
      path: "/polityka-prywatnosci",
      locale,
    });
    const cookiesMeta = createPageMetadata({
      title: dict.legal.cookies.title,
      description: dict.legal.cookies.description,
      path: "/polityka-cookies",
      locale,
    });

    assert.ok(privacyMeta.alternates?.canonical);
    assert.ok(cookiesMeta.alternates?.canonical);
    assert.equal(Object.keys(privacyMeta.alternates?.languages ?? {}).length, 7);
    assert.equal(Object.keys(cookiesMeta.alternates?.languages ?? {}).length, 7);
  }
});

test("18. All legal modules, views and dictionaries are valid UTF-8 without BOM or replacement chars", () => {
  const filesToCheck = [
    "lib/legal/governance.ts",
    "lib/legal/privacy/index.ts",
    "lib/legal/cookies/index.ts",
    ...LEGAL_LOCALES.map((l) => `lib/legal/privacy/${l}.ts`),
    ...LEGAL_LOCALES.map((l) => `lib/legal/cookies/${l}.ts`),
    "components/views/PrivacyDocumentView.tsx",
    "components/views/CookiesDocumentView.tsx",
    "components/Footer.tsx",
    "components/analytics/CookieSettingsButton.tsx",
    ...LEGAL_LOCALES.map((l) => `lib/i18n/dictionaries/${l}.ts`),
  ];

  const mojibakePattern = /Ã[\x80-\xBF]|Å[\x80-\xBF]|Ä[\x80-\xBF]|â€/;

  for (const relPath of filesToCheck) {
    const absPath = path.join(REPO_ROOT, relPath);
    const buf = fs.readFileSync(absPath);
    assert.ok(
      !(buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf),
      `UTF-8 BOM detected in ${relPath}`
    );
    const text = buf.toString("utf8");
    assert.ok(!text.includes("\uFFFD"), `Replacement character U+FFFD in ${relPath}`);
    assert.ok(!mojibakePattern.test(text), `Suspected mojibake sequence in ${relPath}`);
  }
});
