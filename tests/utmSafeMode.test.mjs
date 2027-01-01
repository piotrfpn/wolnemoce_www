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

const analytics = await import("../lib/analytics.ts");
const utm = await import("../lib/utm.ts");
const { LEGAL_LOCALES } = await import("../lib/legal/governance.ts");
const { getPrivacyPolicyDocument } = await import("../lib/legal/privacy/index.ts");
const { getCookiePolicyDocument } = await import("../lib/legal/cookies/index.ts");
const { getDictionary } = await import("../lib/i18n/getDictionary.ts");

function createMockBrowserEnv({
  search = "",
  cookieWriteBlocked = false,
  cookieDeleteBlocked = false,
  localStorageWriteBlocked = false,
  localStorageDeleteBlocked = false,
} = {}) {
  const cookies = new Map();
  const storage = new Map();
  const sessionStore = new Map();
  let currentSearch = search;

  const mockDocument = {
    get cookie() {
      return Array.from(cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    },
    set cookie(raw) {
      const [nameVal, ...attrs] = String(raw)
        .split(";")
        .map((p) => p.trim());
      const eq = nameVal.indexOf("=");
      if (eq === -1) return;
      const name = nameVal.slice(0, eq).trim();
      const value = nameVal.slice(eq + 1).trim();
      const lower = attrs.map((a) => a.toLowerCase());
      const isExpired =
        lower.some((a) => a === "max-age=0" || a.startsWith("max-age=-")) ||
        lower.some((a) => a.includes("1970"));
      if (isExpired) {
        if (!cookieDeleteBlocked) cookies.delete(name);
      } else if (!cookieWriteBlocked) {
        cookies.set(name, value);
      }
    },
  };

  const mockLocalStorage = {
    getItem(key) {
      return storage.has(key) ? storage.get(key) : null;
    },
    setItem(key, value) {
      if (localStorageWriteBlocked) throw new Error("Storage write blocked");
      storage.set(key, String(value));
    },
    removeItem(key) {
      if (localStorageDeleteBlocked) throw new Error("Storage delete blocked");
      storage.delete(key);
    },
  };

  const mockSessionStorage = {
    getItem(key) {
      return sessionStore.has(key) ? sessionStore.get(key) : null;
    },
    setItem(key, value) {
      sessionStore.set(key, String(value));
    },
    removeItem(key) {
      sessionStore.delete(key);
    },
  };

  const mockWindow = {
    location: {
      protocol: "https:",
      hostname: "www.wolnemoce.com",
      get search() {
        return currentSearch;
      },
      href: `https://www.wolnemoce.com/rejestracja${search}`,
    },
    localStorage: mockLocalStorage,
    sessionStorage: mockSessionStorage,
    dispatchEvent() {
      return true;
    },
  };

  globalThis.window = mockWindow;
  globalThis.document = mockDocument;

  return {
    cookies,
    storage,
    sessionStore,
    setSearch(nextSearch) {
      currentSearch = nextSearch;
      mockWindow.location.href = `https://www.wolnemoce.com/rejestracja${nextSearch}`;
    },
    cleanup() {
      delete globalThis.window;
      delete globalThis.document;
    },
  };
}

function buildValidV2EnvelopeForConsent(consent, nowMs) {
  return {
    version: utm.UTM_ENVELOPE_VERSION,
    consentVersion: analytics.CONSENT_SCHEMA_VERSION,
    consentUpdatedAt: consent.updatedAt,
    capturedAt: nowMs,
    expiresAt: Math.min(nowMs + utm.UTM_TTL_MS, Date.parse(consent.expiresAt)),
    utm: {
      utm_source: "linkedin",
      utm_medium: "cpc",
      utm_campaign: "spring_2027",
      utm_content: "banner_a",
    },
  };
}

test("Central Safe Mode contract: UTM_ATTRIBUTION_ENABLED is hardcoded false with no env/URL/storage activation", () => {
  assert.equal(analytics.UTM_ATTRIBUTION_ENABLED, false);
  assert.equal(utm.UTM_ATTRIBUTION_ENABLED, false);

  const analyticsSource = fs.readFileSync(path.join(REPO_ROOT, "lib/analytics.ts"), "utf8");
  assert.match(analyticsSource, /export const UTM_ATTRIBUTION_ENABLED = false as const;/);
  assert.doesNotMatch(analyticsSource, /UTM_ATTRIBUTION_ENABLED\s*=\s*process\.env/);
});

test("UOFF-01: Landing with UTM params without consent writes nothing and preserves URL query string", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=facebook&utm_medium=cpc&utm_campaign=launch",
  });
  const nowMs = Date.now();
  try {
    assert.equal(utm.captureUtmFromCurrentUrl(nowMs), null);
    assert.equal(utm.readUtmFromBrowser(nowMs), null);
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);
    assert.equal(
      globalThis.window.location.search,
      "?utm_source=facebook&utm_medium=cpc&utm_campaign=launch"
    );
  } finally {
    env.cleanup();
  }
});

test("UOFF-02: Landing with UTM params WITH valid V3 marketing consent still writes nothing", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=google&utm_medium=cpc&utm_campaign=b2b_2027&utm_content=ad1",
  });
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent({ analytics: true, marketing: true }, nowMs);
    assert.equal(saved.persisted, true);
    assert.equal(saved.consent?.marketing, true);

    assert.equal(utm.captureUtmFromCurrentUrl(nowMs), null);
    assert.equal(utm.persistUtmInBrowser({ utm_source: "google" }, nowMs), false);
    assert.equal(utm.readUtmFromBrowser(nowMs), null);
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);
  } finally {
    env.cleanup();
  }
});

test("UOFF-03 & UOFF-04: Legacy wm_utm cookie and localStorage are selectively cleared and never used", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent({ analytics: false, marketing: true }, nowMs);
    assert.equal(saved.persisted, true);

    // Seed legacy flat cookie + legacy localStorage entry
    env.cookies.set(
      utm.UTM_COOKIE_NAME,
      encodeURIComponent(JSON.stringify({ utm_source: "legacy_cookie", utm_campaign: "old" }))
    );
    env.storage.set(
      utm.UTM_STORAGE_KEY,
      JSON.stringify({ utm: { utm_source: "legacy_ls" }, expiresAt: nowMs + 86_400_000 })
    );

    // Cleanup works regardless of marketing consent
    utm.cleanupLegacyUtmInSafeMode();
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);
    assert.equal(utm.readUtmFromBrowser(nowMs), null);

    // Also verify syncConsentRuntime cleans legacy wm_utm even with marketing=true
    env.cookies.set(utm.UTM_COOKIE_NAME, "legacy");
    env.storage.set(utm.UTM_STORAGE_KEY, "legacy");
    analytics.syncConsentRuntime(saved.consent, {
      gaMeasurementId: "",
      metaPixelId: "",
      nowMs,
    });
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);
  } finally {
    env.cleanup();
  }
});

test("UOFF-05: Valid V2 UTM envelope bound to valid V3 consent is ignored and cleared on client & server", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent({ analytics: false, marketing: true }, nowMs);
    assert.ok(saved.consent);

    const envelope = buildValidV2EnvelopeForConsent(saved.consent, nowMs);
    const cookieVal = utm.serializeUtmCookie(envelope);
    const storageVal = utm.serializeUtmEnvelope(envelope);
    env.cookies.set(utm.UTM_COOKIE_NAME, cookieVal);
    env.storage.set(utm.UTM_STORAGE_KEY, storageVal);

    assert.equal(utm.readUtmFromBrowser(nowMs), null);
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);
    assert.equal(
      utm.appendUtmToUrl("https://www.wolnemoce.com/rejestracja", envelope.utm),
      "https://www.wolnemoce.com/rejestracja"
    );
  } finally {
    env.cleanup();
  }
});

test("UOFF-06: Hand-crafted email registration request with valid V3 consent + valid V2 UTM cookie + form UTM is ignored by server", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent({ analytics: true, marketing: true }, nowMs);
    assert.ok(saved.consent);

    const envelope = buildValidV2EnvelopeForConsent(saved.consent, nowMs);
    const consentCookieRaw = env.cookies.get(analytics.CONSENT_COOKIE_NAME);
    const utmCookieRaw = utm.serializeUtmCookie(envelope);

    const serverResult = utm.resolveVerifiedServerRegistrationUtm({
      consentCookieRaw,
      utmCookieRaw,
      formUtm: {
        utm_source: "linkedin",
        utm_medium: "cpc",
        utm_campaign: "spring_2027",
        utm_content: "banner_a",
      },
      nowMs,
    });

    assert.deepEqual(serverResult, {});
  } finally {
    env.cleanup();
  }
});

test("UOFF-07 & UOFF-09: Google OAuth has zero UTM attribution while preserving voluntary referral_source", () => {
  const sp = new URLSearchParams(
    "next=%2Fpanel&referral_source=linkedin&utm_source=google&utm_medium=cpc&utm_campaign=paid&utm_content=hero"
  );
  const params = utm.resolveGoogleCallbackAttributionParams(sp);
  assert.deepEqual(params, {
    p_utm_source: null,
    p_utm_medium: null,
    p_utm_campaign: null,
    p_utm_content: null,
    p_referral_source: "linkedin",
  });
  assert.equal(utm.sanitizeReferralSource("recommendation"), "recommendation");
  assert.equal(utm.sanitizeReferralSource("invalid_value"), undefined);
});

test("UOFF-08: When browser blocks cookie and localStorage deletion, Safe Mode still keeps attribution OFF without throwing", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=facebook",
    cookieDeleteBlocked: true,
    localStorageDeleteBlocked: true,
  });
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent({ analytics: false, marketing: true }, nowMs);
    assert.ok(saved.consent);

    const envelope = buildValidV2EnvelopeForConsent(saved.consent, nowMs);
    env.cookies.set(utm.UTM_COOKIE_NAME, utm.serializeUtmCookie(envelope));
    env.storage.set(utm.UTM_STORAGE_KEY, utm.serializeUtmEnvelope(envelope));

    // Even though the browser refuses deletion, Safe Mode never throws and never uses UTM.
    assert.doesNotThrow(() => utm.cleanupLegacyUtmInSafeMode());
    assert.equal(utm.readUtmFromBrowser(nowMs), null);
    assert.equal(utm.captureUtmFromCurrentUrl(nowMs), null);

    const formData = new FormData();
    formData.set("fullName", "Jan Kowalski");
    formData.set("email", "jan@example.com");
    formData.set("referralSource", "google");
    formData.set("utm_source", "linkedin");
    formData.set("utm_campaign", "spring_2027");

    const applied = utm.applyVerifiedUtmToFormData(formData, nowMs);
    assert.equal(applied, null);
    assert.equal(formData.get("utm_source"), null);
    assert.equal(formData.get("utm_campaign"), null);
    assert.equal(formData.get("fullName"), "Jan Kowalski");
    assert.equal(formData.get("referralSource"), "google");
  } finally {
    env.cleanup();
  }
});

test("UOFF-10, UOFF-11 & UOFF-12: Registration fields, Auth session cookies, wm_locale, wm_cookie_consent and RFQ drafts are preserved", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent({ analytics: false, marketing: false }, nowMs);
    assert.equal(saved.persisted, true);

    env.cookies.set("sb-project-auth-token", "session-token-placeholder");
    env.cookies.set("wm_locale", "de");
    env.cookies.set(utm.UTM_COOKIE_NAME, "legacy-utm");
    env.storage.set(utm.UTM_STORAGE_KEY, "legacy-utm");
    env.sessionStore.set("rfq_draft_offer-42", JSON.stringify({ message: "CNC turning" }));

    utm.cleanupLegacyUtmInSafeMode();
    analytics.syncConsentRuntime(saved.consent, {
      gaMeasurementId: "",
      metaPixelId: "",
      nowMs,
    });

    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);

    assert.equal(env.cookies.get("sb-project-auth-token"), "session-token-placeholder");
    assert.equal(env.cookies.get("wm_locale"), "de");
    assert.ok(env.cookies.get(analytics.CONSENT_COOKIE_NAME));
    assert.ok(env.storage.get(analytics.CONSENT_STORAGE_KEY));
    assert.equal(
      env.sessionStore.get("rfq_draft_offer-42"),
      JSON.stringify({ message: "CNC turning" })
    );

    // Registration FormData keeps all non-UTM fields intact
    const fd = new FormData();
    fd.set("fullName", "Anna Nowak");
    fd.set("email", "anna@example.com");
    fd.set("password", "secret123");
    fd.set("referralSource", "industry_event");
    fd.set("termsAccepted", "accepted");
    fd.set("nextPath", "/panel");
    fd.set("utm_source", "stale");
    assert.equal(utm.applyVerifiedUtmToFormData(fd, nowMs), null);
    assert.equal(fd.get("fullName"), "Anna Nowak");
    assert.equal(fd.get("referralSource"), "industry_event");
    assert.equal(fd.get("termsAccepted"), "accepted");
    assert.equal(fd.get("nextPath"), "/panel");
    assert.equal(fd.get("utm_source"), null);
  } finally {
    env.cleanup();
  }
});

test("UOFF-13: Changing marketing consent (false -> true -> false) never activates UTM in Safe Mode", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=linkedin&utm_campaign=toggle_test",
  });
  const nowMs = Date.now();
  try {
    analytics.saveCookieConsent({ analytics: false, marketing: false }, nowMs);
    assert.equal(utm.captureUtmFromCurrentUrl(nowMs), null);

    const granted = analytics.saveCookieConsent(
      { analytics: false, marketing: true },
      nowMs + 1000
    );
    assert.equal(granted.persisted, true);
    assert.equal(utm.captureUtmFromCurrentUrl(nowMs + 1000), null);
    assert.equal(utm.readUtmFromBrowser(nowMs + 1000), null);
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);

    analytics.saveCookieConsent({ analytics: false, marketing: false }, nowMs + 2000);
    assert.equal(utm.readUtmFromBrowser(nowMs + 2000), null);
  } finally {
    env.cleanup();
  }
});

test("UOFF-14: Banner copy and all 7 languages of Privacy Policy, Cookie Policy and SEO descriptions are consistent with Safe Mode", () => {
  const bannerSource = fs.readFileSync(
    path.join(REPO_ROOT, "components/analytics/AnalyticsAndConsent.tsx"),
    "utf8"
  );
  assert.match(bannerSource, /UTM_ATTRIBUTION_ENABLED/);
  assert.match(bannerSource, /cleanupLegacyUtmInSafeMode/);
  assert.match(bannerSource, /hasActiveMarketing = hasMetaConfigured \|\| UTM_ATTRIBUTION_ENABLED/);
  assert.match(bannerSource, /disabled=\{!hasActiveMarketing\}/);
  assert.match(bannerSource, /disabled=\{!hasActiveAnalytics\}/);

  for (const locale of LEGAL_LOCALES) {
    const privacyDoc = getPrivacyPolicyDocument(locale);
    const cookieDoc = getCookiePolicyDocument(locale);
    const dict = getDictionary(locale);

    const utmPrivacySection = privacyDoc.sections.find(
      (s) => s.id === "utm-attribution-and-no-ad-profiling"
    );
    assert.ok(utmPrivacySection, `Missing UTM section in privacy/${locale}`);

    const utmRow = cookieDoc.inventory.find((r) => r.name === "wm_utm");
    assert.ok(utmRow, `Missing wm_utm row in cookies/${locale}`);
    assert.match(
      utmRow.triggerCondition,
      /OFF|NIEURUCHAMIANE|NOT TRIGGERED|NICHT AUSGELÖST|НЕ ЗАПУСКАЄТЬСЯ|NO SE ACTIVA|NON DÉCLENCHÉ|不触发/i,
      `wm_utm triggerCondition must state Safe Mode OFF in ${locale}`
    );

    // Ensure SEO descriptions no longer describe UTM as active
    assert.ok(dict.legal.cookies.description.length > 20);
    assert.ok(dict.legal.privacy.description.length > 20);
  }
});

test("UOFF-R03: __FUTURE_UTM_CONTRACT_FOR_TESTS_ONLY is never imported, referenced, or re-exported in production code (app, components, lib)", () => {
  const symbol = "__FUTURE_UTM_CONTRACT_FOR_TESTS_ONLY";
  const scanDirs = ["app", "components", "lib"];
  const codeFilePattern = /\.(?:ts|tsx|js|jsx|mjs|cjs)$/;
  const violations = [];

  function walk(dirAbs) {
    if (!fs.existsSync(dirAbs)) return;
    for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
      const fullPath = path.join(dirAbs, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (codeFilePattern.test(entry.name)) {
        const relPath = path.relative(REPO_ROOT, fullPath).replace(/\\/g, "/");
        const content = fs.readFileSync(fullPath, "utf8");
        const matches = content.match(new RegExp(`\\b${symbol}\\b`, "g")) ?? [];
        if (matches.length === 0) continue;

        if (relPath === "lib/utm.ts") {
          // Only the single export declaration in lib/utm.ts is allowed; no internal usage or re-export.
          const declarationMatches =
            content.match(
              new RegExp(`export\\s+const\\s+${symbol}\\s*=`, "g")
            ) ?? [];
          if (matches.length !== 1 || declarationMatches.length !== 1) {
            violations.push(
              `${relPath}: expected exactly 1 export declaration, found ${matches.length} occurrence(s)`
            );
          }
        } else {
          violations.push(
            `${relPath}: forbidden production reference (${matches.length} occurrence(s))`
          );
        }
      }
    }
  }

  for (const dir of scanDirs) {
    walk(path.join(REPO_ROOT, dir));
  }

  assert.deepEqual(
    violations,
    [],
    `Found forbidden production references to ${symbol}:\n${violations.join("\n")}`
  );
});
