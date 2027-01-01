export const CONSENT_COOKIE_NAME = "wm_cookie_consent";
export const CONSENT_STORAGE_KEY = "wm_cookie_consent";
// Version 3 extends the Marketing consent scope to explicitly cover first-party UTM
// campaign attribution alongside optional Meta Pixel, invalidating pre-UTM v2 consents.
export const CONSENT_SCHEMA_VERSION = 3 as const;
// SEC.2.1C.1 UTM Privacy Safe Mode: automatic UTM attribution is disabled in code by default.
// Cannot be activated via env vars, URL params, cookies, or localStorage.
// UOFF-R02 mandatory future release gate: flipping this flag to `true` alone is forbidden —
// reactivation requires updated disclosures, invalidation of prior consent in relevant scope,
// fresh user consent, aligned banner copy (UOFF-R04), and a full owner release gate.
export const UTM_ATTRIBUTION_ENABLED = false as const;
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180 days
export const CONSENT_TTL_MS = CONSENT_MAX_AGE_SECONDS * 1000;
export const MAX_SAFE_TIMEOUT_MS = 2_147_483_647; // Max 32-bit signed setTimeout delay (~24.85 days)
export const OPEN_COOKIE_SETTINGS_EVENT = "wm:open-cookie-settings";
export const CONSENT_CHANGED_EVENT = "wm:cookie-consent-changed";

const UTM_COOKIE_KEY = "wm_utm";
const UTM_STORAGE_KEY_INTERNAL = "wm_utm";

const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000; // 5 minutes
const GA_SCRIPT_ELEMENT_ID = "wm-ga-gtag-script";
const META_SCRIPT_ELEMENT_ID = "wm-meta-pixel-script";

export type CookieConsent = {
  version: typeof CONSENT_SCHEMA_VERSION;
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  analyticsProviderActive: boolean;
  marketingProviderActive: boolean;
  updatedAt: string;
  expiresAt: string;
};

export type ConsentCategory = "analytics" | "marketing";

export type SaveCookieConsentInput = {
  analytics: boolean;
  marketing: boolean;
  analyticsProviderActive?: boolean;
  marketingProviderActive?: boolean;
};

export type SaveCookieConsentResult = {
  persisted: boolean;
  consent: CookieConsent | null;
  requested: CookieConsent;
  cookiePersisted: boolean;
  storagePersisted: boolean;
  storageAvailable: boolean;
  priorConsentInvalidated: boolean;
};

type FbqFunction = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: (...args: unknown[]) => void;
  loaded?: boolean;
  version?: string;
};

type RuntimeScriptState = "loading" | "loaded" | "revoked";

export type ConsentRuntimeConfig = {
  gaMeasurementId?: string;
  metaPixelId?: string;
  nowMs?: number;
};

export type ConsentRuntimeSyncResult = {
  gaLoaded: boolean;
  gaRevoked: boolean;
  gaRequiresFreshConsent: boolean;
  metaLoaded: boolean;
  metaRevoked: boolean;
  metaRequiresFreshConsent: boolean;
  requiresManualReloadForFullUnload: boolean;
};

export type CrossTabSyncOutcome = {
  ignored: boolean;
  consent: CookieConsent | null;
  openBanner: boolean;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: FbqFunction;
    _fbq?: FbqFunction;
    __wmGaConsentDefaultSet?: boolean;
    __wmGaInitializedId?: string;
    __wmGaScriptState?: RuntimeScriptState;
    __wmGaScriptEverLoaded?: boolean;
    __wmMetaInitializedId?: string;
    __wmMetaScriptState?: RuntimeScriptState;
    __wmMetaScriptEverLoaded?: boolean;
    __wmConsentRuntimeDenied?: {
      analytics: boolean;
      marketing: boolean;
    };
    __wmConsentRuntimeDeniedAt?: {
      analytics: number | null;
      marketing: number | null;
    };
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeCandidate(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("{")) {
    return trimmed;
  }
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return "";
  }
}

function getRuntimeDenialLock(): { analytics: boolean; marketing: boolean } {
  if (typeof window === "undefined") {
    return { analytics: false, marketing: false };
  }
  return (
    window.__wmConsentRuntimeDenied ?? { analytics: false, marketing: false }
  );
}

function getRuntimeDenialTimestamps(): {
  analytics: number | null;
  marketing: number | null;
} {
  if (typeof window === "undefined") {
    return { analytics: null, marketing: null };
  }
  return (
    window.__wmConsentRuntimeDeniedAt ?? { analytics: null, marketing: null }
  );
}

function setRuntimeDenialLock(
  category: ConsentCategory,
  denied: boolean,
  atMs: number = Date.now()
): void {
  if (typeof window === "undefined") return;
  const current = window.__wmConsentRuntimeDenied ?? {
    analytics: false,
    marketing: false,
  };
  const currentAt = window.__wmConsentRuntimeDeniedAt ?? {
    analytics: null,
    marketing: null,
  };
  window.__wmConsentRuntimeDenied = {
    ...current,
    [category]: denied,
  };
  window.__wmConsentRuntimeDeniedAt = {
    ...currentAt,
    [category]: denied ? Math.max(currentAt[category] ?? 0, atMs) : null,
  };
}

export function isConsentValidAt(
  consent: CookieConsent | null | undefined,
  nowMs: number = Date.now()
): consent is CookieConsent {
  if (!isPlainObject(consent)) {
    return false;
  }

  if (
    consent.version !== CONSENT_SCHEMA_VERSION ||
    consent.necessary !== true ||
    typeof consent.analytics !== "boolean" ||
    typeof consent.marketing !== "boolean" ||
    typeof consent.analyticsProviderActive !== "boolean" ||
    typeof consent.marketingProviderActive !== "boolean" ||
    typeof consent.updatedAt !== "string" ||
    typeof consent.expiresAt !== "string"
  ) {
    return false;
  }

  const updatedAtMs = Date.parse(consent.updatedAt);
  const expiresAtMs = Date.parse(consent.expiresAt);

  if (!Number.isFinite(updatedAtMs) || !Number.isFinite(expiresAtMs)) {
    return false;
  }

  if (expiresAtMs <= updatedAtMs) {
    return false;
  }

  if (expiresAtMs - updatedAtMs > CONSENT_TTL_MS) {
    return false;
  }

  if (updatedAtMs > nowMs + CLOCK_SKEW_TOLERANCE_MS) {
    return false;
  }

  if (nowMs >= expiresAtMs) {
    return false;
  }

  return true;
}

export function parseCookieConsent(
  raw: string | null | undefined,
  nowMs: number = Date.now()
): CookieConsent | null {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return null;
  }

  try {
    const decoded = decodeCandidate(raw);
    if (!decoded) return null;

    const parsed: unknown = JSON.parse(decoded);
    if (!isPlainObject(parsed)) {
      return null;
    }

    const candidate: CookieConsent = {
      version: parsed.version as typeof CONSENT_SCHEMA_VERSION,
      necessary: parsed.necessary as true,
      analytics: parsed.analytics as boolean,
      marketing: parsed.marketing as boolean,
      analyticsProviderActive: parsed.analyticsProviderActive as boolean,
      marketingProviderActive: parsed.marketingProviderActive as boolean,
      updatedAt: parsed.updatedAt as string,
      expiresAt: parsed.expiresAt as string,
    };

    return isConsentValidAt(candidate, nowMs) ? candidate : null;
  } catch {
    return null;
  }
}

function readRawConsentCookie(): { available: boolean; raw: string | null } {
  if (typeof document === "undefined") {
    return { available: false, raw: null };
  }

  try {
    const cookieString = document.cookie ?? "";
    if (!cookieString) {
      return { available: true, raw: null };
    }
    const entries = cookieString.split(";").map((entry) => entry.trim());
    const match = entries.find((entry) =>
      entry.startsWith(`${CONSENT_COOKIE_NAME}=`)
    );
    if (!match) {
      return { available: true, raw: null };
    }
    return {
      available: true,
      raw: match.slice(CONSENT_COOKIE_NAME.length + 1),
    };
  } catch {
    return { available: false, raw: null };
  }
}

function readRawConsentStorage(): { available: boolean; raw: string | null } {
  if (typeof window === "undefined") {
    return { available: false, raw: null };
  }

  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    return { available: true, raw };
  } catch {
    return { available: false, raw: null };
  }
}

function consentsMatch(a: CookieConsent, b: CookieConsent): boolean {
  return (
    a.version === b.version &&
    a.necessary === b.necessary &&
    a.analytics === b.analytics &&
    a.marketing === b.marketing &&
    a.analyticsProviderActive === b.analyticsProviderActive &&
    a.marketingProviderActive === b.marketingProviderActive &&
    a.updatedAt === b.updatedAt &&
    a.expiresAt === b.expiresAt
  );
}

/**
 * Reads the current validated v2 cookie consent without renewing TTL or rewriting storage.
 *
 * Storage contract (CONS-01):
 * - Cookie `wm_cookie_consent` is the mandatory persisted source of truth.
 * - `localStorage` is a cross-tab mirror only and can NEVER resurrect a missing/deleted cookie.
 * - When `localStorage` is technically available, its entry must exist and match the cookie;
 *   deleting `localStorage` or having conflicting/corrupted/expired state fails closed (`null`).
 * - When `localStorage` is technically unavailable (throws), a valid unexpired v2 cookie is accepted.
 */
export function readCookieConsent(nowMs: number = Date.now()): CookieConsent | null {
  if (typeof window === "undefined") return null;

  const cookieState = readRawConsentCookie();
  if (
    !cookieState.available ||
    typeof cookieState.raw !== "string" ||
    cookieState.raw.length === 0
  ) {
    return null;
  }

  const parsedCookie = parseCookieConsent(cookieState.raw, nowMs);
  if (!parsedCookie) {
    return null;
  }

  const storageState = readRawConsentStorage();
  if (!storageState.available) {
    return parsedCookie;
  }

  if (typeof storageState.raw !== "string" || storageState.raw.length === 0) {
    // localStorage is available, but consent key was removed -> fail-closed.
    return null;
  }

  const parsedStorage = parseCookieConsent(storageState.raw, nowMs);
  if (!parsedStorage || !consentsMatch(parsedCookie, parsedStorage)) {
    return null;
  }

  return parsedCookie;
}

export function serializeCookieConsent(consent: CookieConsent): string {
  return encodeURIComponent(JSON.stringify(consent));
}

/**
 * Client-side fail-closed check for whether first-party UTM marketing attribution is allowed.
 * Independent of `marketingProviderActive` (which tracks Meta Pixel activation only).
 */
export function hasMarketingConsentForUtm(nowMs: number = Date.now()): boolean {
  if (typeof window === "undefined") return false;
  if (getRuntimeDenialLock().marketing) {
    return false;
  }
  const consent = readCookieConsent(nowMs);
  return Boolean(consent && consent.marketing);
}

/**
 * Server-side defense-in-depth check of the `wm_cookie_consent` cookie for UTM attribution.
 * Note: server code cannot inspect browser localStorage or in-memory runtime denial locks;
 * client-side fail-closed gating remains the primary enforcement layer.
 */
export function hasServerMarketingConsentForUtm(
  rawConsentCookie: string | undefined | null,
  nowMs: number = Date.now()
): boolean {
  const parsed = parseCookieConsent(rawConsentCookie, nowMs);
  return Boolean(parsed && parsed.marketing);
}

export function notifyConsentChanged(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT));
  } catch {
    // ignore in restricted environments
  }
}

/**
 * Selectively clears ONLY `wm_utm` from cookie and localStorage.
 * Never touches session cookies, `wm_locale`, `wm_cookie_consent`, or `rfq_draft_*`.
 */
export function clearUtmPersistence(): void {
  if (typeof document !== "undefined") {
    try {
      const hostname =
        typeof window !== "undefined" ? window.location?.hostname ?? "" : "";
      const isHttps =
        typeof window !== "undefined" && window.location?.protocol === "https:";
      const domains = getCandidateCookieDomains(hostname);

      for (const domain of domains) {
        const domainAttr = domain ? `; domain=${domain}` : "";
        document.cookie = `${UTM_COOKIE_KEY}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax${domainAttr}`;
        if (isHttps) {
          document.cookie = `${UTM_COOKIE_KEY}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax; Secure${domainAttr}`;
        }
      }
    } catch {
      // ignore cookie deletion errors
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(UTM_STORAGE_KEY_INTERNAL);
    } catch {
      // ignore storage deletion errors
    }
  }
}

/**
 * Selectively removes ONLY `wm_cookie_consent` from cookie and localStorage.
 * Never touches session cookies, `wm_locale`, `wm_utm`, or `rfq_draft_*`.
 */
function clearConsentPersistence(): void {
  if (typeof document !== "undefined") {
    try {
      const hostname =
        typeof window !== "undefined" ? window.location?.hostname ?? "" : "";
      const isHttps =
        typeof window !== "undefined" && window.location?.protocol === "https:";
      const domains = getCandidateCookieDomains(hostname);

      for (const domain of domains) {
        const domainAttr = domain ? `; domain=${domain}` : "";
        document.cookie = `${CONSENT_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax${domainAttr}`;
        if (isHttps) {
          document.cookie = `${CONSENT_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax; Secure${domainAttr}`;
        }
      }
    } catch {
      // ignore cookie deletion errors
    }
  }

  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(CONSENT_STORAGE_KEY);
    } catch {
      // ignore storage deletion errors
    }
  }
}

/**
 * Attempts to persist v2 consent and verifies persistence by re-reading actual storage state.
 * Never returns `persisted: true` unless the written consent is confirmed by `readCookieConsent`.
 * When saving a refusal/revocation fails, selectively attempts to invalidate `wm_cookie_consent`
 * in cookie and localStorage so a manual reload cannot reactivate scripts from stale consent.
 */
export function saveCookieConsent(
  input: SaveCookieConsentInput,
  nowMs: number = Date.now()
): SaveCookieConsentResult {
  const requested: CookieConsent = {
    version: CONSENT_SCHEMA_VERSION,
    necessary: true,
    analytics: Boolean(input.analytics),
    marketing: Boolean(input.marketing),
    analyticsProviderActive: Boolean(input.analyticsProviderActive),
    marketingProviderActive: Boolean(input.marketingProviderActive),
    updatedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + CONSENT_TTL_MS).toISOString(),
  };

  if (typeof window === "undefined") {
    return {
      persisted: false,
      consent: null,
      requested,
      cookiePersisted: false,
      storagePersisted: false,
      storageAvailable: false,
      priorConsentInvalidated: false,
    };
  }

  const serialized = serializeCookieConsent(requested);

  try {
    const isHttps = window.location?.protocol === "https:";
    document.cookie = `${CONSENT_COOKIE_NAME}=${serialized}; path=/; max-age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax${
      isHttps ? "; Secure" : ""
    }`;
  } catch {
    // handled by verification read below
  }

  let storageAvailable = true;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, serialized);
  } catch {
    storageAvailable = false;
  }

  const cookieState = readRawConsentCookie();
  const parsedCookie = cookieState.raw
    ? parseCookieConsent(cookieState.raw, nowMs)
    : null;
  const cookiePersisted = Boolean(
    parsedCookie && consentsMatch(parsedCookie, requested)
  );

  const storageState = readRawConsentStorage();
  storageAvailable = storageAvailable && storageState.available;
  const parsedStorage = storageState.raw
    ? parseCookieConsent(storageState.raw, nowMs)
    : null;
  const storagePersisted = Boolean(
    storageAvailable && parsedStorage && consentsMatch(parsedStorage, requested)
  );

  const verified = readCookieConsent(nowMs);
  const persisted = Boolean(verified && consentsMatch(verified, requested));

  let priorConsentInvalidated = false;
  if (!persisted && (!requested.analytics || !requested.marketing)) {
    // CONS-02A: Try to selectively invalidate stale `wm_cookie_consent` so a manual
    // refresh cannot re-enable optional scripts from a previously accepted consent.
    clearConsentPersistence();
    priorConsentInvalidated = readCookieConsent(nowMs) === null;
  }

  // Update in-memory runtime denial locks immediately with monotonic timestamp (CONS-02B).
  setRuntimeDenialLock("analytics", !requested.analytics || !persisted, nowMs);
  setRuntimeDenialLock("marketing", !requested.marketing || !persisted, nowMs);

  if (!requested.analytics) {
    clearCookiesByCategory("analytics");
  }
  if (!requested.marketing) {
    clearCookiesByCategory("marketing");
    clearUtmPersistence();
  }

  const effectiveForRuntime = persisted ? verified : null;
  applyGoogleConsent(
    !requested.analytics
      ? {
          ...requested,
          analytics: false,
        }
      : effectiveForRuntime
  );
  applyMetaConsent(!requested.marketing ? null : effectiveForRuntime);
  notifyConsentChanged();

  return {
    persisted,
    consent: persisted ? verified : null,
    requested,
    cookiePersisted,
    storagePersisted,
    storageAvailable,
    priorConsentInvalidated,
  };
}

function isAnalyticsCookieName(name: string): boolean {
  return (
    name === "_ga" ||
    name.startsWith("_ga_") ||
    name === "_gid" ||
    name === "_gat" ||
    name.startsWith("_gat_")
  );
}

function isMarketingCookieName(name: string): boolean {
  return name === "_fbp" || name === "_fbc" || name === UTM_COOKIE_KEY;
}

function getCandidateCookieDomains(hostname: string): string[] {
  const domains: string[] = [""];
  const normalized = hostname.trim().toLowerCase();

  if (
    !normalized ||
    normalized === "localhost" ||
    /^\d{1,3}(\.\d{1,3}){3}$/.test(normalized) ||
    normalized.includes(":")
  ) {
    return domains;
  }

  const parts = normalized.split(".").filter(Boolean);
  if (parts.length < 2) {
    return domains;
  }

  for (let i = 0; i <= parts.length - 2; i += 1) {
    const candidate = parts.slice(i).join(".");
    domains.push(candidate);
    domains.push(`.${candidate}`);
  }

  return Array.from(new Set(domains));
}

/**
 * Selectively expires first-party cookies accessible to the application for the given category.
 * Note: HttpOnly cookies and cookies scoped to external third-party domains cannot be deleted from browser JS.
 * Never removes session cookies, `wm_locale`, `wm_cookie_consent`, `wm_utm`, or `rfq_draft_*`.
 */
export function clearCookiesByCategory(category: ConsentCategory): string[] {
  if (typeof document === "undefined") {
    return [];
  }

  const matcher =
    category === "analytics" ? isAnalyticsCookieName : isMarketingCookieName;
  const cleared: string[] = [];

  try {
    const cookieString = document.cookie ?? "";
    if (!cookieString) return [];

    const names = Array.from(
      new Set(
        cookieString
          .split(";")
          .map((entry) => entry.trim().split("=")[0]?.trim() ?? "")
          .filter((name) => name.length > 0 && matcher(name))
      )
    );

    if (names.length === 0) return [];

    const hostname =
      typeof window !== "undefined" ? window.location?.hostname ?? "" : "";
    const isHttps =
      typeof window !== "undefined" && window.location?.protocol === "https:";
    const domains = getCandidateCookieDomains(hostname);

    for (const name of names) {
      for (const domain of domains) {
        const domainAttr = domain ? `; domain=${domain}` : "";
        document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax${domainAttr}`;
        if (isHttps) {
          document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; SameSite=Lax; Secure${domainAttr}`;
        }
      }
      cleared.push(name);
    }
  } catch {
    // ignore cookie deletion errors
  }

  return cleared;
}

function ensureGtagFunction(): ((...args: unknown[]) => void) | null {
  if (typeof window === "undefined") return null;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    // gtag.js requires pushing the native `arguments` object (not a rest array) into dataLayer.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  }
  return window.gtag;
}

export function setGoogleAnalyticsDisabled(
  measurementId: string,
  disabled: boolean
): void {
  if (typeof window === "undefined") return;
  const id = measurementId.trim();
  if (!id) return;
  window[`ga-disable-${id}`] = disabled;
}

/**
 * Updates Google Consent Mode v2 state when gtag is already present.
 * CONS-08: Decoupled from Meta Pixel marketing consent — Google Ads signals
 * (`ad_storage`, `ad_user_data`, `ad_personalization`) always remain `denied`.
 * Does not load gtag.js or initialize GA4 by itself.
 */
export function applyGoogleConsent(consent: CookieConsent | null): void {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }

  const locks = getRuntimeDenialLock();
  const analyticsGranted = Boolean(
    consent?.analytics &&
      consent.analyticsProviderActive &&
      !locks.analytics
  );

  window.gtag("consent", "update", {
    analytics_storage: analyticsGranted ? "granted" : "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
}

function getVerifiedActiveConsent(
  consent: CookieConsent | null,
  nowMs: number
): CookieConsent | null {
  if (!isConsentValidAt(consent, nowMs)) {
    return null;
  }
  const persisted = readCookieConsent(nowMs);
  if (!persisted || !consentsMatch(consent, persisted)) {
    return null;
  }
  return persisted;
}

/**
 * Basic Consent Mode loader for GA4:
 * Re-validates consent freshness, persisted storage, activation scope, and runtime denial locks.
 * Never loads or configures GA4 without verified persisted analytics consent and a non-empty ID.
 */
export function ensureGoogleAnalyticsLoaded(
  measurementId: string,
  consent: CookieConsent | null,
  nowMs: number = Date.now()
): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const id = measurementId.trim();
  if (!id) return false;

  const verified = getVerifiedActiveConsent(consent, nowMs);
  if (
    !verified ||
    !verified.analytics ||
    !verified.analyticsProviderActive ||
    getRuntimeDenialLock().analytics
  ) {
    return false;
  }

  setGoogleAnalyticsDisabled(id, false);

  const gtag = ensureGtagFunction();
  if (!gtag) return false;

  if (!window.__wmGaConsentDefaultSet) {
    gtag("consent", "default", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    window.__wmGaConsentDefaultSet = true;
  }

  applyGoogleConsent(verified);

  if (window.__wmGaInitializedId === id) {
    if (window.__wmGaScriptEverLoaded) {
      window.__wmGaScriptState = "loaded";
      return true;
    }
    if (window.__wmGaScriptState !== "revoked") {
      return true;
    }
  }

  if (!document.getElementById(GA_SCRIPT_ELEMENT_ID) && !window.__wmGaScriptEverLoaded) {
    const script = document.createElement("script");
    script.id = GA_SCRIPT_ELEMENT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    window.__wmGaScriptState = "loading";
    script.onload = () => {
      window.__wmGaScriptEverLoaded = true;
      const latest = readCookieConsent();
      const revokedInFlight =
        window.__wmGaScriptState === "revoked" ||
        !latest?.analytics ||
        !latest.analyticsProviderActive ||
        getRuntimeDenialLock().analytics;
      if (revokedInFlight) {
        revokeGoogleAnalytics(id, latest);
        return;
      }
      window.__wmGaScriptState = "loaded";
    };
    document.head.appendChild(script);
  }

  if (window.__wmGaInitializedId !== id) {
    gtag("js", new Date());
    gtag("config", id, { anonymize_ip: true });
    window.__wmGaInitializedId = id;
  }

  return true;
}

export function isGoogleAnalyticsLoaded(measurementId: string): boolean {
  if (typeof window === "undefined") return false;
  const id = measurementId.trim();
  if (!id) return false;
  return (
    window.__wmGaInitializedId === id &&
    window.__wmGaScriptState !== "revoked"
  );
}

export function revokeGoogleAnalytics(
  measurementId: string,
  consent: CookieConsent | null,
  nowMs: number = Date.now()
): void {
  const id = measurementId.trim();
  if (id) {
    setGoogleAnalyticsDisabled(id, true);
  }
  const wasLoadingInFlight =
    typeof window !== "undefined" &&
    window.__wmGaScriptState === "loading" &&
    !window.__wmGaScriptEverLoaded;

  if (typeof window !== "undefined") {
    window.__wmGaScriptState = "revoked";
    setRuntimeDenialLock("analytics", true, nowMs);
    if (wasLoadingInFlight) {
      delete window.__wmGaInitializedId;
    }
  }
  if (wasLoadingInFlight && typeof document !== "undefined") {
    const scriptEl = document.getElementById(GA_SCRIPT_ELEMENT_ID);
    if (scriptEl && scriptEl.parentNode) {
      scriptEl.parentNode.removeChild(scriptEl);
    }
  }
  applyGoogleConsent(consent ? { ...consent, analytics: false } : null);
  clearCookiesByCategory("analytics");
}

/**
 * Applies Meta Pixel Consent API ('grant' / 'revoke') when fbq is already present.
 * Does not load fbevents.js by itself.
 */
export function applyMetaConsent(consent: CookieConsent | null): void {
  if (typeof window === "undefined" || typeof window.fbq !== "function") {
    return;
  }

  const locks = getRuntimeDenialLock();
  const marketingGranted = Boolean(consent?.marketing && !locks.marketing);

  try {
    window.fbq("consent", marketingGranted ? "grant" : "revoke");
  } catch {
    // non-blocking
  }
}

/**
 * Loads and initializes Meta Pixel strictly after verified persisted marketing consent.
 * Prevents duplicate script injection and duplicate fbq('init', pixelId) calls.
 */
export function ensureMetaPixelLoaded(
  pixelId: string,
  consent: CookieConsent | null,
  nowMs: number = Date.now()
): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  const id = pixelId.trim();
  if (!id) return false;

  const verified = getVerifiedActiveConsent(consent, nowMs);
  if (
    !verified ||
    !verified.marketing ||
    !verified.marketingProviderActive ||
    getRuntimeDenialLock().marketing
  ) {
    return false;
  }

  if (window.__wmMetaInitializedId === id) {
    if (window.__wmMetaScriptEverLoaded) {
      window.__wmMetaScriptState = "loaded";
      applyMetaConsent(verified);
      return true;
    }
    if (window.__wmMetaScriptState !== "revoked") {
      applyMetaConsent(verified);
      return true;
    }
  }

  if (typeof window.fbq !== "function") {
    const fbq: FbqFunction = function fbqStub() {
      if (fbq.callMethod) {
        // eslint-disable-next-line prefer-rest-params
        fbq.callMethod.apply(fbq, arguments as unknown as unknown[]);
      } else {
        // eslint-disable-next-line prefer-rest-params
        fbq.queue?.push(arguments);
      }
    };
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    window.fbq = fbq;
    if (!window._fbq) {
      window._fbq = fbq;
    }
  }

  if (!document.getElementById(META_SCRIPT_ELEMENT_ID) && !window.__wmMetaScriptEverLoaded) {
    const script = document.createElement("script");
    script.id = META_SCRIPT_ELEMENT_ID;
    script.async = true;
    script.src = "https://connect.facebook.net/en_US/fbevents.js";
    window.__wmMetaScriptState = "loading";
    script.onload = () => {
      window.__wmMetaScriptEverLoaded = true;
      const latest = readCookieConsent();
      const revokedInFlight =
        window.__wmMetaScriptState === "revoked" ||
        !latest?.marketing ||
        !latest.marketingProviderActive ||
        getRuntimeDenialLock().marketing;
      if (revokedInFlight) {
        revokeMetaPixel();
        return;
      }
      window.__wmMetaScriptState = "loaded";
    };
    document.head.appendChild(script);
  }

  if (window.__wmMetaInitializedId !== id) {
    // Per Meta Pixel Consent API: revoke before init, then grant after verified consent.
    window.fbq("consent", "revoke");
    window.fbq("init", id);
    window.fbq("consent", "grant");
    window.fbq("track", "PageView");
    window.__wmMetaInitializedId = id;
  } else {
    window.fbq("consent", "grant");
  }

  return true;
}

export function isMetaPixelLoaded(pixelId: string): boolean {
  if (typeof window === "undefined") return false;
  const id = pixelId.trim();
  if (!id) return false;
  return (
    window.__wmMetaInitializedId === id &&
    window.__wmMetaScriptState !== "revoked"
  );
}

export function revokeMetaPixel(nowMs: number = Date.now()): void {
  const wasLoadingInFlight =
    typeof window !== "undefined" &&
    window.__wmMetaScriptState === "loading" &&
    !window.__wmMetaScriptEverLoaded;

  if (typeof window !== "undefined") {
    window.__wmMetaScriptState = "revoked";
    setRuntimeDenialLock("marketing", true, nowMs);

    // If fbevents.js had not yet finished downloading, drop queued init/PageView commands
    // so they cannot execute if the in-flight response still evaluates.
    if (wasLoadingInFlight && window.fbq?.queue && !window.fbq.callMethod) {
      window.fbq.queue.length = 0;
      delete window.__wmMetaInitializedId;
    }
  }

  if (wasLoadingInFlight && typeof document !== "undefined") {
    const scriptEl = document.getElementById(META_SCRIPT_ELEMENT_ID);
    if (scriptEl && scriptEl.parentNode) {
      scriptEl.parentNode.removeChild(scriptEl);
    }
  }

  applyMetaConsent(null);
  clearCookiesByCategory("marketing");
  clearUtmPersistence();
}

/**
 * Checks whether a persisted consent granted a category while that provider was still inactive,
 * meaning fresh consent must be collected before the newly activated provider may run (Section 11).
 */
export function consentRequiresFreshActivationApproval(
  consent: CookieConsent | null,
  config: Pick<ConsentRuntimeConfig, "gaMeasurementId" | "metaPixelId">
): { analytics: boolean; marketing: boolean } {
  const gaActive = Boolean((config.gaMeasurementId ?? "").trim());
  const metaActive = Boolean((config.metaPixelId ?? "").trim());

  return {
    analytics: Boolean(
      gaActive && consent?.analytics && !consent.analyticsProviderActive
    ),
    marketing: Boolean(
      metaActive && consent?.marketing && !consent.marketingProviderActive
    ),
  };
}

/**
 * Reconciles a cross-tab `storage` event into the effective consent state.
 * Never writes to cookie or localStorage and never extends TTL.
 * CONS-02B: A stale/delayed `storage` event with `updatedAt` older than or equal to
 * a local runtime denial timestamp can NEVER release the local denial lock or reactivate tracking.
 */
export function resolveCrossTabConsentUpdate(
  event: Pick<StorageEvent, "key" | "newValue">,
  nowMs: number = Date.now()
): CrossTabSyncOutcome {
  if (event.key !== null && event.key !== CONSENT_STORAGE_KEY) {
    return { ignored: true, consent: null, openBanner: false };
  }

  // Consent deleted or storage cleared in another tab -> fail-closed.
  if (event.newValue === null) {
    setRuntimeDenialLock("analytics", true, nowMs);
    setRuntimeDenialLock("marketing", true, nowMs);
    return { ignored: false, consent: null, openBanner: true };
  }

  const parsedEvent = parseCookieConsent(event.newValue, nowMs);
  if (!parsedEvent) {
    setRuntimeDenialLock("analytics", true, nowMs);
    setRuntimeDenialLock("marketing", true, nowMs);
    return { ignored: false, consent: null, openBanner: true };
  }

  const reconciled = readCookieConsent(nowMs);
  if (!reconciled || !consentsMatch(parsedEvent, reconciled)) {
    setRuntimeDenialLock("analytics", true, nowMs);
    setRuntimeDenialLock("marketing", true, nowMs);
    return { ignored: false, consent: null, openBanner: true };
  }

  const eventUpdatedAtMs = Date.parse(reconciled.updatedAt);
  const locks = getRuntimeDenialLock();
  const deniedAt = getRuntimeDenialTimestamps();

  const analyticsBlockedByNewerLocalDenial =
    locks.analytics &&
    deniedAt.analytics !== null &&
    eventUpdatedAtMs <= deniedAt.analytics;
  const marketingBlockedByNewerLocalDenial =
    locks.marketing &&
    deniedAt.marketing !== null &&
    eventUpdatedAtMs <= deniedAt.marketing;

  if (
    (reconciled.analytics && analyticsBlockedByNewerLocalDenial) ||
    (reconciled.marketing && marketingBlockedByNewerLocalDenial)
  ) {
    // Reject stale delayed storage event from before/at local denial without releasing locks.
    return { ignored: false, consent: null, openBanner: true };
  }

  if (!analyticsBlockedByNewerLocalDenial) {
    setRuntimeDenialLock("analytics", !reconciled.analytics, nowMs);
  }
  if (!marketingBlockedByNewerLocalDenial) {
    setRuntimeDenialLock("marketing", !reconciled.marketing, nowMs);
  }

  return { ignored: false, consent: reconciled, openBanner: false };
}

/**
 * Pure UX decision helper: when a background lifecycle event (`focus`, `pageshow`, `visibilitychange`)
 * revalidates consent while the banner/settings dialog is already open and the persisted consent
 * has NOT changed, preserve the open dialog and the user's unsaved checkbox selections.
 */
export function shouldPreserveOpenBannerOnRevalidate(params: {
  isBannerOpen: boolean;
  previousConsentKey: string | null;
  latestConsent: CookieConsent | null;
  hasFailedSavePending: boolean;
}): boolean {
  if (params.hasFailedSavePending) {
    return true;
  }
  const latestKey = params.latestConsent
    ? serializeCookieConsent(params.latestConsent)
    : null;
  return params.isBannerOpen && latestKey === params.previousConsentKey;
}

/**
 * Schedules a safe expiration callback that respects JavaScript's 32-bit setTimeout cap
 * (~24.85 days) by chaining bounded chunks until `expiresAt` is reached.
 * Returns a cleanup function that cancels any pending timer.
 */
export function scheduleConsentExpiration(
  expiresAtIso: string,
  onExpired: () => void,
  nowProvider: () => number = () => Date.now()
): () => void {
  const expiresAtMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expiresAtMs)) {
    return () => {};
  }

  let timerId: ReturnType<typeof setTimeout> | null = null;
  let cancelled = false;

  const scheduleNext = () => {
    if (cancelled) return;
    const remainingMs = expiresAtMs - nowProvider();
    if (remainingMs <= 0) {
      onExpired();
      return;
    }
    const delay = Math.min(remainingMs, MAX_SAFE_TIMEOUT_MS);
    timerId = setTimeout(() => {
      timerId = null;
      if (cancelled) return;
      if (nowProvider() >= expiresAtMs) {
        onExpired();
      } else {
        scheduleNext();
      }
    }, delay);
  };

  scheduleNext();

  return () => {
    cancelled = true;
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };
}

/**
 * Synchronizes GA4 (Basic Consent Mode) and Meta Pixel runtime state with verified persisted consent.
 * Never performs silent `window.location.reload()` (protects unsaved forms across tabs).
 * Reports `requiresManualReloadForFullUnload` if an already-loaded third-party script was revoked in-place.
 */
export function syncConsentRuntime(
  nextConsent: CookieConsent | null,
  config: ConsentRuntimeConfig
): ConsentRuntimeSyncResult {
  const nowMs = config.nowMs ?? Date.now();
  const gaId = (config.gaMeasurementId ?? "").trim();
  const metaId = (config.metaPixelId ?? "").trim();

  const verified = getVerifiedActiveConsent(nextConsent, nowMs);
  const freshChecks = consentRequiresFreshActivationApproval(verified, {
    gaMeasurementId: gaId,
    metaPixelId: metaId,
  });

  const wasGaActiveOrLoading = gaId
    ? isGoogleAnalyticsLoaded(gaId) ||
      (typeof window !== "undefined" && window.__wmGaScriptState === "loading")
    : false;
  const wasGaFullyLoaded =
    typeof window !== "undefined" && window.__wmGaScriptState === "loaded";

  const wasMetaActiveOrLoading = metaId
    ? isMetaPixelLoaded(metaId) ||
      (typeof window !== "undefined" && window.__wmMetaScriptState === "loading")
    : false;
  const wasMetaFullyLoaded =
    typeof window !== "undefined" && window.__wmMetaScriptState === "loaded";

  let gaLoaded = false;
  let gaRevoked = false;
  let metaLoaded = false;
  let metaRevoked = false;

  if (gaId) {
    if (
      verified?.analytics &&
      verified.analyticsProviderActive &&
      !getRuntimeDenialLock().analytics
    ) {
      gaLoaded = ensureGoogleAnalyticsLoaded(gaId, verified, nowMs);
    } else if (wasGaActiveOrLoading) {
      revokeGoogleAnalytics(gaId, verified, nowMs);
      gaRevoked = true;
    } else {
      applyGoogleConsent(verified);
    }
  }

  if (metaId) {
    if (
      verified?.marketing &&
      verified.marketingProviderActive &&
      !getRuntimeDenialLock().marketing
    ) {
      metaLoaded = ensureMetaPixelLoaded(metaId, verified, nowMs);
    } else if (wasMetaActiveOrLoading) {
      revokeMetaPixel(nowMs);
      metaRevoked = true;
    }
  }

  // Safe Mode (SEC.2.1C.1): while UTM attribution is disabled, always selectively
  // clear legacy `wm_utm` from cookie and localStorage regardless of marketing consent.
  // When UTM attribution is enabled in the future, clear `wm_utm` whenever valid
  // marketing consent is absent, revoked, expired, or runtime-locked.
  if (
    !UTM_ATTRIBUTION_ENABLED ||
    !verified?.marketing ||
    getRuntimeDenialLock().marketing
  ) {
    clearUtmPersistence();
  }

  return {
    gaLoaded,
    gaRevoked,
    gaRequiresFreshConsent: freshChecks.analytics,
    metaLoaded,
    metaRevoked,
    metaRequiresFreshConsent: freshChecks.marketing,
    requiresManualReloadForFullUnload: Boolean(
      (gaRevoked && wasGaFullyLoaded) || (metaRevoked && wasMetaFullyLoaded)
    ),
  };
}

export function openCookieSettings(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT));
}

export function trackAnalyticsEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>,
  nowMs: number = Date.now()
): void {
  if (typeof window === "undefined") return;

  const consent = readCookieConsent(nowMs);
  if (!consent) return;

  const locks = getRuntimeDenialLock();

  if (
    consent.analytics &&
    consent.analyticsProviderActive &&
    !locks.analytics &&
    window.__wmGaScriptState !== "revoked" &&
    typeof window.gtag === "function" &&
    typeof window.__wmGaInitializedId === "string" &&
    !window[`ga-disable-${window.__wmGaInitializedId}`]
  ) {
    try {
      window.gtag("event", eventName, params ?? {});
    } catch {
      // non-blocking analytics
    }
  }

  if (
    consent.marketing &&
    consent.marketingProviderActive &&
    !locks.marketing &&
    window.__wmMetaScriptState !== "revoked" &&
    typeof window.fbq === "function" &&
    typeof window.__wmMetaInitializedId === "string"
  ) {
    try {
      if (eventName === "sign_up") {
        window.fbq("track", "CompleteRegistration", params ?? {});
      } else if (
        eventName === "offer_submitted" ||
        eventName === "rfq_submitted" ||
        eventName === "company_profile_saved"
      ) {
        window.fbq("track", "Lead", { event_name: eventName, ...(params ?? {}) });
      }
    } catch {
      // non-blocking marketing pixel
    }
  }
}
