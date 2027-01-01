import {
  clearUtmPersistence,
  CONSENT_SCHEMA_VERSION,
  hasMarketingConsentForUtm,
  parseCookieConsent,
  readCookieConsent,
  UTM_ATTRIBUTION_ENABLED,
  type CookieConsent,
} from "./analytics";

export { UTM_ATTRIBUTION_ENABLED };

export const UTM_COOKIE_NAME = "wm_utm";
export const UTM_STORAGE_KEY = "wm_utm";
export const UTM_ENVELOPE_VERSION = 2 as const;
export const GOOGLE_SIGNUP_UTM_HASH_PARAM = "utm_signup_hash";
export const UTM_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const UTM_TTL_MS = UTM_COOKIE_MAX_AGE_SECONDS * 1000;

const CLOCK_SKEW_TOLERANCE_MS = 5 * 60 * 1000; // 5 minutes

export const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
] as const;

export type UtmKey = (typeof UTM_KEYS)[number];

export type UtmParams = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
};

export type StoredUtmEnvelope = {
  version: typeof UTM_ENVELOPE_VERSION;
  consentVersion: typeof CONSENT_SCHEMA_VERSION;
  consentUpdatedAt: string;
  capturedAt: number;
  expiresAt: number;
  utm: UtmParams;
};

export const ALLOWED_REFERRAL_SOURCES = [
  "facebook",
  "instagram",
  "linkedin",
  "google",
  "recommendation",
  "industry_event",
  "other",
] as const;

export type ReferralSource = (typeof ALLOWED_REFERRAL_SOURCES)[number];

const ALLOWED_REFERRAL_SOURCE_SET = new Set<string>(ALLOWED_REFERRAL_SOURCES);

const MAX_UTM_VALUE_LENGTH = 120;

export function sanitizeUtmValue(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value
    .replace(/[\x00-\x1f\x7f<>]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_UTM_VALUE_LENGTH);

  return cleaned.length > 0 ? cleaned : undefined;
}

export function sanitizeReferralSource(value: unknown): ReferralSource | undefined {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  if (!ALLOWED_REFERRAL_SOURCE_SET.has(normalized)) {
    return undefined;
  }
  return normalized as ReferralSource;
}

export function hasAnyUtm(utm: UtmParams | null | undefined): utm is UtmParams {
  if (!utm) return false;
  return Boolean(
    utm.utm_source || utm.utm_medium || utm.utm_campaign || utm.utm_content
  );
}

function normalizeUtmObject(raw: Record<string, unknown>): UtmParams | null {
  const result: UtmParams = {};
  for (const key of UTM_KEYS) {
    const val = sanitizeUtmValue(raw[key]);
    if (val) result[key] = val;
  }
  return hasAnyUtm(result) ? result : null;
}

function utmEquals(a: UtmParams, b: UtmParams): boolean {
  return (
    (a.utm_source ?? "") === (b.utm_source ?? "") &&
    (a.utm_medium ?? "") === (b.utm_medium ?? "") &&
    (a.utm_campaign ?? "") === (b.utm_campaign ?? "") &&
    (a.utm_content ?? "") === (b.utm_content ?? "")
  );
}

function envelopesMatch(a: StoredUtmEnvelope, b: StoredUtmEnvelope): boolean {
  return (
    a.version === b.version &&
    a.consentVersion === b.consentVersion &&
    a.consentUpdatedAt === b.consentUpdatedAt &&
    a.capturedAt === b.capturedAt &&
    a.expiresAt === b.expiresAt &&
    utmEquals(a.utm, b.utm)
  );
}

export function extractUtmFromSearchParams(
  searchParams:
    | URLSearchParams
    | Record<string, string | string[] | undefined>
    | null
    | undefined
): UtmParams | null {
  if (!searchParams) return null;

  const result: UtmParams = {};

  for (const key of UTM_KEYS) {
    let raw: unknown;
    if (searchParams instanceof URLSearchParams) {
      raw = searchParams.get(key);
    } else {
      const value = searchParams[key];
      raw = Array.isArray(value) ? value[0] : value;
    }

    const sanitized = sanitizeUtmValue(raw);
    if (sanitized) {
      result[key] = sanitized;
    }
  }

  return hasAnyUtm(result) ? result : null;
}

export function serializeGoogleSignupUtm(searchParams: URLSearchParams): string {
  const snapshot = new URLSearchParams();
  for (const key of [...UTM_KEYS, "referral_source"]) {
    const value = searchParams.get(key);
    if (value !== null) snapshot.set(key, value);
  }
  return snapshot.toString();
}

export function serializeUtmJson(utm: UtmParams): string {
  const normalized: UtmParams = {};
  for (const key of UTM_KEYS) {
    const val = sanitizeUtmValue(utm[key]);
    if (val) normalized[key] = val;
  }
  return JSON.stringify(normalized);
}

export function serializeUtmEnvelope(envelope: StoredUtmEnvelope): string {
  const normalized: UtmParams = {};
  for (const key of UTM_KEYS) {
    const val = sanitizeUtmValue(envelope.utm[key]);
    if (val) normalized[key] = val;
  }
  return JSON.stringify({
    version: UTM_ENVELOPE_VERSION,
    consentVersion: CONSENT_SCHEMA_VERSION,
    consentUpdatedAt: envelope.consentUpdatedAt,
    capturedAt: envelope.capturedAt,
    expiresAt: envelope.expiresAt,
    utm: normalized,
  });
}

export function serializeUtmCookie(envelope: StoredUtmEnvelope): string {
  return encodeURIComponent(serializeUtmEnvelope(envelope));
}

function decodeJsonObject(
  raw: string | undefined | null
): Record<string, unknown> | null {
  if (typeof raw !== "string" || raw.trim().length === 0) return null;

  let candidate = raw.trim();
  for (let i = 0; i < 3; i++) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      try {
        const next = decodeURIComponent(candidate);
        if (next === candidate) break;
        candidate = next;
      } catch {
        break;
      }
    }
  }
  return null;
}

/**
 * Strictly validates a versioned v2 UTM envelope against the current active v3 consent.
 * Rejects:
 * - historical flat `{ utm_source, ... }` cookies without version/expiry,
 * - unversioned or wrong-version envelopes,
 * - envelopes captured before or under a different consent (`consentUpdatedAt` mismatch),
 * - expired envelopes or envelopes with TTL > 30 days or extending past `consent.expiresAt`.
 */
export function parseUtmEnvelopeForConsent(
  raw: string | undefined | null,
  consent: CookieConsent | null,
  nowMs: number = Date.now()
): StoredUtmEnvelope | null {
  if (!consent || !consent.marketing) return null;

  const parsed = decodeJsonObject(raw);
  if (!parsed) return null;

  if (
    parsed.version !== UTM_ENVELOPE_VERSION ||
    parsed.consentVersion !== CONSENT_SCHEMA_VERSION ||
    typeof parsed.consentUpdatedAt !== "string" ||
    typeof parsed.capturedAt !== "number" ||
    !Number.isFinite(parsed.capturedAt) ||
    typeof parsed.expiresAt !== "number" ||
    !Number.isFinite(parsed.expiresAt) ||
    !parsed.utm ||
    typeof parsed.utm !== "object" ||
    Array.isArray(parsed.utm)
  ) {
    return null;
  }

  // Must belong to the exact active consent instance (never revive pre-change/pre-consent UTM).
  if (parsed.consentUpdatedAt !== consent.updatedAt) {
    return null;
  }

  const consentUpdatedAtMs = Date.parse(consent.updatedAt);
  const consentExpiresAtMs = Date.parse(consent.expiresAt);
  if (!Number.isFinite(consentUpdatedAtMs) || !Number.isFinite(consentExpiresAtMs)) {
    return null;
  }

  if (parsed.capturedAt < consentUpdatedAtMs) {
    return null;
  }

  if (parsed.capturedAt > nowMs + CLOCK_SKEW_TOLERANCE_MS) {
    return null;
  }

  if (parsed.expiresAt <= parsed.capturedAt) {
    return null;
  }

  if (parsed.expiresAt - parsed.capturedAt > UTM_TTL_MS) {
    return null;
  }

  if (parsed.expiresAt > consentExpiresAtMs) {
    return null;
  }

  if (nowMs >= parsed.expiresAt) {
    return null;
  }

  const utm = normalizeUtmObject(parsed.utm as Record<string, unknown>);
  if (!utm) return null;

  return {
    version: UTM_ENVELOPE_VERSION,
    consentVersion: CONSENT_SCHEMA_VERSION,
    consentUpdatedAt: parsed.consentUpdatedAt,
    capturedAt: parsed.capturedAt,
    expiresAt: parsed.expiresAt,
    utm,
  };
}

/**
 * Parses `wm_utm` strictly as a valid v2 envelope bound to the provided v3 consent.
 * Rejects legacy flat UTM formats and unlinked/expired envelopes.
 */
export function parseUtmCookie(
  raw: string | undefined | null,
  consent: CookieConsent | null,
  nowMs: number = Date.now()
): UtmParams | null {
  const envelope = parseUtmEnvelopeForConsent(raw, consent, nowMs);
  return envelope ? envelope.utm : null;
}

function readRawUtmCookie(): { available: boolean; raw: string | null } {
  if (typeof document === "undefined") {
    return { available: false, raw: null };
  }
  try {
    const cookieString = document.cookie ?? "";
    if (!cookieString) return { available: true, raw: null };
    const match = cookieString
      .split(";")
      .map((entry) => entry.trim())
      .find((entry) => entry.startsWith(`${UTM_COOKIE_NAME}=`));
    if (!match) return { available: true, raw: null };
    return {
      available: true,
      raw: match.slice(UTM_COOKIE_NAME.length + 1),
    };
  } catch {
    return { available: false, raw: null };
  }
}

function readRawUtmStorage(): { available: boolean; raw: string | null } {
  if (typeof window === "undefined") {
    return { available: false, raw: null };
  }
  try {
    const raw = window.localStorage.getItem(UTM_STORAGE_KEY);
    return { available: true, raw };
  } catch {
    return { available: false, raw: null };
  }
}

function writeUtmCookieToDocument(
  envelope: StoredUtmEnvelope,
  nowMs: number
): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const maxAgeSeconds = Math.floor((envelope.expiresAt - nowMs) / 1000);
  if (maxAgeSeconds <= 0) return;

  try {
    const serialized = serializeUtmCookie(envelope);
    const isHttps = window.location?.protocol === "https:";
    const clampedMaxAge = Math.max(
      1,
      Math.min(UTM_COOKIE_MAX_AGE_SECONDS, maxAgeSeconds)
    );
    document.cookie = `${UTM_COOKIE_NAME}=${serialized}; path=/; max-age=${clampedMaxAge}; SameSite=Lax${
      isHttps ? "; Secure" : ""
    }`;
  } catch {
    // ignore cookie error
  }
}

function writeUtmStorageEnvelope(envelope: StoredUtmEnvelope): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(UTM_STORAGE_KEY, serializeUtmEnvelope(envelope));
  } catch {
    // ignore storage error
  }
}

function appendUtmToUrlWhenEnabled(
  urlOrPath: string,
  utm: UtmParams | null
): string {
  if (!hasAnyUtm(utm)) return urlOrPath;

  const isAbsolute = /^https?:\/\//i.test(urlOrPath);
  try {
    const base = isAbsolute ? undefined : "https://placeholder.local";
    const parsed = new URL(urlOrPath, base);

    for (const key of UTM_KEYS) {
      const val = sanitizeUtmValue(utm[key]);
      if (val && !parsed.searchParams.has(key)) {
        parsed.searchParams.set(key, val);
      }
    }

    return isAbsolute
      ? parsed.toString()
      : `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return urlOrPath;
  }
}

export function appendUtmToUrl(urlOrPath: string, utm: UtmParams | null): string {
  if (!UTM_ATTRIBUTION_ENABLED) {
    return urlOrPath;
  }
  return appendUtmToUrlWhenEnabled(urlOrPath, utm);
}

export function clearUtmFromBrowser(): void {
  clearUtmPersistence();
}

/**
 * Selectively clears legacy `wm_utm` cookie and localStorage entries when Safe Mode is active,
 * regardless of marketing consent, without touching auth cookies, `wm_locale`, `wm_cookie_consent`,
 * `rfq_draft_*`, or browser URL query parameters.
 */
export function cleanupLegacyUtmInSafeMode(): void {
  if (!UTM_ATTRIBUTION_ENABLED) {
    clearUtmPersistence();
  }
}

function readPersistedUtmEnvelope(
  consent: CookieConsent,
  nowMs: number
): StoredUtmEnvelope | null {
  const cookieState = readRawUtmCookie();
  if (
    !cookieState.available ||
    typeof cookieState.raw !== "string" ||
    cookieState.raw.length === 0
  ) {
    return null;
  }

  const cookieEnvelope = parseUtmEnvelopeForConsent(
    cookieState.raw,
    consent,
    nowMs
  );
  if (!cookieEnvelope) {
    return null;
  }

  const storageState = readRawUtmStorage();
  if (!storageState.available) {
    // localStorage technically unavailable -> accept verified v2 cookie envelope.
    return cookieEnvelope;
  }

  if (typeof storageState.raw !== "string" || storageState.raw.length === 0) {
    // localStorage is available, but `wm_utm` was removed -> fail-closed, never respawn.
    return null;
  }

  const storageEnvelope = parseUtmEnvelopeForConsent(
    storageState.raw,
    consent,
    nowMs
  );
  if (!storageEnvelope || !envelopesMatch(cookieEnvelope, storageEnvelope)) {
    return null;
  }

  return cookieEnvelope;
}

function readUtmFromBrowserWhenEnabled(
  nowMs: number = Date.now()
): UtmParams | null {
  if (typeof window === "undefined") return null;

  if (!hasMarketingConsentForUtm(nowMs)) {
    return null;
  }

  const consent = readCookieConsent(nowMs);
  if (!consent || !consent.marketing) {
    return null;
  }

  const envelope = readPersistedUtmEnvelope(consent, nowMs);
  return envelope ? envelope.utm : null;
}

/**
 * Pure read-only lookup of existing persisted UTM attribution in the browser.
 *
 * In Safe Mode (`UTM_ATTRIBUTION_ENABLED = false`), selectively clears legacy `wm_utm`
 * storage and always returns `null` regardless of marketing consent.
 */
export function readUtmFromBrowser(nowMs: number = Date.now()): UtmParams | null {
  if (!UTM_ATTRIBUTION_ENABLED) {
    clearUtmPersistence();
    return null;
  }
  return readUtmFromBrowserWhenEnabled(nowMs);
}

function persistUtmInBrowserWhenEnabled(
  utm: UtmParams | null,
  nowMs: number = Date.now()
): boolean {
  if (typeof window === "undefined" || !hasAnyUtm(utm)) return false;

  if (!hasMarketingConsentForUtm(nowMs)) {
    return false;
  }

  const consent = readCookieConsent(nowMs);
  if (!consent || !consent.marketing) {
    return false;
  }

  // Preserve existing valid first-touch attribution for this consent without renewing TTL.
  if (readPersistedUtmEnvelope(consent, nowMs)) {
    return true;
  }

  const consentExpiresAtMs = Date.parse(consent.expiresAt);
  if (!Number.isFinite(consentExpiresAtMs) || consentExpiresAtMs <= nowMs) {
    return false;
  }

  const expiresAt = Math.min(nowMs + UTM_TTL_MS, consentExpiresAtMs);
  if (expiresAt <= nowMs) {
    return false;
  }

  const normalized = normalizeUtmObject(utm as Record<string, unknown>);
  if (!normalized) return false;

  const envelope: StoredUtmEnvelope = {
    version: UTM_ENVELOPE_VERSION,
    consentVersion: CONSENT_SCHEMA_VERSION,
    consentUpdatedAt: consent.updatedAt,
    capturedAt: nowMs,
    expiresAt,
    utm: normalized,
  };

  writeUtmCookieToDocument(envelope, nowMs);
  writeUtmStorageEnvelope(envelope);

  const verified = readPersistedUtmEnvelope(consent, nowMs);
  return Boolean(verified && envelopesMatch(verified, envelope));
}

/**
 * Persists first-touch UTM strictly as a versioned v2 envelope bound to the current v3 consent.
 * In Safe Mode (`UTM_ATTRIBUTION_ENABLED = false`), clears legacy `wm_utm` and returns `false`.
 */
export function persistUtmInBrowser(
  utm: UtmParams | null,
  nowMs: number = Date.now()
): boolean {
  if (!UTM_ATTRIBUTION_ENABLED) {
    clearUtmPersistence();
    return false;
  }
  return persistUtmInBrowserWhenEnabled(utm, nowMs);
}

function captureUtmFromCurrentUrlWhenEnabled(
  nowMs: number = Date.now()
): UtmParams | null {
  if (typeof window === "undefined") return null;

  if (!hasMarketingConsentForUtm(nowMs)) {
    return null;
  }

  const consent = readCookieConsent(nowMs);
  if (!consent || !consent.marketing) {
    return null;
  }

  const existing = readPersistedUtmEnvelope(consent, nowMs);
  if (existing) {
    return existing.utm;
  }

  let fromUrl: UtmParams | null = null;
  try {
    fromUrl = extractUtmFromSearchParams(
      new URLSearchParams(window.location?.search ?? "")
    );
  } catch {
    return null;
  }

  if (!fromUrl) {
    return null;
  }

  const persisted = persistUtmInBrowserWhenEnabled(fromUrl, nowMs);
  if (!persisted) {
    return null;
  }

  return readUtmFromBrowserWhenEnabled(nowMs);
}

/**
 * Explicitly captures `?utm_*` parameters from the current page URL ONLY when
 * `UTM_ATTRIBUTION_ENABLED` is true and valid v3 marketing consent exists.
 * In Safe Mode (`UTM_ATTRIBUTION_ENABLED = false`), selectively cleans legacy `wm_utm`
 * and always returns `null` without mutating URL query parameters.
 */
export function captureUtmFromCurrentUrl(
  nowMs: number = Date.now()
): UtmParams | null {
  if (!UTM_ATTRIBUTION_ENABLED) {
    clearUtmPersistence();
    return null;
  }
  return captureUtmFromCurrentUrlWhenEnabled(nowMs);
}

function applyVerifiedUtmToFormDataWhenEnabled(
  formData: FormData,
  nowMs: number = Date.now()
): UtmParams | null {
  for (const key of UTM_KEYS) {
    formData.delete(key);
  }

  const verifiedUtm = readUtmFromBrowserWhenEnabled(nowMs);
  if (!verifiedUtm) {
    return null;
  }

  for (const key of UTM_KEYS) {
    const val = verifiedUtm[key];
    if (val) {
      formData.set(key, val);
    }
  }

  return verifiedUtm;
}

/**
 * UTM-04 submit-time guard for client registration form:
 * Strips any stale `utm_*` hidden inputs from `formData`. In Safe Mode, also clears legacy
 * `wm_utm` and returns `null`. Never touches `fullName`, `email`, `password`, `referralSource`,
 * `termsAccepted`, or `nextPath`.
 */
export function applyVerifiedUtmToFormData(
  formData: FormData,
  nowMs: number = Date.now()
): UtmParams | null {
  if (!UTM_ATTRIBUTION_ENABLED) {
    for (const key of UTM_KEYS) {
      formData.delete(key);
    }
    clearUtmPersistence();
    return null;
  }
  return applyVerifiedUtmToFormDataWhenEnabled(formData, nowMs);
}

function resolveVerifiedServerRegistrationUtmWhenEnabled(params: {
  consentCookieRaw: string | undefined | null;
  utmCookieRaw: string | undefined | null;
  formUtm: UtmParams | Record<string, unknown> | null | undefined;
  nowMs?: number;
}): UtmParams {
  const nowMs = params.nowMs ?? Date.now();
  const consent = parseCookieConsent(params.consentCookieRaw, nowMs);
  if (!consent || !consent.marketing) {
    return {};
  }

  const submittedUtm =
    params.formUtm && typeof params.formUtm === "object" && !Array.isArray(params.formUtm)
      ? normalizeUtmObject(params.formUtm as Record<string, unknown>)
      : null;

  // UTM-01: Absence of UTM in the submitted request MUST mean no attribution is stored.
  if (!submittedUtm) {
    return {};
  }

  const cookieEnvelope = parseUtmEnvelopeForConsent(
    params.utmCookieRaw,
    consent,
    nowMs
  );
  if (!cookieEnvelope) {
    return {};
  }

  if (!utmEquals(submittedUtm, cookieEnvelope.utm)) {
    return {};
  }

  return cookieEnvelope.utm;
}

/**
 * UTM-01 server-side registration attribution verifier (shared by Server Action & tests):
 * In Safe Mode (`UTM_ATTRIBUTION_ENABLED = false`), unconditionally returns `{}` regardless
 * of submitted form fields, UTM cookies, or marketing consent cookies.
 */
export function resolveVerifiedServerRegistrationUtm(params: {
  consentCookieRaw: string | undefined | null;
  utmCookieRaw: string | undefined | null;
  formUtm: UtmParams | Record<string, unknown> | null | undefined;
  nowMs?: number;
}): UtmParams {
  if (!UTM_ATTRIBUTION_ENABLED) {
    return {};
  }
  return resolveVerifiedServerRegistrationUtmWhenEnabled(params);
}

/**
 * Preserved SEC.2.1B.2 / 2a implementation exported strictly for regression testing of the
 * future-activation UTM contract, separated from production Safe Mode (`UTM_ATTRIBUTION_ENABLED = false`).
 */
export const __FUTURE_UTM_CONTRACT_FOR_TESTS_ONLY = Object.freeze({
  appendUtmToUrl: appendUtmToUrlWhenEnabled,
  readUtmFromBrowser: readUtmFromBrowserWhenEnabled,
  persistUtmInBrowser: persistUtmInBrowserWhenEnabled,
  captureUtmFromCurrentUrl: captureUtmFromCurrentUrlWhenEnabled,
  applyVerifiedUtmToFormData: applyVerifiedUtmToFormDataWhenEnabled,
  resolveVerifiedServerRegistrationUtm:
    resolveVerifiedServerRegistrationUtmWhenEnabled,
});

/**
 * UTM-03 Google OAuth callback attribution parameters (shared by callback route & tests):
 * Automatic UTM attribution is deferred for Google OAuth in this release (`p_utm_* = null`),
 * while preserving the voluntary `referral_source` survey field.
 */
export function resolveGoogleCallbackAttributionParams(
  searchParams: URLSearchParams
): {
  p_utm_source: null;
  p_utm_medium: null;
  p_utm_campaign: null;
  p_utm_content: null;
  p_referral_source: ReferralSource | null;
} {
  const referralSource = sanitizeReferralSource(
    searchParams.get("referral_source")
  );
  return {
    p_utm_source: null,
    p_utm_medium: null,
    p_utm_campaign: null,
    p_utm_content: null,
    p_referral_source: referralSource ?? null,
  };
}
