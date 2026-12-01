export const UTM_COOKIE_NAME = "wm_utm";
export const UTM_STORAGE_KEY = "wm_utm";
export const GOOGLE_SIGNUP_UTM_HASH_PARAM = "utm_signup_hash";
export const UTM_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
const UTM_TTL_MS = UTM_COOKIE_MAX_AGE_SECONDS * 1000;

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
    .replace(/[\r\n\t<>]/g, " ")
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

export function serializeUtmCookie(utm: UtmParams): string {
  return encodeURIComponent(serializeUtmJson(utm));
}

export function parseUtmCookie(raw: string | undefined | null): UtmParams | null {
  if (!raw) return null;

  let candidate = raw;
  for (let i = 0; i < 3; i++) {
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return normalizeUtmObject(parsed);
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

type StoredUtmEnvelope = {
  utm: UtmParams;
  expiresAt: number;
};

function serializeUtmStorage(utm: UtmParams, expiresAt: number): string {
  const normalized: UtmParams = {};
  for (const key of UTM_KEYS) {
    const val = sanitizeUtmValue(utm[key]);
    if (val) normalized[key] = val;
  }
  return JSON.stringify({ utm: normalized, expiresAt });
}

function parseUtmStorage(
  raw: string | null | undefined,
  nowMs: number,
  hasActiveCookie: boolean
): { utm: UtmParams; expiresAt: number } | null {
  if (!raw) return null;

  try {
    const decoded = raw.startsWith("%7B") ? decodeURIComponent(raw) : raw;
    const parsed = JSON.parse(decoded) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    if (
      parsed.utm &&
      typeof parsed.utm === "object" &&
      !Array.isArray(parsed.utm) &&
      typeof parsed.expiresAt === "number" &&
      Number.isFinite(parsed.expiresAt)
    ) {
      if (nowMs >= parsed.expiresAt) {
        return null;
      }
      const utm = normalizeUtmObject(parsed.utm as Record<string, unknown>);
      return utm ? { utm, expiresAt: parsed.expiresAt } : null;
    }

    // Legacy untimestamped localStorage entry: keep only if the 30-day cookie is still alive.
    if (!hasActiveCookie) {
      return null;
    }
    const legacyUtm = normalizeUtmObject(parsed);
    return legacyUtm ? { utm: legacyUtm, expiresAt: nowMs + UTM_TTL_MS } : null;
  } catch {
    return null;
  }
}

function readUtmCookieFromDocument(): UtmParams | null {
  if (typeof document === "undefined") return null;
  try {
    const cookieMatch = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${UTM_COOKIE_NAME}=`));
    if (!cookieMatch) return null;
    return parseUtmCookie(cookieMatch.slice(UTM_COOKIE_NAME.length + 1));
  } catch {
    return null;
  }
}

function writeUtmCookieToDocument(utm: UtmParams, maxAgeSeconds: number): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  try {
    const serialized = serializeUtmCookie(utm);
    const isHttps = window.location.protocol === "https:";
    const clampedMaxAge = Math.max(1, Math.min(UTM_COOKIE_MAX_AGE_SECONDS, Math.floor(maxAgeSeconds)));
    document.cookie = `${UTM_COOKIE_NAME}=${serialized}; path=/; max-age=${clampedMaxAge}; SameSite=Lax${
      isHttps ? "; Secure" : ""
    }`;
  } catch {
    // ignore cookie error
  }
}

function readUtmStorageEnvelope(nowMs: number, hasActiveCookie: boolean): StoredUtmEnvelope | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(UTM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = parseUtmStorage(raw, nowMs, hasActiveCookie);
    if (!parsed) {
      window.localStorage.removeItem(UTM_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeUtmStorageEnvelope(utm: UtmParams, expiresAt: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(UTM_STORAGE_KEY, serializeUtmStorage(utm, expiresAt));
  } catch {
    // ignore storage error
  }
}

export function appendUtmToUrl(urlOrPath: string, utm: UtmParams | null): string {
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

export function readUtmFromBrowser(): UtmParams | null {
  if (typeof window === "undefined") return null;

  const nowMs = Date.now();
  const fromCookie = readUtmCookieFromDocument();
  const storageEnvelope = readUtmStorageEnvelope(nowMs, Boolean(fromCookie));

  // True first-touch: keep the first valid attribution for the 30-day TTL.
  // 1. Active first-party cookie (set by middleware or client)
  if (fromCookie) {
    if (!storageEnvelope) {
      writeUtmStorageEnvelope(fromCookie, nowMs + UTM_TTL_MS);
    }
    return fromCookie;
  }

  // 2. Non-expired localStorage fallback (re-sync cookie with remaining TTL)
  if (storageEnvelope) {
    const remainingSeconds = Math.max(
      1,
      Math.floor((storageEnvelope.expiresAt - nowMs) / 1000)
    );
    writeUtmCookieToDocument(storageEnvelope.utm, remainingSeconds);
    return storageEnvelope.utm;
  }

  // 3. No active attribution exists (first visit or prior 30-day window expired): capture from URL
  const fromUrl = extractUtmFromSearchParams(
    new URLSearchParams(window.location.search)
  );
  if (fromUrl) {
    persistUtmInBrowser(fromUrl);
    return fromUrl;
  }

  return null;
}

export function persistUtmInBrowser(utm: UtmParams | null): void {
  if (typeof window === "undefined" || !hasAnyUtm(utm)) return;

  const nowMs = Date.now();
  const existingCookie = readUtmCookieFromDocument();
  const existingStorage = readUtmStorageEnvelope(nowMs, Boolean(existingCookie));

  // True first-touch: never overwrite an active non-expired attribution.
  if (existingCookie) {
    if (!existingStorage) {
      writeUtmStorageEnvelope(existingCookie, nowMs + UTM_TTL_MS);
    }
    return;
  }

  if (existingStorage) {
    const remainingSeconds = Math.max(
      1,
      Math.floor((existingStorage.expiresAt - nowMs) / 1000)
    );
    writeUtmCookieToDocument(existingStorage.utm, remainingSeconds);
    return;
  }

  const expiresAt = nowMs + UTM_TTL_MS;
  writeUtmCookieToDocument(utm, UTM_COOKIE_MAX_AGE_SECONDS);
  writeUtmStorageEnvelope(utm, expiresAt);
}
