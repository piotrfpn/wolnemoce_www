import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";

// Resolve extensionless relative TS import (`./analytics` -> `./analytics.ts`) under Node native TS runner.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "./analytics" && context.parentURL?.endsWith("/lib/utm.ts")) {
      return nextResolve("./analytics.ts", context);
    }
    return nextResolve(specifier, context);
  },
});

const analytics = await import("../lib/analytics.ts");
const utmModule = await import("../lib/utm.ts");
// SEC.2.1C.1 separation: production exports enforce UTM Privacy Safe Mode (`UTM_ATTRIBUTION_ENABLED = false`).
// This suite preserves full regression coverage of the hardened V2/V3 UTM contract reserved for
// future reactivation (`__FUTURE_UTM_CONTRACT_FOR_TESTS_ONLY`); production Safe Mode is tested
// directly in `tests/utmSafeMode.test.mjs` (UOFF-01..UOFF-14).
const utm = {
  ...utmModule,
  ...utmModule.__FUTURE_UTM_CONTRACT_FOR_TESTS_ONLY,
};

function createMockBrowserEnv({
  search = "",
  protocol = "https:",
  hostname = "www.wolnemoce.com",
  cookieWriteBlocked = false,
  cookieDeleteBlocked = false,
  localStorageThrows = false,
  localStorageWriteBlocked = false,
  localStorageDeleteBlocked = false,
} = {}) {
  const cookies = new Map();
  const storage = new Map();
  const sessionStore = new Map();
  const cookieWriteLog = [];
  let currentSearch = search;

  const mockDocument = {
    get cookie() {
      return Array.from(cookies.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
    },
    set cookie(raw) {
      cookieWriteLog.push(raw);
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
      if (localStorageThrows) throw new Error("SecurityError");
      return storage.has(key) ? storage.get(key) : null;
    },
    setItem(key, val) {
      if (localStorageThrows) throw new Error("SecurityError");
      if (!localStorageWriteBlocked) storage.set(key, String(val));
    },
    removeItem(key) {
      if (localStorageThrows) throw new Error("SecurityError");
      if (!localStorageDeleteBlocked) storage.delete(key);
    },
    clear() {
      if (localStorageThrows) throw new Error("SecurityError");
      storage.clear();
    },
  };

  const mockSessionStorage = {
    getItem(key) {
      return sessionStore.has(key) ? sessionStore.get(key) : null;
    },
    setItem(key, val) {
      sessionStore.set(key, String(val));
    },
    removeItem(key) {
      sessionStore.delete(key);
    },
    clear() {
      sessionStore.clear();
    },
  };

  const mockWindow = {
    location: {
      protocol,
      hostname,
      get search() {
        return currentSearch;
      },
      set search(v) {
        currentSearch = v;
      },
    },
    localStorage: mockLocalStorage,
    sessionStorage: mockSessionStorage,
    dispatchEvent() {
      return true;
    },
  };

  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  globalThis.window = mockWindow;
  globalThis.document = mockDocument;

  return {
    cookies,
    storage,
    sessionStore,
    cookieWriteLog,
    mockWindow,
    setSearch(v) {
      currentSearch = v;
    },
    setCookieWriteBlocked(v) {
      cookieWriteBlocked = v;
    },
    setCookieDeleteBlocked(v) {
      cookieDeleteBlocked = v;
    },
    setLocalStorageWriteBlocked(v) {
      localStorageWriteBlocked = v;
    },
    setLocalStorageDeleteBlocked(v) {
      localStorageDeleteBlocked = v;
    },
    cleanup() {
      globalThis.window = prevWindow;
      globalThis.document = prevDocument;
    },
  };
}

// ============================================================================
// UTM-05 MANDATORY PRIVACY BOUNDARY REGRESSION CASES (1..11)
// ============================================================================

test("UTM-05 #1 (UTM-01): Valid v3 consent cookie + valid wm_utm cookie + empty formUtm -> server NEVER recovers UTM from cookie", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=facebook&utm_campaign=q1",
  });
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );
    assert.equal(saved.persisted, true);
    assert.ok(utm.captureUtmFromCurrentUrl(nowMs));

    const resolved = utm.resolveVerifiedServerRegistrationUtm({
      consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
      utmCookieRaw: env.cookies.get(utm.UTM_COOKIE_NAME),
      formUtm: {}, // Client intentionally did not transmit UTM
      nowMs: nowMs + 1000,
    });
    assert.deepEqual(resolved, {});

    // Also reject mismatched formUtm vs cookie
    const mismatched = utm.resolveVerifiedServerRegistrationUtm({
      consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
      utmCookieRaw: env.cookies.get(utm.UTM_COOKIE_NAME),
      formUtm: { utm_source: "forged_source", utm_campaign: "q1" },
      nowMs: nowMs + 1000,
    });
    assert.deepEqual(mismatched, {});
  } finally {
    env.cleanup();
  }
});

test("UTM-05 #2: Valid consent cookie + deleted consent from localStorage -> client fails closed and omits UTM from FormData", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=linkedin&utm_campaign=b2b",
  });
  const nowMs = Date.now();
  try {
    analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );
    assert.ok(utm.captureUtmFromCurrentUrl(nowMs));

    // Delete consent from localStorage while cookie stays intact
    env.storage.delete(analytics.CONSENT_STORAGE_KEY);
    assert.equal(env.cookies.has(analytics.CONSENT_COOKIE_NAME), true);

    assert.equal(utm.readUtmFromBrowser(nowMs + 1000), null);

    // FormData submit-time guard strips any stale hidden UTM inputs
    const fd = new FormData();
    fd.set("fullName", "Jan Kowalski");
    fd.set("referralSource", "recommendation");
    fd.set("utm_source", "linkedin");
    fd.set("utm_campaign", "b2b");

    const applied = utm.applyVerifiedUtmToFormData(fd, nowMs + 1000);
    assert.equal(applied, null);
    assert.equal(fd.get("utm_source"), null);
    assert.equal(fd.get("utm_campaign"), null);
    assert.equal(fd.get("fullName"), "Jan Kowalski");
    assert.equal(fd.get("referralSource"), "recommendation");
  } finally {
    env.cleanup();
  }
});

test("UTM-05 #3: Failed refusal save + un-deletable stale cookies -> client strips UTM AND server does NOT recover attribution", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=facebook&utm_campaign=locked",
  });
  const nowMs = Date.now() - 10_000;
  try {
    analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );
    assert.ok(utm.captureUtmFromCurrentUrl(nowMs));

    // Browser locks ALL writes and ALL deletions on both cookie and localStorage
    env.setCookieWriteBlocked(true);
    env.setCookieDeleteBlocked(true);
    env.setLocalStorageWriteBlocked(true);
    env.setLocalStorageDeleteBlocked(true);

    const refusal = analytics.saveCookieConsent(
      { analytics: false, marketing: false, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs + 5000
    );
    assert.equal(refusal.persisted, false);
    assert.equal(refusal.priorConsentInvalidated, false);

    // Client submit-time guard sees runtime denial lock -> removes UTM from FormData
    const fd = new FormData();
    fd.set("utm_source", "facebook");
    fd.set("utm_campaign", "locked");
    fd.set("referralSource", "google");
    assert.equal(utm.applyVerifiedUtmToFormData(fd, nowMs + 6000), null);
    assert.equal(fd.get("utm_source"), null);
    assert.equal(fd.get("referralSource"), "google");

    // Server Action receives empty formUtm alongside the stale un-deletable cookies -> returns {}!
    const serverResolved = utm.resolveVerifiedServerRegistrationUtm({
      consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
      utmCookieRaw: env.cookies.get(utm.UTM_COOKIE_NAME),
      formUtm: {
        utm_source: fd.get("utm_source") ?? "",
        utm_medium: fd.get("utm_medium") ?? "",
        utm_campaign: fd.get("utm_campaign") ?? "",
        utm_content: fd.get("utm_content") ?? "",
      },
      nowMs: nowMs + 6000,
    });
    assert.deepEqual(serverResolved, {});
  } finally {
    env.cleanup();
  }
});

test("UTM-05 #4 (UTM-02): Valid v3 consent + historical flat wm_utm cookie -> rejected on BOTH client and server", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );

    // Historical flat JSON cookie (no version, no capturedAt, no expiresAt, no consentUpdatedAt)
    const flatCookie = encodeURIComponent(
      JSON.stringify({ utm_source: "legacy_flat", utm_campaign: "old_2025" })
    );
    env.cookies.set(utm.UTM_COOKIE_NAME, flatCookie);
    env.storage.set(utm.UTM_STORAGE_KEY, flatCookie);

    assert.equal(utm.parseUtmCookie(flatCookie, saved.consent, nowMs), null);
    assert.equal(utm.readUtmFromBrowser(nowMs), null);

    // Server also rejects historical flat cookie even if client submits matching strings
    const serverResolved = utm.resolveVerifiedServerRegistrationUtm({
      consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
      utmCookieRaw: flatCookie,
      formUtm: { utm_source: "legacy_flat", utm_campaign: "old_2025" },
      nowMs,
    });
    assert.deepEqual(serverResolved, {});

    // Historical unversioned `{ utm, expiresAt }` envelope is also rejected
    const v1Envelope = encodeURIComponent(
      JSON.stringify({ utm: { utm_source: "legacy_env" }, expiresAt: nowMs + 86_400_000 })
    );
    env.cookies.set(utm.UTM_COOKIE_NAME, v1Envelope);
    env.storage.set(utm.UTM_STORAGE_KEY, v1Envelope);
    assert.equal(utm.readUtmFromBrowser(nowMs), null);
    assert.deepEqual(
      utm.resolveVerifiedServerRegistrationUtm({
        consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
        utmCookieRaw: v1Envelope,
        formUtm: { utm_source: "legacy_env" },
        nowMs,
      }),
      {}
    );
  } finally {
    env.cleanup();
  }
});

test("UTM-05 #5 (UTM-02): Valid new v3 consent + UTM envelope captured under a PREVIOUS consent -> rejected, never revived; new URL CAN be captured", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=old_campaign",
  });
  const t1 = Date.now() - 20_000;
  const t2 = t1 + 10_000;
  try {
    // 1. Consent C1 at t1 + capture UTM under C1
    const c1 = analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      t1
    );
    assert.ok(utm.captureUtmFromCurrentUrl(t1));
    const c1UtmCookie = env.cookies.get(utm.UTM_COOKIE_NAME);
    const c1UtmStorage = env.storage.get(utm.UTM_STORAGE_KEY);
    assert.ok(c1UtmCookie && c1UtmStorage);

    // 2. User grants NEW consent C2 at t2 (without URL params), while old C1 UTM somehow remained in storage
    env.setSearch("");
    const c2 = analytics.saveCookieConsent(
      { analytics: true, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      t2
    );
    assert.notEqual(c2.consent.updatedAt, c1.consent.updatedAt);

    // Re-inject C1's UTM envelope alongside C2 consent
    env.cookies.set(utm.UTM_COOKIE_NAME, c1UtmCookie);
    env.storage.set(utm.UTM_STORAGE_KEY, c1UtmStorage);

    // Client and server MUST reject C1's UTM envelope under C2!
    assert.equal(utm.readUtmFromBrowser(t2 + 500), null);
    assert.deepEqual(
      utm.resolveVerifiedServerRegistrationUtm({
        consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
        utmCookieRaw: c1UtmCookie,
        formUtm: { utm_source: "old_campaign" },
        nowMs: t2 + 500,
      }),
      {}
    );

    // 3. Capturing a FRESH URL parameter under C2 works and replaces the stale envelope
    env.setSearch("?utm_source=fresh_campaign");
    const fresh = utm.captureUtmFromCurrentUrl(t2 + 1000);
    assert.deepEqual(fresh, { utm_source: "fresh_campaign" });
    assert.deepEqual(
      utm.resolveVerifiedServerRegistrationUtm({
        consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
        utmCookieRaw: env.cookies.get(utm.UTM_COOKIE_NAME),
        formUtm: { utm_source: "fresh_campaign" },
        nowMs: t2 + 1000,
      }),
      { utm_source: "fresh_campaign" }
    );
  } finally {
    env.cleanup();
  }
});

test("UTM-05 #6: Expired UTM (> 30 days) while 180-day consent is still valid -> rejected on client AND server", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=google&utm_campaign=30d_test",
  });
  const t0 = Date.parse("2027-01-01T00:00:00.000Z");
  try {
    analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      t0
    );
    assert.ok(utm.captureUtmFromCurrentUrl(t0));
    env.setSearch("");

    // Day 29: still valid
    const day29 = t0 + 29 * 86_400_000;
    assert.deepEqual(utm.readUtmFromBrowser(day29), {
      utm_source: "google",
      utm_campaign: "30d_test",
    });

    // Day 31: consent (180d) is STILL valid, but UTM (30d) is EXPIRED -> null / {}
    const day31 = t0 + 31 * 86_400_000;
    assert.ok(analytics.readCookieConsent(day31)?.marketing);
    assert.equal(utm.readUtmFromBrowser(day31), null);
    assert.deepEqual(
      utm.resolveVerifiedServerRegistrationUtm({
        consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
        utmCookieRaw: env.cookies.get(utm.UTM_COOKIE_NAME),
        formUtm: { utm_source: "google", utm_campaign: "30d_test" },
        nowMs: day31,
      }),
      {}
    );
  } finally {
    env.cleanup();
  }
});

test("UTM-05 #7 (UTM-04): Stale React state in hidden inputs after consent revocation is stripped at submit time", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=linkedin&utm_campaign=stale_react",
  });
  const nowMs = Date.now() - 5000;
  try {
    analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );
    const initialUtm = utm.captureUtmFromCurrentUrl(nowMs);
    assert.deepEqual(initialUtm, {
      utm_source: "linkedin",
      utm_campaign: "stale_react",
    });

    // Simulate FormData created from a React form whose state still held `initialUtm`
    const formData = new FormData();
    formData.set("fullName", "Anna Nowak");
    formData.set("email", "anna@example.test");
    formData.set("referralSource", "linkedin");
    formData.set("utm_source", initialUtm.utm_source);
    formData.set("utm_campaign", initialUtm.utm_campaign);

    // Consent is revoked before user clicks Submit
    analytics.saveCookieConsent(
      { analytics: false, marketing: false, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs + 1000
    );

    const applied = utm.applyVerifiedUtmToFormData(formData, nowMs + 1000);
    assert.equal(applied, null);
    assert.equal(formData.get("utm_source"), null);
    assert.equal(formData.get("utm_medium"), null);
    assert.equal(formData.get("utm_campaign"), null);
    assert.equal(formData.get("utm_content"), null);
    assert.equal(formData.get("fullName"), "Anna Nowak");
    assert.equal(formData.get("email"), "anna@example.test");
    assert.equal(formData.get("referralSource"), "linkedin");

    // Verify RegisterFormClient wires `applyVerifiedUtmToFormData` on submit and does NOT append UTM to links
    const registerClientSource = fs.readFileSync(
      path.resolve("app/(legacy)/rejestracja/RegisterFormClient.tsx"),
      "utf8"
    );
    const loginClientSource = fs.readFileSync(
      path.resolve("app/(legacy)/logowanie/LoginFormClient.tsx"),
      "utf8"
    );
    assert.match(registerClientSource, /applyVerifiedUtmToFormData\(formData\)/);
    assert.doesNotMatch(registerClientSource, /appendUtmToUrl|loginHrefWithUtm/);
    assert.doesNotMatch(loginClientSource, /appendUtmToUrl|registerHrefWithUtm/);
  } finally {
    env.cleanup();
  }
});

test("UTM-05 #8: Valid current v3 consent + valid matching v2 UTM envelope -> allowed end-to-end in email registration helpers (simulated)", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=linkedin&utm_medium=cpc&utm_campaign=b2b_2027&utm_content=v1",
  });
  const nowMs = Date.now();
  try {
    const saved = analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );
    assert.equal(saved.persisted, true);

    const captured = utm.captureUtmFromCurrentUrl(nowMs);
    assert.deepEqual(captured, {
      utm_source: "linkedin",
      utm_medium: "cpc",
      utm_campaign: "b2b_2027",
      utm_content: "v1",
    });

    // Submit-time client guard populates FormData from verified persisted v2 envelope
    const fd = new FormData();
    fd.set("fullName", "Jan Kowalski");
    fd.set("referralSource", "linkedin");
    const applied = utm.applyVerifiedUtmToFormData(fd, nowMs + 500);
    assert.deepEqual(applied, captured);

    // Server Action shared helper verifies consent v3 + matching v2 cookie envelope
    const serverUtm = utm.resolveVerifiedServerRegistrationUtm({
      consentCookieRaw: env.cookies.get(analytics.CONSENT_COOKIE_NAME),
      utmCookieRaw: env.cookies.get(utm.UTM_COOKIE_NAME),
      formUtm: {
        utm_source: fd.get("utm_source"),
        utm_medium: fd.get("utm_medium"),
        utm_campaign: fd.get("utm_campaign"),
        utm_content: fd.get("utm_content"),
      },
      nowMs: nowMs + 1000,
    });
    assert.deepEqual(serverUtm, captured);
    assert.equal(utm.sanitizeReferralSource(fd.get("referralSource")), "linkedin");

    // Verify `app/(legacy)/rejestracja/actions.ts` actually uses `resolveVerifiedServerRegistrationUtm`
    const actionsSource = fs.readFileSync(
      path.resolve("app/(legacy)/rejestracja/actions.ts"),
      "utf8"
    );
    assert.match(actionsSource, /resolveVerifiedServerRegistrationUtm/);
    assert.doesNotMatch(actionsSource, /cookieUtm\s*\?\?/);
  } finally {
    env.cleanup();
  }
});

test("UTM-05 #9 & #10 (UTM-03): Google OAuth omits UTM, preserves referral_source + PKCE hash, and callback ALWAYS passes p_utm_* = null even with stray URL UTM (simulated — real Google E2E is PENDING)", () => {
  // #9: OAuth URL constructed without UTM, preserving referral_source & PKCE snapshot hash
  const cleanCallback = new URL("https://www.wolnemoce.com/auth/callback");
  cleanCallback.searchParams.set("next", "/panel");
  cleanCallback.searchParams.set("referral_source", "industry_event");
  const cleanSnapshot = utm.serializeGoogleSignupUtm(cleanCallback.searchParams);
  const cleanHash = createHash("sha256").update(cleanSnapshot).digest("hex");
  assert.equal(cleanSnapshot, "referral_source=industry_event");
  assert.equal(cleanHash.length, 64);

  const cleanParams = utm.resolveGoogleCallbackAttributionParams(
    cleanCallback.searchParams
  );
  assert.deepEqual(cleanParams, {
    p_utm_source: null,
    p_utm_medium: null,
    p_utm_campaign: null,
    p_utm_content: null,
    p_referral_source: "industry_event",
  });

  // #10: Callback URL containing legacy/stray UTM parameters -> STILL forces p_utm_* = null while keeping referral_source
  const strayUtmCallback = new URL(
    "https://www.wolnemoce.com/auth/callback?next=%2Fpanel&referral_source=google&utm_source=old_fb&utm_medium=cpc&utm_campaign=legacy&utm_content=ad1"
  );
  const straySnapshot = utm.serializeGoogleSignupUtm(strayUtmCallback.searchParams);
  assert.equal(createHash("sha256").update(straySnapshot).digest("hex").length, 64);

  const strayParams = utm.resolveGoogleCallbackAttributionParams(
    strayUtmCallback.searchParams
  );
  assert.deepEqual(strayParams, {
    p_utm_source: null,
    p_utm_medium: null,
    p_utm_campaign: null,
    p_utm_content: null,
    p_referral_source: "google",
  });

  // Verify GoogleOAuthButton never reads/appends UTM and callback uses `resolveGoogleCallbackAttributionParams`
  const buttonSource = fs.readFileSync(
    path.resolve("components/auth/GoogleOAuthButton.tsx"),
    "utf8"
  );
  const callbackSource = fs.readFileSync(
    path.resolve("app/auth/callback/route.ts"),
    "utf8"
  );
  assert.doesNotMatch(buttonSource, /readUtmFromBrowser|captureUtmFromCurrentUrl|appendUtmToUrl/);
  assert.match(buttonSource, /serializeGoogleSignupUtm/);
  assert.match(callbackSource, /resolveGoogleCallbackAttributionParams/);
  assert.doesNotMatch(callbackSource, /response\.cookies\.set\(UTM_COOKIE_NAME/);
  assert.match(callbackSource, /finalize_google_signup_attribution/);
});

test("UTM-05 #11: Auth session cookies, wm_locale, and RFQ sessionStorage drafts remain untouched", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=instagram&utm_campaign=spring",
  });
  const nowMs = Date.now() - 5000;
  try {
    env.cookies.set("sb-proj-auth-token", "session-ok");
    env.cookies.set("wm_locale", "fr");
    env.sessionStore.set("rfq_draft_offer-9", '{"qty":"100"}');

    analytics.saveCookieConsent(
      { analytics: true, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );
    assert.ok(utm.captureUtmFromCurrentUrl(nowMs));
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), true);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), true);

    const revoked = analytics.saveCookieConsent(
      { analytics: true, marketing: false, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs + 1000
    );
    analytics.syncConsentRuntime(revoked.consent, {
      gaMeasurementId: "",
      metaPixelId: "",
      nowMs: nowMs + 1000,
    });

    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);
    assert.equal(env.cookies.get("sb-proj-auth-token"), "session-ok");
    assert.equal(env.cookies.get("wm_locale"), "fr");
    assert.equal(env.sessionStore.get("rfq_draft_offer-9"), '{"qty":"100"}');
  } finally {
    env.cleanup();
  }
});

// ============================================================================
// ADDITIONAL PRIVACY & HARDENING CHECKS (READ/CAPTURE SEPARATION, NO FALLBACK,
// CROSS-TAB, PRE-UTM V2 REJECTION, PAYLOAD SANITIZATION, 7 LOCALES + UTF-8)
// ============================================================================

test("Separation of read vs capture: readUtmFromBrowser does NOT capture URL params or write storage, and captureUtmFromCurrentUrl NEVER returns unpersisted fallback when write fails", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=google&utm_campaign=no_implicit_capture",
  });
  const nowMs = Date.now();
  try {
    analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );

    // 1. Pure read returns null when nothing was persisted (does NOT silently read URL or write!)
    assert.equal(utm.readUtmFromBrowser(nowMs), null);
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);

    // 2. If UTM cookie write fails silently, captureUtmFromCurrentUrl returns null (NO unpersisted fallback!)
    env.setCookieWriteBlocked(true);
    assert.equal(utm.captureUtmFromCurrentUrl(nowMs), null);
    assert.equal(utm.readUtmFromBrowser(nowMs), null);

    // 3. When persistence succeeds, capture stores v2 envelope and read returns it without extending TTL
    env.setCookieWriteBlocked(false);
    const captured = utm.captureUtmFromCurrentUrl(nowMs);
    assert.deepEqual(captured, {
      utm_source: "google",
      utm_campaign: "no_implicit_capture",
    });

    const cookieBefore = env.cookies.get(utm.UTM_COOKIE_NAME);
    const storageBefore = env.storage.get(utm.UTM_STORAGE_KEY);
    assert.deepEqual(utm.readUtmFromBrowser(nowMs + 60_000), captured);
    assert.equal(env.cookies.get(utm.UTM_COOKIE_NAME), cookieBefore);
    assert.equal(env.storage.get(utm.UTM_STORAGE_KEY), storageBefore);
  } finally {
    env.cleanup();
  }
});

test("First visit without consent, analytics-only consent, pre-UTM v2 consent, and cross-tab revocation all enforce strict UTM-1 boundaries", () => {
  const env = createMockBrowserEnv({
    search: "?utm_source=linkedin&utm_campaign=strict_gate",
  });
  const nowMs = Date.now() - 5000;
  try {
    // No consent -> zero storage, zero sessionStorage
    assert.equal(utm.captureUtmFromCurrentUrl(nowMs), null);
    assert.equal(env.cookies.size, 0);
    assert.equal(env.storage.size, 0);
    assert.equal(env.sessionStore.size, 0);

    // Analytics-only -> no UTM
    analytics.saveCookieConsent(
      { analytics: true, marketing: false, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs
    );
    assert.equal(utm.captureUtmFromCurrentUrl(nowMs), null);
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);

    // Pre-UTM v2 consent -> rejected
    const v2Consent = encodeURIComponent(
      JSON.stringify({
        version: 2,
        necessary: true,
        analytics: true,
        marketing: true,
        analyticsProviderActive: false,
        marketingProviderActive: false,
        updatedAt: new Date(nowMs).toISOString(),
        expiresAt: new Date(nowMs + analytics.CONSENT_TTL_MS).toISOString(),
      })
    );
    env.cookies.set(analytics.CONSENT_COOKIE_NAME, v2Consent);
    env.storage.set(analytics.CONSENT_STORAGE_KEY, v2Consent);
    assert.equal(utm.captureUtmFromCurrentUrl(nowMs), null);

    // Valid v3 marketing consent -> capture works -> cross-tab revocation clears wm_utm
    analytics.saveCookieConsent(
      { analytics: false, marketing: true, analyticsProviderActive: false, marketingProviderActive: false },
      nowMs + 1000
    );
    assert.ok(utm.captureUtmFromCurrentUrl(nowMs + 1000));
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), true);

    const revokedConsent = {
      version: analytics.CONSENT_SCHEMA_VERSION,
      necessary: true,
      analytics: false,
      marketing: false,
      analyticsProviderActive: false,
      marketingProviderActive: false,
      updatedAt: new Date(nowMs + 2000).toISOString(),
      expiresAt: new Date(nowMs + 2000 + analytics.CONSENT_TTL_MS).toISOString(),
    };
    const serialized = analytics.serializeCookieConsent(revokedConsent);
    env.cookies.set(analytics.CONSENT_COOKIE_NAME, serialized);
    env.storage.set(analytics.CONSENT_STORAGE_KEY, serialized);

    const outcome = analytics.resolveCrossTabConsentUpdate(
      { key: analytics.CONSENT_STORAGE_KEY, newValue: serialized },
      nowMs + 2500
    );
    analytics.syncConsentRuntime(outcome.consent, {
      gaMeasurementId: "",
      metaPixelId: "",
      nowMs: nowMs + 2500,
    });
    assert.equal(env.cookies.has(utm.UTM_COOKIE_NAME), false);
    assert.equal(env.storage.has(utm.UTM_STORAGE_KEY), false);
    assert.equal(utm.readUtmFromBrowser(nowMs + 2500), null);
  } finally {
    env.cleanup();
  }
});

test("Malformed UTM payloads, OAuth tokens, non-UTM keys, tampered TTLs, and missing middleware UTM write", () => {
  const nowMs = Date.now();
  const validConsent = {
    version: analytics.CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics: false,
    marketing: true,
    analyticsProviderActive: false,
    marketingProviderActive: false,
    updatedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + analytics.CONSENT_TTL_MS).toISOString(),
  };

  assert.equal(utm.sanitizeUtmValue("x".repeat(250))?.length, 120);
  assert.equal(
    utm.sanitizeUtmValue("<script>\r\n\talert(1)</script>"),
    "script alert(1) /script"
  );

  const sp = new URLSearchParams(
    "utm_source=linkedin&utm_term=ignored&code=secret&access_token=jwt&state=s1"
  );
  assert.deepEqual(utm.extractUtmFromSearchParams(sp), { utm_source: "linkedin" });

  const badEnvelopes = [
    "",
    "not-json",
    "%E0%A4%A",
    JSON.stringify({ utm_source: "flat" }),
    JSON.stringify({
      version: 2,
      consentVersion: 2, // wrong consent version
      consentUpdatedAt: validConsent.updatedAt,
      capturedAt: nowMs,
      expiresAt: nowMs + 86_400_000,
      utm: { utm_source: "fb" },
    }),
    JSON.stringify({
      version: 2,
      consentVersion: 3,
      consentUpdatedAt: validConsent.updatedAt,
      capturedAt: nowMs - 10_000, // captured BEFORE consent
      expiresAt: nowMs + 86_400_000,
      utm: { utm_source: "fb" },
    }),
    JSON.stringify({
      version: 2,
      consentVersion: 3,
      consentUpdatedAt: validConsent.updatedAt,
      capturedAt: nowMs,
      expiresAt: nowMs + 90 * 86_400_000, // tampered > 30 days TTL
      utm: { utm_source: "fb" },
    }),
  ];
  for (const raw of badEnvelopes) {
    assert.equal(
      utm.parseUtmEnvelopeForConsent(raw, validConsent, nowMs),
      null,
      `Should reject: ${raw}`
    );
  }

  const middlewareSource = fs.readFileSync(path.resolve("middleware.ts"), "utf8");
  assert.doesNotMatch(middlewareSource, /UTM_COOKIE_NAME|wm_utm|serializeUtm/);
});

test("All modified files are valid UTF-8 without BOM and all 7 banner locales preserve UTM vs Meta Pixel copy", () => {
  const checkedFiles = [
    "lib/analytics.ts",
    "lib/utm.ts",
    "middleware.ts",
    "components/analytics/AnalyticsAndConsent.tsx",
    "app/(legacy)/rejestracja/RegisterFormClient.tsx",
    "app/(legacy)/rejestracja/actions.ts",
    "app/(legacy)/logowanie/LoginFormClient.tsx",
    "components/auth/GoogleOAuthButton.tsx",
    "app/auth/callback/route.ts",
  ];
  for (const rel of checkedFiles) {
    const buf = fs.readFileSync(path.resolve(rel));
    const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
    assert.equal(hasBom, false, `${rel} must not contain UTF-8 BOM`);
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(buf);
    assert.equal(decoded.includes("\uFFFD"), false, `${rel} must not contain replacement chars`);
  }

  const bannerSource = fs.readFileSync(
    path.resolve("components/analytics/AnalyticsAndConsent.tsx"),
    "utf8"
  );
  for (const loc of ["pl", "en", "de", "es", "fr", "uk", "zh"]) {
    assert.match(
      bannerSource,
      new RegExp(
        `\\b${loc}:\\s*\\{[\\s\\S]*?descriptionInactive:[\\s\\S]*?UTM[\\s\\S]*?marketingLabel:[\\s\\S]*?UTM[\\s\\S]*?marketingDescInactive:[\\s\\S]*?UTM`
      ),
      `Locale ${loc} missing UTM copy`
    );
  }
});
