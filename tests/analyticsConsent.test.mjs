import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  CONSENT_COOKIE_NAME,
  CONSENT_MAX_AGE_SECONDS,
  CONSENT_SCHEMA_VERSION,
  CONSENT_STORAGE_KEY,
  CONSENT_TTL_MS,
  MAX_SAFE_TIMEOUT_MS,
  clearCookiesByCategory,
  consentRequiresFreshActivationApproval,
  ensureGoogleAnalyticsLoaded,
  ensureMetaPixelLoaded,
  isConsentValidAt,
  isGoogleAnalyticsLoaded,
  isMetaPixelLoaded,
  parseCookieConsent,
  readCookieConsent,
  resolveCrossTabConsentUpdate,
  revokeGoogleAnalytics,
  revokeMetaPixel,
  saveCookieConsent,
  scheduleConsentExpiration,
  serializeCookieConsent,
  shouldPreserveOpenBannerOnRevalidate,
  syncConsentRuntime,
  trackAnalyticsEvent,
} from "../lib/analytics.ts";

function createMockBrowserEnv({
  protocol = "https:",
  hostname = "www.wolnemoce.com",
  cookieWriteBlocked = false,
  cookieDeleteBlocked = false,
  cookieThrows = false,
  localStorageThrows = false,
  localStorageWriteBlocked = false,
  localStorageDeleteBlocked = false,
} = {}) {
  const cookies = new Map();
  const storage = new Map();
  const appendedScripts = [];
  const cookieWriteLog = [];
  let reloadCount = 0;

  const head = {
    appendChild(el) {
      el.parentNode = head;
      appendedScripts.push(el);
      return el;
    },
    removeChild(el) {
      const idx = appendedScripts.indexOf(el);
      if (idx !== -1) {
        appendedScripts.splice(idx, 1);
      }
      el.parentNode = null;
      return el;
    },
  };

  const mockDocument = {
    visibilityState: "visible",
    get cookie() {
      if (cookieThrows) {
        throw new Error("SecurityError: cookie access blocked");
      }
      return Array.from(cookies.entries())
        .map(([key, value]) => `${key}=${value}`)
        .join("; ");
    },
    set cookie(raw) {
      cookieWriteLog.push(raw);
      if (cookieThrows) {
        throw new Error("SecurityError: cookie write blocked");
      }
      const segments = String(raw)
        .split(";")
        .map((part) => part.trim());
      const [nameVal, ...attrs] = segments;
      const eqIdx = nameVal.indexOf("=");
      if (eqIdx === -1) return;
      const name = nameVal.slice(0, eqIdx).trim();
      const value = nameVal.slice(eqIdx + 1).trim();
      const lowerAttrs = attrs.map((a) => a.toLowerCase());
      const isExpired =
        lowerAttrs.some((a) => a === "max-age=0" || a.startsWith("max-age=-")) ||
        lowerAttrs.some((a) => a.includes("1970"));
      if (isExpired) {
        if (cookieDeleteBlocked) {
          return;
        }
        cookies.delete(name);
      } else {
        if (cookieWriteBlocked) {
          return;
        }
        cookies.set(name, value);
      }
    },
    head,
    createElement(tag) {
      return {
        tagName: String(tag).toUpperCase(),
        id: "",
        src: "",
        async: false,
        onload: null,
        parentNode: null,
      };
    },
    getElementById(id) {
      return appendedScripts.find((el) => el.id === id) ?? null;
    },
  };

  const mockLocalStorage = {
    getItem(key) {
      if (localStorageThrows) {
        throw new Error("SecurityError: localStorage unavailable");
      }
      return storage.has(key) ? storage.get(key) : null;
    },
    setItem(key, value) {
      if (localStorageThrows) {
        throw new Error("SecurityError: localStorage unavailable");
      }
      if (localStorageWriteBlocked) {
        return;
      }
      storage.set(key, String(value));
    },
    removeItem(key) {
      if (localStorageThrows) {
        throw new Error("SecurityError: localStorage unavailable");
      }
      if (localStorageDeleteBlocked) {
        return;
      }
      storage.delete(key);
    },
    clear() {
      if (localStorageThrows) {
        throw new Error("SecurityError: localStorage unavailable");
      }
      storage.clear();
    },
  };

  const mockWindow = {
    location: {
      protocol,
      hostname,
      reload() {
        reloadCount += 1;
      },
    },
    localStorage: mockLocalStorage,
  };

  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  globalThis.window = mockWindow;
  globalThis.document = mockDocument;

  return {
    cookies,
    storage,
    appendedScripts,
    cookieWriteLog,
    mockWindow,
    mockDocument,
    setCookieWriteBlocked(flag) {
      cookieWriteBlocked = flag;
    },
    setCookieDeleteBlocked(flag) {
      cookieDeleteBlocked = flag;
    },
    setLocalStorageThrows(flag) {
      localStorageThrows = flag;
    },
    setLocalStorageWriteBlocked(flag) {
      localStorageWriteBlocked = flag;
    },
    setLocalStorageDeleteBlocked(flag) {
      localStorageDeleteBlocked = flag;
    },
    getReloadCount: () => reloadCount,
    cleanup() {
      globalThis.window = prevWindow;
      globalThis.document = prevDocument;
    },
  };
}

function makeValidConsent(
  {
    analytics = false,
    marketing = false,
    analyticsProviderActive = true,
    marketingProviderActive = true,
  } = {},
  nowMs = Date.now()
) {
  return {
    version: CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics,
    marketing,
    analyticsProviderActive,
    marketingProviderActive,
    updatedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + CONSENT_TTL_MS).toISOString(),
  };
}

function simulateFreshPageMount(env) {
  // Simulates full page reload / remount: wipes all JS window globals and DOM head scripts,
  // preserving only browser cookie + localStorage stores.
  env.appendedScripts.length = 0;
  delete env.mockWindow.dataLayer;
  delete env.mockWindow.gtag;
  delete env.mockWindow.fbq;
  delete env.mockWindow._fbq;
  delete env.mockWindow.__wmGaConsentDefaultSet;
  delete env.mockWindow.__wmGaInitializedId;
  delete env.mockWindow.__wmGaScriptState;
  delete env.mockWindow.__wmGaScriptEverLoaded;
  delete env.mockWindow.__wmMetaInitializedId;
  delete env.mockWindow.__wmMetaScriptState;
  delete env.mockWindow.__wmMetaScriptEverLoaded;
  delete env.mockWindow.__wmConsentRuntimeDenied;
  delete env.mockWindow.__wmConsentRuntimeDeniedAt;
  for (const key of Object.keys(env.mockWindow)) {
    if (key.startsWith("ga-disable-")) {
      delete env.mockWindow[key];
    }
  }
}

// ============================================================================
// CORE FLOW & REVIEWER INDEPENDENT REGRESSION CASES (CONS-01 .. CONS-06)
// ============================================================================

test("CONS-01 Case 1 (Reviewer #2): Deleting cookie while localStorage still holds valid V2 consent fails closed (null) and loads no scripts", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    assert.equal(saved.persisted, true);
    assert.ok(readCookieConsent(nowMs));

    // Delete cookie only, keep valid consent in localStorage
    env.cookies.delete(CONSENT_COOKIE_NAME);
    assert.equal(env.cookies.has(CONSENT_COOKIE_NAME), false);
    assert.equal(env.storage.has(CONSENT_STORAGE_KEY), true);

    assert.equal(readCookieConsent(nowMs + 1000), null);

    // Even after simulated page reload, localStorage CANNOT revive deleted cookie
    simulateFreshPageMount(env);
    const afterReload = readCookieConsent(nowMs + 2000);
    assert.equal(afterReload, null);
    const sync = syncConsentRuntime(afterReload, {
      gaMeasurementId: "G-TEST1",
      metaPixelId: "111222333",
      nowMs: nowMs + 2000,
    });
    assert.equal(sync.gaLoaded, false);
    assert.equal(sync.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);
  } finally {
    env.cleanup();
  }
});

test("CONS-01 Case 2 (Reviewer #1): Deleting localStorage while cookie remains fails closed on cross-tab sync, subsequent reads, AND after reload/remount", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    assert.equal(saved.persisted, true);
    assert.equal(readCookieConsent(nowMs)?.analytics, true);

    // Remove consent from localStorage while keeping cookie intact
    env.storage.delete(CONSENT_STORAGE_KEY);
    assert.equal(env.cookies.has(CONSENT_COOKIE_NAME), true);
    assert.equal(env.storage.has(CONSENT_STORAGE_KEY), false);

    // 1. Cross-tab event returns null & opens banner
    const outcome = resolveCrossTabConsentUpdate(
      { key: CONSENT_STORAGE_KEY, newValue: null },
      nowMs + 500
    );
    assert.equal(outcome.ignored, false);
    assert.equal(outcome.consent, null);
    assert.equal(outcome.openBanner, true);

    // 2. Subsequent readCookieConsent() MUST ALSO return null (not analytics: true!)
    assert.equal(readCookieConsent(nowMs + 1000), null);

    // 3. Simulated reload/remount still fails closed and loads ZERO scripts
    simulateFreshPageMount(env);
    assert.equal(readCookieConsent(nowMs + 2000), null);
    const sync = syncConsentRuntime(readCookieConsent(nowMs + 2000), {
      gaMeasurementId: "G-TEST1",
      metaPixelId: "111222333",
      nowMs: nowMs + 2000,
    });
    assert.equal(sync.gaLoaded, false);
    assert.equal(sync.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);
  } finally {
    env.cleanup();
  }
});

test("CONS-02 Case 3 (Reviewer #3): Simultaneous write failure (cookie + localStorage blocked) reports persisted=false, consent=null, and loads ZERO scripts", () => {
  const env = createMockBrowserEnv({
    cookieWriteBlocked: true,
    localStorageThrows: true,
  });
  const nowMs = Date.now();
  try {
    const result = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );

    assert.equal(result.persisted, false);
    assert.equal(result.consent, null);
    assert.equal(result.cookiePersisted, false);
    assert.equal(result.storagePersisted, false);
    assert.equal(readCookieConsent(nowMs), null);

    // Even if a caller passes result.requested (unpersisted in-memory object),
    // syncConsentRuntime AND loaders MUST refuse to inject GA4 or Meta Pixel!
    const syncFromNull = syncConsentRuntime(result.consent, {
      gaMeasurementId: "G-TEST1",
      metaPixelId: "111222333",
      nowMs,
    });
    const syncFromMemoryObj = syncConsentRuntime(result.requested, {
      gaMeasurementId: "G-TEST1",
      metaPixelId: "111222333",
      nowMs,
    });
    assert.equal(syncFromNull.gaLoaded, false);
    assert.equal(syncFromNull.metaLoaded, false);
    assert.equal(syncFromMemoryObj.gaLoaded, false);
    assert.equal(syncFromMemoryObj.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);
  } finally {
    env.cleanup();
  }
});

test("CONS-02 Case 5: Silent cookie write rejection (even when localStorage succeeds) fails persistence verification and loads no scripts", () => {
  const env = createMockBrowserEnv({
    cookieWriteBlocked: true,
    localStorageThrows: false,
  });
  const nowMs = Date.now();
  try {
    const result = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );

    assert.equal(result.cookiePersisted, false);
    assert.equal(result.storagePersisted, true);
    assert.equal(result.persisted, false);
    assert.equal(result.consent, null);
    assert.equal(readCookieConsent(nowMs), null);

    const sync = syncConsentRuntime(result.requested, {
      gaMeasurementId: "G-SILENT",
      metaPixelId: "999888777",
      nowMs,
    });
    assert.equal(sync.gaLoaded, false);
    assert.equal(sync.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);
  } finally {
    env.cleanup();
  }
});

test("CONS-02 Case 6: localStorage throws SecurityError while cookie works -> persists safely via cookie alone and supports revocation", () => {
  const env = createMockBrowserEnv({ localStorageThrows: true });
  const nowMs = Date.now();
  try {
    assert.equal(readCookieConsent(nowMs), null);

    const granted = saveCookieConsent(
      {
        analytics: true,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: false,
      },
      nowMs
    );
    assert.equal(granted.persisted, true);
    assert.equal(granted.cookiePersisted, true);
    assert.equal(granted.storageAvailable, false);
    assert.equal(granted.storagePersisted, false);
    assert.deepEqual(readCookieConsent(nowMs + 1000), granted.consent);

    const syncGrant = syncConsentRuntime(granted.consent, {
      gaMeasurementId: "G-COOKIE-ONLY",
      nowMs: nowMs + 1000,
    });
    assert.equal(syncGrant.gaLoaded, true);

    // Revocation also persists cleanly via cookie alone
    const revoked = saveCookieConsent(
      {
        analytics: false,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: false,
      },
      nowMs + 2000
    );
    assert.equal(revoked.persisted, true);
    const syncRevoke = syncConsentRuntime(revoked.consent, {
      gaMeasurementId: "G-COOKIE-ONLY",
      nowMs: nowMs + 2000,
    });
    assert.equal(syncRevoke.gaRevoked, true);
    assert.equal(env.mockWindow["ga-disable-G-COOKIE-ONLY"], true);
  } finally {
    env.cleanup();
  }
});

test("CONS-02A: Failed refusal save when writes are blocked but deletion works selectively invalidates wm_cookie_consent so full reload does NOT reactivate scripts", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now() - 10_000;
  try {
    env.cookies.set("sb-demo-auth-token", "session-val");
    env.cookies.set("wm_locale", "de");
    env.cookies.set("wm_utm", "%7B%22utm_source%22%3A%22fb%22%7D");
    env.storage.set("wm_utm", '{"utm":{"utm_source":"fb"},"expiresAt":9999999999999}');

    const granted = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    assert.equal(granted.persisted, true);
    syncConsentRuntime(granted.consent, {
      gaMeasurementId: "G-CONS02A",
      metaPixelId: "101010101",
      nowMs,
    });
    for (const s of env.appendedScripts) {
      s.onload?.();
    }

    // Block new writes (e.g. quota / cookie write block), while key removal remains allowed
    env.setCookieWriteBlocked(true);
    env.setLocalStorageWriteBlocked(true);

    const revokeSave = saveCookieConsent(
      {
        analytics: false,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs + 5000
    );

    assert.equal(revokeSave.persisted, false);
    assert.equal(revokeSave.consent, null);
    assert.equal(revokeSave.priorConsentInvalidated, true);
    assert.equal(env.cookies.has(CONSENT_COOKIE_NAME), false);
    assert.equal(env.storage.has(CONSENT_STORAGE_KEY), false);

    // Other cookies & storage entries MUST remain untouched; `wm_utm` is cleared on marketing refusal (SEC.2.1B.2)
    assert.equal(env.cookies.get("sb-demo-auth-token"), "session-val");
    assert.equal(env.cookies.get("wm_locale"), "de");
    assert.equal(env.cookies.has("wm_utm"), false);
    assert.equal(env.storage.has("wm_utm"), false);

    // Full manual page reload: in-memory lock is gone, yet scripts DO NOT reactivate!
    simulateFreshPageMount(env);
    const afterReload = readCookieConsent(nowMs + 6000);
    assert.equal(afterReload, null);
    const syncAfterReload = syncConsentRuntime(afterReload, {
      gaMeasurementId: "G-CONS02A",
      metaPixelId: "101010101",
      nowMs: nowMs + 6000,
    });
    assert.equal(syncAfterReload.gaLoaded, false);
    assert.equal(syncAfterReload.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);
    assert.equal(env.getReloadCount(), 0);
  } finally {
    env.cleanup();
  }
});

test("CONS-02A (fully locked browser): When both writes AND deletions are blocked on both stores, reports priorConsentInvalidated=false while stopping current runtime without auto-reload", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now() - 10_000;
  try {
    const granted = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    syncConsentRuntime(granted.consent, {
      gaMeasurementId: "G-LOCKED",
      metaPixelId: "202020202",
      nowMs,
    });
    for (const s of env.appendedScripts) {
      s.onload?.();
    }

    // Lock EVERY write AND EVERY deletion on both cookie and localStorage
    env.setCookieWriteBlocked(true);
    env.setCookieDeleteBlocked(true);
    env.setLocalStorageWriteBlocked(true);
    env.setLocalStorageDeleteBlocked(true);

    const revokeSave = saveCookieConsent(
      {
        analytics: false,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs + 5000
    );

    assert.equal(revokeSave.persisted, false);
    assert.equal(revokeSave.consent, null);
    assert.equal(revokeSave.priorConsentInvalidated, false);

    const revokeSync = syncConsentRuntime(null, {
      gaMeasurementId: "G-LOCKED",
      metaPixelId: "202020202",
      nowMs: nowMs + 5000,
    });
    assert.equal(revokeSync.gaRevoked, true);
    assert.equal(revokeSync.metaRevoked, true);
    assert.equal(env.mockWindow["ga-disable-G-LOCKED"], true);
    assert.equal(env.getReloadCount(), 0);

    // Current runtime stays locked even against stale cookie
    const dlLen = env.mockWindow.dataLayer.length;
    trackAnalyticsEvent("sign_up", { method: "email" }, nowMs + 6000);
    assert.equal(env.mockWindow.dataLayer.length, dlLen);
    assert.equal(
      ensureGoogleAnalyticsLoaded("G-LOCKED", granted.consent, nowMs + 6000),
      false
    );
    assert.equal(
      ensureMetaPixelLoaded("202020202", granted.consent, nowMs + 6000),
      false
    );
  } finally {
    env.cleanup();
  }
});

test("CONS-02B: Delayed stale storage event from before a failed local refusal CANNOT clear runtime denial lock or re-enable tracking; strictly newer verified decision CAN sync", () => {
  const env = createMockBrowserEnv();
  const tGrant = Date.now() - 20_000;
  const tFailedRefusal = tGrant + 5_000;
  const tDelayedEvent = tGrant + 6_000;
  const tNewerDecision = tGrant + 10_000;
  try {
    // 1. Prior acceptance at tGrant
    const granted = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      tGrant
    );
    const oldSerialized = env.storage.get(CONSENT_STORAGE_KEY);
    syncConsentRuntime(granted.consent, {
      gaMeasurementId: "G-CONS02B",
      metaPixelId: "303030303",
      nowMs: tGrant,
    });
    for (const s of env.appendedScripts) {
      s.onload?.();
    }

    // 2. Local refusal fails in a fully locked browser at tFailedRefusal (> tGrant)
    env.setCookieWriteBlocked(true);
    env.setCookieDeleteBlocked(true);
    env.setLocalStorageWriteBlocked(true);
    env.setLocalStorageDeleteBlocked(true);

    const failedRefusal = saveCookieConsent(
      {
        analytics: false,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      tFailedRefusal
    );
    assert.equal(failedRefusal.persisted, false);
    syncConsentRuntime(null, {
      gaMeasurementId: "G-CONS02B",
      metaPixelId: "303030303",
      nowMs: tFailedRefusal,
    });

    // 3. Delayed storage event carrying the OLD tGrant consent arrives at tDelayedEvent
    const staleOutcome = resolveCrossTabConsentUpdate(
      { key: CONSENT_STORAGE_KEY, newValue: oldSerialized },
      tDelayedEvent
    );
    assert.equal(staleOutcome.ignored, false);
    assert.equal(staleOutcome.consent, null);
    assert.equal(staleOutcome.openBanner, true);

    // Runtime denial lock MUST still hold: scripts and events stay blocked!
    assert.equal(
      ensureGoogleAnalyticsLoaded("G-CONS02B", granted.consent, tDelayedEvent),
      false
    );
    assert.equal(
      ensureMetaPixelLoaded("303030303", granted.consent, tDelayedEvent),
      false
    );
    const dlLen = env.mockWindow.dataLayer.length;
    const fbqLen = env.mockWindow.fbq.queue.length;
    trackAnalyticsEvent("sign_up", { method: "email" }, tDelayedEvent);
    assert.equal(env.mockWindow.dataLayer.length, dlLen);
    assert.equal(env.mockWindow.fbq.queue.length, fbqLen);

    // 4. Genuine NEWER verified persisted decision in another tab at tNewerDecision (> tFailedRefusal) DOES sync
    env.setCookieWriteBlocked(false);
    env.setCookieDeleteBlocked(false);
    env.setLocalStorageWriteBlocked(false);
    env.setLocalStorageDeleteBlocked(false);

    const newerConsent = makeValidConsent(
      {
        analytics: true,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      tNewerDecision
    );
    const newerSerialized = serializeCookieConsent(newerConsent);
    env.cookies.set(CONSENT_COOKIE_NAME, newerSerialized);
    env.storage.set(CONSENT_STORAGE_KEY, newerSerialized);

    const newerOutcome = resolveCrossTabConsentUpdate(
      { key: CONSENT_STORAGE_KEY, newValue: newerSerialized },
      tNewerDecision + 500
    );
    assert.equal(newerOutcome.ignored, false);
    assert.equal(newerOutcome.openBanner, false);
    assert.deepEqual(newerOutcome.consent, newerConsent);
    assert.equal(
      ensureGoogleAnalyticsLoaded("G-CONS02B", newerOutcome.consent, tNewerDecision + 500),
      true
    );
    // Marketing remains denied
    assert.equal(
      ensureMetaPixelLoaded("303030303", newerOutcome.consent, tNewerDecision + 500),
      false
    );
  } finally {
    env.cleanup();
  }
});

test("CONS-08: Google advertising signals (ad_storage, ad_user_data, ad_personalization) ALWAYS remain denied even when Meta Pixel marketing consent is granted", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    const sync = syncConsentRuntime(saved.consent, {
      gaMeasurementId: "G-NO-ADS",
      metaPixelId: "404040404",
      nowMs,
    });

    assert.equal(sync.gaLoaded, true);
    assert.equal(sync.metaLoaded, true);

    const updateCmds = env.mockWindow.dataLayer
      .map((args) => Array.from(args))
      .filter((cmd) => cmd[0] === "consent" && cmd[1] === "update");
    assert.ok(updateCmds.length >= 1);
    for (const cmd of updateCmds) {
      assert.deepEqual(cmd[2], {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
    }
  } finally {
    env.cleanup();
  }
});

test("UX guard: focus/pageshow/visibilitychange preserves open cookie settings dialog when persisted consent is unchanged, and revalidates when consent expires or changes", () => {
  const nowMs = Date.now();
  const saved = makeValidConsent({ analytics: false, marketing: false }, nowMs);
  const key = serializeCookieConsent(saved);

  // Settings open + persisted consent unchanged -> preserve dialog & unsaved checkboxes
  assert.equal(
    shouldPreserveOpenBannerOnRevalidate({
      isBannerOpen: true,
      previousConsentKey: key,
      latestConsent: saved,
      hasFailedSavePending: false,
    }),
    true
  );

  // First visit (no consent yet), user opened customize -> preserve dialog & unsaved toggles
  assert.equal(
    shouldPreserveOpenBannerOnRevalidate({
      isBannerOpen: true,
      previousConsentKey: null,
      latestConsent: null,
      hasFailedSavePending: false,
    }),
    true
  );

  // Persisted consent expired while tab was in background (key changed -> null) -> MUST revalidate!
  assert.equal(
    shouldPreserveOpenBannerOnRevalidate({
      isBannerOpen: true,
      previousConsentKey: key,
      latestConsent: null,
      hasFailedSavePending: false,
    }),
    false
  );

  // Persisted consent changed in another tab -> MUST revalidate!
  const updated = makeValidConsent({ analytics: true, marketing: false }, nowMs + 5000);
  assert.equal(
    shouldPreserveOpenBannerOnRevalidate({
      isBannerOpen: true,
      previousConsentKey: key,
      latestConsent: updated,
      hasFailedSavePending: false,
    }),
    false
  );

  // Banner closed -> always revalidate normally
  assert.equal(
    shouldPreserveOpenBannerOnRevalidate({
      isBannerOpen: false,
      previousConsentKey: key,
      latestConsent: saved,
      hasFailedSavePending: false,
    }),
    false
  );
});

test("CONS-03 & CONS-04 Cases 9 & 10: Expiration in active tab (bounded setTimeout chunking) and return to tab after expiry revokes scripts and blocks stale objects", async () => {
  const env = createMockBrowserEnv();
  const startMs = Date.parse("2027-01-01T00:00:00.000Z");
  try {
    const saved = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      startMs
    );
    assert.equal(saved.persisted, true);

    const loadSync = syncConsentRuntime(saved.consent, {
      gaMeasurementId: "G-EXPIRY",
      metaPixelId: "888777666",
      nowMs: startMs,
    });
    assert.equal(loadSync.gaLoaded, true);
    assert.equal(loadSync.metaLoaded, true);
    for (const s of env.appendedScripts) {
      s.onload?.();
    }

    // 1. Active-tab short expiration timer fires accurately and can be cleaned up
    let fired = 0;
    const shortExpiryIso = new Date(Date.now() + 25).toISOString();
    const cancelShort = scheduleConsentExpiration(shortExpiryIso, () => {
      fired += 1;
    });
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(fired, 1);
    cancelShort();

    // 2. 180-day TTL (> 32-bit MAX_SAFE_TIMEOUT_MS) does NOT fire immediately due to overflow
    let longFired = 0;
    assert.ok(CONSENT_TTL_MS > MAX_SAFE_TIMEOUT_MS);
    const cancelLong = scheduleConsentExpiration(
      saved.consent.expiresAt,
      () => {
        longFired += 1;
      },
      () => startMs
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(longFired, 0);
    cancelLong();

    // 3. Return to tab after 180 days (visibilitychange / focus / pageshow revalidation)
    const afterExpiryMs = startMs + CONSENT_TTL_MS + 1000;
    assert.equal(readCookieConsent(afterExpiryMs), null);
    assert.equal(isConsentValidAt(saved.consent, afterExpiryMs), false);

    // Script loaders MUST reject expired CookieConsent object passed from elsewhere
    assert.equal(
      ensureGoogleAnalyticsLoaded("G-EXPIRY", saved.consent, afterExpiryMs),
      false
    );
    assert.equal(
      ensureMetaPixelLoaded("888777666", saved.consent, afterExpiryMs),
      false
    );

    // Revalidation sync revokes active scripts without silent reload
    const expirySync = syncConsentRuntime(readCookieConsent(afterExpiryMs), {
      gaMeasurementId: "G-EXPIRY",
      metaPixelId: "888777666",
      nowMs: afterExpiryMs,
    });
    assert.equal(expirySync.gaRevoked, true);
    assert.equal(expirySync.metaRevoked, true);
    assert.equal(env.mockWindow["ga-disable-G-EXPIRY"], true);
    assert.equal(env.getReloadCount(), 0);
  } finally {
    env.cleanup();
  }
});

test("CONS-05 Case 13: Revoking consent while external GA4/Meta scripts are still downloading (in-flight) aborts script elements, clears queued Meta init, and enforces revoke on onload", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now() - 5000;
  try {
    const granted = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    syncConsentRuntime(granted.consent, {
      gaMeasurementId: "G-INFLIGHT",
      metaPixelId: "444333222",
      nowMs,
    });

    // Both scripts are in DOM and currently in "loading" state (onload not yet fired)
    assert.equal(env.appendedScripts.length, 2);
    const [gaScript, metaScript] = [...env.appendedScripts];
    assert.equal(env.mockWindow.__wmGaScriptState, "loading");
    assert.equal(env.mockWindow.__wmMetaScriptState, "loading");

    // User revokes consent BEFORE either script finishes downloading!
    const revoked = saveCookieConsent(
      {
        analytics: false,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs + 1000
    );
    const revokeSync = syncConsentRuntime(revoked.consent, {
      gaMeasurementId: "G-INFLIGHT",
      metaPixelId: "444333222",
      nowMs: nowMs + 1000,
    });

    assert.equal(revokeSync.gaRevoked, true);
    assert.equal(revokeSync.metaRevoked, true);
    // In-flight script tags removed from DOM and no reload triggered
    assert.equal(env.appendedScripts.length, 0);
    assert.equal(env.getReloadCount(), 0);
    // Meta Pixel queued init/PageView dropped and replaced only with revoke
    const metaCommands = env.mockWindow.fbq.queue.map((a) => Array.from(a));
    assert.equal(
      metaCommands.some((c) => c[0] === "init" || c[0] === "track"),
      false
    );
    assert.deepEqual(metaCommands[metaCommands.length - 1], ["consent", "revoke"]);
    assert.equal(env.mockWindow["ga-disable-G-INFLIGHT"], true);
    // Since neither script had evaluated yet, full unload does NOT require reload
    assert.equal(revokeSync.requiresManualReloadForFullUnload, false);

    // Even if browser still invokes onload callbacks for the aborted requests,
    // both onload handlers re-check consent and remain revoked!
    gaScript.onload?.();
    metaScript.onload?.();
    assert.equal(env.mockWindow.__wmGaScriptState, "revoked");
    assert.equal(env.mockWindow.__wmMetaScriptState, "revoked");
    assert.equal(env.mockWindow["ga-disable-G-INFLIGHT"], true);
  } finally {
    env.cleanup();
  }
});

test("Section 11 Future Activation Gate: Consent collected while providers were inactive NEVER auto-loads newly activated GA4 or Meta Pixel", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    // Today on LIVE: both GA4 and Meta are inactive
    const savedWhileInactive = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: false,
        marketingProviderActive: false,
      },
      nowMs
    );
    assert.equal(savedWhileInactive.persisted, true);

    // Later, an admin activates GA4 and Meta Pixel IDs without bumping schema version:
    const freshCheck = consentRequiresFreshActivationApproval(
      savedWhileInactive.consent,
      { gaMeasurementId: "G-FUTURE", metaPixelId: "123123123" }
    );
    assert.deepEqual(freshCheck, { analytics: true, marketing: true });

    const sync = syncConsentRuntime(savedWhileInactive.consent, {
      gaMeasurementId: "G-FUTURE",
      metaPixelId: "123123123",
      nowMs,
    });
    assert.equal(sync.gaLoaded, false);
    assert.equal(sync.metaLoaded, false);
    assert.equal(sync.gaRequiresFreshConsent, true);
    assert.equal(sync.metaRequiresFreshConsent, true);
    assert.equal(env.appendedScripts.length, 0);
  } finally {
    env.cleanup();
  }
});

// ============================================================================
// EXISTING BASELINE & COMPLETE CONS-06 MATRIX TESTS
// ============================================================================

test("1. First visit without consent: readCookieConsent returns null and loads no GA4/Meta scripts", () => {
  const env = createMockBrowserEnv();
  try {
    assert.equal(readCookieConsent(), null);

    const syncResult = syncConsentRuntime(null, {
      gaMeasurementId: "G-TEST12345",
      metaPixelId: "1234567890",
    });

    assert.equal(syncResult.gaLoaded, false);
    assert.equal(syncResult.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);
    assert.equal(env.mockWindow.gtag, undefined);
    assert.equal(env.mockWindow.fbq, undefined);
    assert.equal(env.cookies.size, 0);
    assert.equal(env.storage.size, 0);
  } finally {
    env.cleanup();
  }
});

test("2. Optional checkboxes default to false and lifecycle listeners + save error banner exist in AnalyticsAndConsent.tsx", () => {
  const componentPath = path.resolve("components/analytics/AnalyticsAndConsent.tsx");
  const source = fs.readFileSync(componentPath, "utf8");

  assert.match(
    source,
    /const \[analyticsChecked, setAnalyticsChecked\] = useState\(false\);\s*\r?\n\s*const \[marketingChecked, setMarketingChecked\] = useState\(false\);/
  );
  assert.doesNotMatch(
    source,
    /const \[analyticsChecked, setAnalyticsChecked\] = useState\(true\)/
  );
  assert.doesNotMatch(
    source,
    /const \[marketingChecked, setMarketingChecked\] = useState\(true\)/
  );
  // Lifecycle revalidation hooks (CONS-03/CONS-04)
  assert.match(source, /addEventListener\("visibilitychange"/);
  assert.match(source, /addEventListener\("focus"/);
  assert.match(source, /addEventListener\("pageshow"/);
  assert.match(source, /scheduleConsentExpiration/);
  // No silent window.location.reload() (CONS-05)
  assert.doesNotMatch(source, /window\.location\.reload/);
  // Persistence failure alert rendered (CONS-02)
  assert.match(source, /role="alert"/);
});

test("3. Accept all (with active providers): saves v2 consent with 180-day TTL and loads GA4 (Basic Mode order) and Meta Pixel", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const result = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );

    assert.equal(result.persisted, true);
    const saved = result.consent;
    assert.ok(saved);
    assert.equal(saved.version, CONSENT_SCHEMA_VERSION);
    assert.equal(saved.necessary, true);
    assert.equal(saved.analytics, true);
    assert.equal(saved.marketing, true);
    assert.equal(
      Date.parse(saved.expiresAt) - Date.parse(saved.updatedAt),
      CONSENT_MAX_AGE_SECONDS * 1000
    );

    assert.ok(env.cookies.has(CONSENT_COOKIE_NAME));
    assert.equal(
      env.storage.get(CONSENT_STORAGE_KEY),
      env.cookies.get(CONSENT_COOKIE_NAME)
    );
    assert.match(
      env.cookieWriteLog[0],
      new RegExp(`max-age=${CONSENT_MAX_AGE_SECONDS}`)
    );

    const syncResult = syncConsentRuntime(saved, {
      gaMeasurementId: "G-TEST12345",
      metaPixelId: "999888777",
      nowMs,
    });

    assert.equal(syncResult.gaLoaded, true);
    assert.equal(syncResult.metaLoaded, true);
    assert.equal(env.appendedScripts.length, 2);
    assert.equal(
      env.appendedScripts[0].src,
      "https://www.googletagmanager.com/gtag/js?id=G-TEST12345"
    );
    assert.equal(
      env.appendedScripts[1].src,
      "https://connect.facebook.net/en_US/fbevents.js"
    );

    const commands = env.mockWindow.dataLayer.map((args) => Array.from(args));
    assert.equal(commands[0][0], "consent");
    assert.equal(commands[0][1], "default");
    assert.deepEqual(commands[0][2], {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    assert.equal(commands[1][0], "consent");
    assert.equal(commands[1][1], "update");
    assert.deepEqual(commands[1][2], {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    assert.equal(commands[2][0], "js");
    assert.equal(commands[3][0], "config");
    assert.equal(commands[3][1], "G-TEST12345");

    const fbqQueue = env.mockWindow.fbq.queue.map((args) => Array.from(args));
    assert.deepEqual(fbqQueue, [
      ["consent", "revoke"],
      ["init", "999888777"],
      ["consent", "grant"],
      ["track", "PageView"],
    ]);
  } finally {
    env.cleanup();
  }
});

test("4. Necessary only: saves refusal, loads zero scripts, emits zero events", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const result = saveCookieConsent(
      {
        analytics: false,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    assert.equal(result.persisted, true);
    assert.equal(result.consent.analytics, false);
    assert.equal(result.consent.marketing, false);

    assert.deepEqual(readCookieConsent(nowMs + 1000), result.consent);

    const syncResult = syncConsentRuntime(result.consent, {
      gaMeasurementId: "G-TEST12345",
      metaPixelId: "999888777",
      nowMs: nowMs + 1000,
    });
    assert.equal(syncResult.gaLoaded, false);
    assert.equal(syncResult.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);

    trackAnalyticsEvent("sign_up", { method: "email" }, nowMs + 1000);
    assert.equal(env.mockWindow.dataLayer, undefined);
    assert.equal(env.mockWindow.fbq, undefined);
  } finally {
    env.cleanup();
  }
});

test("5. Analytics-only consent: loads GA4 with ad_* denied, never loads Meta Pixel", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = saveCookieConsent(
      {
        analytics: true,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    const syncResult = syncConsentRuntime(saved.consent, {
      gaMeasurementId: "G-ONLY-GA",
      metaPixelId: "999888777",
      nowMs,
    });

    assert.equal(syncResult.gaLoaded, true);
    assert.equal(syncResult.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 1);
    assert.match(
      env.appendedScripts[0].src,
      /googletagmanager\.com\/gtag\/js\?id=G-ONLY-GA/
    );
    assert.equal(env.mockWindow.fbq, undefined);

    const updateCmd = env.mockWindow.dataLayer
      .map((a) => Array.from(a))
      .find((c) => c[0] === "consent" && c[1] === "update");
    assert.deepEqual(updateCmd[2], {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });

    trackAnalyticsEvent("sign_up", { method: "email" }, nowMs);
    const eventCmds = env.mockWindow.dataLayer
      .map((a) => Array.from(a))
      .filter((c) => c[0] === "event");
    assert.equal(eventCmds.length, 1);
    assert.equal(eventCmds[0][1], "sign_up");
  } finally {
    env.cleanup();
  }
});

test("6. Marketing-only consent: loads Meta Pixel only, never loads GA4", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const saved = saveCookieConsent(
      {
        analytics: false,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    const syncResult = syncConsentRuntime(saved.consent, {
      gaMeasurementId: "G-TEST12345",
      metaPixelId: "555444333",
      nowMs,
    });

    assert.equal(syncResult.gaLoaded, false);
    assert.equal(syncResult.metaLoaded, true);
    assert.equal(env.appendedScripts.length, 1);
    assert.equal(
      env.appendedScripts[0].src,
      "https://connect.facebook.net/en_US/fbevents.js"
    );
    assert.equal(env.mockWindow.gtag, undefined);

    trackAnalyticsEvent("company_profile_saved", undefined, nowMs);
    const leadCalls = env.mockWindow.fbq.queue
      .map((a) => Array.from(a))
      .filter((c) => c[0] === "track" && c[1] === "Lead");
    assert.equal(leadCalls.length, 1);
  } finally {
    env.cleanup();
  }
});

test("7. Consent revocation after full load: stops events, selectively cleans cookies, preserves unsaved form (no reload), reports manual reload note", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now() - 10_000;
  try {
    env.cookies.set("sb-proj-auth-token", "session-secret");
    env.cookies.set("wm_locale", "en");
    env.cookies.set("wm_utm", "%7B%22utm_source%22%3A%22google%22%7D");
    env.cookies.set("_ga", "GA1.1.111");
    env.cookies.set("_ga_ABC123", "GS1.1.222");
    env.cookies.set("_gid", "GA1.1.333");
    env.cookies.set("_gat", "1");
    env.cookies.set("_fbp", "fb.1.444");
    env.cookies.set("_fbc", "fb.1.555");

    const granted = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    syncConsentRuntime(granted.consent, {
      gaMeasurementId: "G-REVOKE1",
      metaPixelId: "777666555",
      nowMs,
    });
    for (const s of env.appendedScripts) {
      s.onload?.();
    }
    assert.equal(isGoogleAnalyticsLoaded("G-REVOKE1"), true);
    assert.equal(isMetaPixelLoaded("777666555"), true);

    const fbqCountBefore = env.mockWindow.fbq.queue.length;

    const revoked = saveCookieConsent(
      {
        analytics: false,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs + 5000
    );
    const revokeResult = syncConsentRuntime(revoked.consent, {
      gaMeasurementId: "G-REVOKE1",
      metaPixelId: "777666555",
      nowMs: nowMs + 5000,
    });

    assert.equal(revokeResult.gaRevoked, true);
    assert.equal(revokeResult.metaRevoked, true);
    assert.equal(revokeResult.requiresManualReloadForFullUnload, true);
    assert.equal(env.getReloadCount(), 0);
    assert.equal(env.mockWindow["ga-disable-G-REVOKE1"], true);

    for (const removed of ["_ga", "_ga_ABC123", "_gid", "_gat", "_fbp", "_fbc", "wm_utm"]) {
      assert.equal(env.cookies.has(removed), false, `Expected ${removed} to be cleared`);
    }

    assert.equal(env.cookies.get("sb-proj-auth-token"), "session-secret");
    assert.equal(env.cookies.get("wm_locale"), "en");
    assert.ok(env.cookies.has(CONSENT_COOKIE_NAME));

    const recentFbq = env.mockWindow.fbq.queue
      .slice(fbqCountBefore)
      .map((a) => Array.from(a));
    assert.ok(
      recentFbq.some((c) => c[0] === "consent" && c[1] === "revoke"),
      "Expected fbq('consent', 'revoke') on revocation"
    );

    const dlLenAfterRevoke = env.mockWindow.dataLayer.length;
    const fbqLenAfterRevoke = env.mockWindow.fbq.queue.length;
    trackAnalyticsEvent("sign_up", { method: "email" }, nowMs + 6000);
    trackAnalyticsEvent("company_profile_saved", undefined, nowMs + 6000);
    assert.equal(env.mockWindow.dataLayer.length, dlLenAfterRevoke);
    assert.equal(env.mockWindow.fbq.queue.length, fbqLenAfterRevoke);

    // After subsequent fresh mount/reload, scripts do NOT load and reload count stays 0
    simulateFreshPageMount(env);
    const postReloadSync = syncConsentRuntime(readCookieConsent(nowMs + 7000), {
      gaMeasurementId: "G-REVOKE1",
      metaPixelId: "777666555",
      nowMs: nowMs + 7000,
    });
    assert.equal(postReloadSync.gaLoaded, false);
    assert.equal(postReloadSync.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);
    assert.equal(env.getReloadCount(), 0);
  } finally {
    env.cleanup();
  }
});

test("8 & 11. Legacy consent without version and remount with invalid consent fail closed without loading scripts", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.parse("2027-01-01T12:00:00.000Z");
  try {
    const legacy = encodeURIComponent(
      JSON.stringify({
        necessary: true,
        analytics: true,
        marketing: true,
        updatedAt: "2027-01-01T10:00:00.000Z",
      })
    );
    env.cookies.set(CONSENT_COOKIE_NAME, legacy);
    env.storage.set(CONSENT_STORAGE_KEY, legacy);

    assert.equal(readCookieConsent(nowMs), null);
    assert.equal(parseCookieConsent(legacy, nowMs), null);

    // Remount with invalid/legacy persisted state loads ZERO scripts
    simulateFreshPageMount(env);
    const sync = syncConsentRuntime(readCookieConsent(nowMs), {
      gaMeasurementId: "G-LEGACY",
      metaPixelId: "12345",
      nowMs,
    });
    assert.equal(sync.gaLoaded, false);
    assert.equal(sync.metaLoaded, false);
    assert.equal(env.appendedScripts.length, 0);
  } finally {
    env.cleanup();
  }
});

test("9. Expired consent (> 180 days) is rejected and reading never renews TTL", () => {
  const env = createMockBrowserEnv();
  const createdMs = Date.parse("2027-01-01T00:00:00.000Z");
  try {
    const saved = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      createdMs
    );
    const originalCookie = env.cookies.get(CONSENT_COOKIE_NAME);
    const originalStorage = env.storage.get(CONSENT_STORAGE_KEY);

    const day179 = createdMs + (CONSENT_MAX_AGE_SECONDS - 60) * 1000;
    const beforeExpiry = readCookieConsent(day179);
    assert.deepEqual(beforeExpiry, saved.consent);
    assert.equal(env.cookies.get(CONSENT_COOKIE_NAME), originalCookie);
    assert.equal(env.storage.get(CONSENT_STORAGE_KEY), originalStorage);

    const day180 = createdMs + CONSENT_MAX_AGE_SECONDS * 1000;
    assert.equal(readCookieConsent(day180), null);
  } finally {
    env.cleanup();
  }
});

test("10. Corrupted consent payloads and tampered TTLs are rejected (fail-closed)", () => {
  const nowMs = Date.parse("2027-01-01T12:00:00.000Z");
  const badPayloads = [
    "",
    "not-json",
    "%E0%A4%A",
    JSON.stringify([]),
    JSON.stringify({
      version: 1,
      necessary: true,
      analytics: true,
      marketing: true,
      analyticsProviderActive: true,
      marketingProviderActive: true,
      updatedAt: "2027-01-01T00:00:00.000Z",
      expiresAt: "2027-06-01T00:00:00.000Z",
    }),
    // Pre-UTM v2 scope must be rejected so historical consents never auto-enable UTM
    JSON.stringify({
      version: 2,
      necessary: true,
      analytics: true,
      marketing: true,
      analyticsProviderActive: true,
      marketingProviderActive: true,
      updatedAt: "2027-01-01T00:00:00.000Z",
      expiresAt: "2027-06-01T00:00:00.000Z",
    }),
    // Missing provider activation booleans
    JSON.stringify({
      version: CONSENT_SCHEMA_VERSION,
      necessary: true,
      analytics: true,
      marketing: true,
      updatedAt: "2027-01-01T00:00:00.000Z",
      expiresAt: "2027-06-01T00:00:00.000Z",
    }),
    JSON.stringify({
      version: CONSENT_SCHEMA_VERSION,
      necessary: false,
      analytics: true,
      marketing: true,
      analyticsProviderActive: true,
      marketingProviderActive: true,
      updatedAt: "2027-01-01T00:00:00.000Z",
      expiresAt: "2027-06-01T00:00:00.000Z",
    }),
    // Tampered 10-year TTL
    JSON.stringify({
      version: CONSENT_SCHEMA_VERSION,
      necessary: true,
      analytics: true,
      marketing: true,
      analyticsProviderActive: true,
      marketingProviderActive: true,
      updatedAt: "2027-01-01T00:00:00.000Z",
      expiresAt: "2037-01-01T00:00:00.000Z",
    }),
    // expiresAt before updatedAt
    JSON.stringify({
      version: CONSENT_SCHEMA_VERSION,
      necessary: true,
      analytics: true,
      marketing: true,
      analyticsProviderActive: true,
      marketingProviderActive: true,
      updatedAt: "2027-01-01T12:00:00.000Z",
      expiresAt: "2026-12-31T00:00:00.000Z",
    }),
    // Future updatedAt beyond skew tolerance
    JSON.stringify({
      version: CONSENT_SCHEMA_VERSION,
      necessary: true,
      analytics: true,
      marketing: true,
      analyticsProviderActive: true,
      marketingProviderActive: true,
      updatedAt: "2027-01-02T00:00:00.000Z",
      expiresAt: "2027-06-01T00:00:00.000Z",
    }),
  ];

  for (const payload of badPayloads) {
    assert.equal(parseCookieConsent(payload, nowMs), null, `Should reject: ${payload}`);
  }
});

test("12. Conflict between cookie and localStorage triggers fail-closed (null)", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const cookieVal = serializeCookieConsent(
      makeValidConsent({ analytics: true, marketing: true }, nowMs)
    );
    const storageVal = serializeCookieConsent(
      makeValidConsent({ analytics: false, marketing: false }, nowMs)
    );

    env.cookies.set(CONSENT_COOKIE_NAME, cookieVal);
    env.storage.set(CONSENT_STORAGE_KEY, storageVal);
    assert.equal(readCookieConsent(nowMs + 1000), null);

    env.storage.set(CONSENT_STORAGE_KEY, "{broken-json");
    assert.equal(readCookieConsent(nowMs + 1000), null);

    env.cookies.set(
      CONSENT_COOKIE_NAME,
      encodeURIComponent(
        JSON.stringify({ necessary: true, analytics: true, marketing: true })
      )
    );
    env.storage.set(CONSENT_STORAGE_KEY, storageVal);
    assert.equal(readCookieConsent(nowMs + 1000), null);
  } finally {
    env.cleanup();
  }
});

test("13. Cross-tab synchronization propagates updates, revocations, deletions without write loops or TTL renewal", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now();
  try {
    const ignored = resolveCrossTabConsentUpdate(
      { key: "other_key", newValue: "123" },
      nowMs
    );
    assert.equal(ignored.ignored, true);

    const saved = saveCookieConsent(
      {
        analytics: true,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: false,
      },
      nowMs
    );
    const writesBeforeSync = env.cookieWriteLog.length;

    const serialized = env.storage.get(CONSENT_STORAGE_KEY);
    const updatedOutcome = resolveCrossTabConsentUpdate(
      { key: CONSENT_STORAGE_KEY, newValue: serialized },
      nowMs + 60_000
    );
    assert.equal(updatedOutcome.ignored, false);
    assert.equal(updatedOutcome.openBanner, false);
    assert.deepEqual(updatedOutcome.consent, saved.consent);
    assert.equal(env.cookieWriteLog.length, writesBeforeSync);
    assert.equal(updatedOutcome.consent.expiresAt, saved.consent.expiresAt);

    // Real deletion from localStorage + StorageEvent
    env.storage.delete(CONSENT_STORAGE_KEY);
    const deletedOutcome = resolveCrossTabConsentUpdate(
      { key: CONSENT_STORAGE_KEY, newValue: null },
      nowMs + 65_000
    );
    assert.equal(deletedOutcome.ignored, false);
    assert.equal(deletedOutcome.consent, null);
    assert.equal(deletedOutcome.openBanner, true);
    assert.equal(readCookieConsent(nowMs + 65_000), null);
    assert.equal(env.cookieWriteLog.length, writesBeforeSync);

    const clearedOutcome = resolveCrossTabConsentUpdate(
      { key: null, newValue: null },
      nowMs + 70_000
    );
    assert.equal(clearedOutcome.ignored, false);
    assert.equal(clearedOutcome.consent, null);
    assert.equal(clearedOutcome.openBanner, true);

    const corruptOutcome = resolveCrossTabConsentUpdate(
      { key: CONSENT_STORAGE_KEY, newValue: "corrupt" },
      nowMs + 75_000
    );
    assert.equal(corruptOutcome.ignored, false);
    assert.equal(corruptOutcome.consent, null);
    assert.equal(corruptOutcome.openBanner, true);
  } finally {
    env.cleanup();
  }
});

test("14. No duplicate script injection, no duplicate init on repeated calls or revoke/re-grant, and zero reload loops", () => {
  const env = createMockBrowserEnv();
  const nowMs = Date.now() - 5000;
  try {
    const saved = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs
    );
    const consent = saved.consent;

    assert.equal(ensureGoogleAnalyticsLoaded("", consent, nowMs), false);
    assert.equal(ensureMetaPixelLoaded("   ", consent, nowMs), false);
    assert.equal(env.appendedScripts.length, 0);

    assert.equal(ensureGoogleAnalyticsLoaded("G-SINGLE", consent, nowMs), true);
    assert.equal(ensureGoogleAnalyticsLoaded("G-SINGLE", consent, nowMs), true);
    assert.equal(ensureMetaPixelLoaded("111222333", consent, nowMs), true);
    assert.equal(ensureMetaPixelLoaded("111222333", consent, nowMs), true);

    for (const s of env.appendedScripts) {
      s.onload?.();
    }

    assert.equal(env.appendedScripts.length, 2);

    const gaConfigs = env.mockWindow.dataLayer
      .map((a) => Array.from(a))
      .filter((c) => c[0] === "config");
    assert.equal(gaConfigs.length, 1);

    const metaInits = env.mockWindow.fbq.queue
      .map((a) => Array.from(a))
      .filter((c) => c[0] === "init");
    assert.equal(metaInits.length, 1);

    // Revoke then re-grant in same runtime: still 1 script and 1 init/config per provider!
    const revoked = saveCookieConsent(
      {
        analytics: false,
        marketing: false,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs + 1000
    );
    syncConsentRuntime(revoked.consent, {
      gaMeasurementId: "G-SINGLE",
      metaPixelId: "111222333",
      nowMs: nowMs + 1000,
    });

    const regranted = saveCookieConsent(
      {
        analytics: true,
        marketing: true,
        analyticsProviderActive: true,
        marketingProviderActive: true,
      },
      nowMs + 2000
    );
    syncConsentRuntime(regranted.consent, {
      gaMeasurementId: "G-SINGLE",
      metaPixelId: "111222333",
      nowMs: nowMs + 2000,
    });

    assert.equal(env.appendedScripts.length, 2);
    assert.equal(
      env.mockWindow.dataLayer
        .map((a) => Array.from(a))
        .filter((c) => c[0] === "config").length,
      1
    );
    assert.equal(
      env.mockWindow.fbq.queue
        .map((a) => Array.from(a))
        .filter((c) => c[0] === "init").length,
      1
    );
    const lastMetaCall = Array.from(
      env.mockWindow.fbq.queue[env.mockWindow.fbq.queue.length - 1]
    );
    assert.deepEqual(lastMetaCall, ["consent", "grant"]);
    assert.equal(env.getReloadCount(), 0);
  } finally {
    env.cleanup();
  }
});

test("15. All 7 locales exist with UTF-8 (no BOM / no mojibake), saveError copy, and legacy layout has no hardcoded locale='pl'", () => {
  const checkedFiles = [
    "lib/analytics.ts",
    "components/analytics/AnalyticsAndConsent.tsx",
    "app/(legacy)/layout.tsx",
  ];
  for (const relPath of checkedFiles) {
    const buf = fs.readFileSync(path.resolve(relPath));
    const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
    assert.equal(hasBom, false, `${relPath} must not have UTF-8 BOM`);
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(buf);
    assert.equal(decoded.includes("\uFFFD"), false, `${relPath} contains replacement char`);
  }

  const bannerSource = fs.readFileSync(
    path.resolve("components/analytics/AnalyticsAndConsent.tsx"),
    "utf8"
  );
  const legacyLayoutSource = fs.readFileSync(
    path.resolve("app/(legacy)/layout.tsx"),
    "utf8"
  );

  for (const loc of ["pl", "en", "de", "es", "fr", "uk", "zh"]) {
    assert.match(
      bannerSource,
      new RegExp(
        `\\b${loc}:\\s*\\{[\\s\\S]*?descriptionInactive:[\\s\\S]*?analyticsDescInactive:[\\s\\S]*?marketingDescInactive:[\\s\\S]*?saveError:`
      ),
      `Missing complete active/inactive/saveError copy for locale: ${loc}`
    );
  }

  assert.doesNotMatch(legacyLayoutSource, /<AnalyticsAndConsent\s+locale="pl"\s*\/>/);
  assert.match(legacyLayoutSource, /<AnalyticsAndConsent\s*\/>/);
});

test("16. Auth session cookies, wm_locale, and RFQ sessionStorage remain untouched while marketing revocation clears wm_utm", () => {
  const env = createMockBrowserEnv();
  const sessionStore = new Map([["rfq_draft_offer-42", '{"message":"test"}']]);
  env.mockWindow.sessionStorage = {
    getItem: (k) => (sessionStore.has(k) ? sessionStore.get(k) : null),
    setItem: (k, v) => sessionStore.set(k, String(v)),
    removeItem: (k) => sessionStore.delete(k),
    clear: () => sessionStore.clear(),
  };

  try {
    env.cookies.set("sb-demo-auth-token.0", "jwt-part-0");
    env.cookies.set("wm_locale", "zh");
    env.cookies.set("wm_utm", "%7B%22utm_source%22%3A%22linkedin%22%7D");
    env.cookies.set("_ga", "GA1.1.1");
    env.cookies.set("_ga_XYZ", "GS1.1.2");
    env.cookies.set("_gid", "GA1.1.3");
    env.cookies.set("_gat", "1");
    env.cookies.set("_fbp", "fb.1.1");
    env.cookies.set("_fbc", "fb.1.2");
    env.storage.set(
      "wm_utm",
      '{"utm":{"utm_source":"linkedin"},"expiresAt":9999999999999}'
    );

    revokeGoogleAnalytics("G-TEST", null);
    revokeMetaPixel();

    for (const removed of ["_ga", "_ga_XYZ", "_gid", "_gat", "_fbp", "_fbc", "wm_utm"]) {
      assert.equal(env.cookies.has(removed), false, `Expected ${removed} removed`);
    }
    assert.equal(env.storage.has("wm_utm"), false);
    assert.equal(env.cookies.get("sb-demo-auth-token.0"), "jwt-part-0");
    assert.equal(env.cookies.get("wm_locale"), "zh");
    assert.equal(sessionStore.get("rfq_draft_offer-42"), '{"message":"test"}');
  } finally {
    env.cleanup();
  }
});
