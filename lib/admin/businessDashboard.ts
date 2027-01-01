import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export const BUSINESS_DASHBOARD_TIME_ZONE = "Europe/Warsaw" as const;
export const DEFAULT_DASHBOARD_RANGE_DAYS = 30 as const;
export const ALLOWED_DASHBOARD_RANGES = [7, 30, 90] as const;

export type DashboardRangeDays = (typeof ALLOWED_DASHBOARD_RANGES)[number];

export type CompanyActivitySort =
  | "last_login_desc"
  | "last_login_asc"
  | "name_asc";

const ALLOWED_REFERRAL_MAP = new Map<string, string>([
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["linkedin", "LinkedIn"],
  ["google", "Google"],
  ["recommendation", "Polecenie"],
  ["industry_event", "Wydarzenie branżowe"],
  ["other", "Inne"],
]);

export const ALLOWED_REFERRAL_LABELS: Readonly<Record<string, string>> = Object.freeze({
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  google: "Google",
  recommendation: "Polecenie",
  industry_event: "Wydarzenie branżowe",
  other: "Inne",
});

const UNKNOWN_REFERRAL_CODE = "unknown" as const;
const UNKNOWN_REFERRAL_LABEL = "Nieznane źródło" as const;

const SAFE_SOURCE_ERRORS = {
  init: "Nie udało się zainicjować połączenia administracyjnego.",
  profiles: "Nie udało się odczytać danych kont.",
  companies: "Nie udało się odczytać danych firm.",
  offers: "Nie udało się odczytać danych ofert.",
  capacityRequests: "Nie udało się odczytać danych zapytań produkcyjnych.",
  interests: "Nie udało się odczytać danych zainteresowań.",
  inquiries: "Nie udało się odczytać danych RFQ.",
  authUsers: "Nie udało się odczytać danych logowań kont.",
} as const;

const PAGE_SIZE = 1000;
const MAX_PAGES = 200;
const MS_PER_DAY = 86_400_000;

export type AdminAccessClient = {
  auth: {
    getUser: () => Promise<{
      data: { user: { id: string } | null };
      error: unknown;
    }>;
  };
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => PromiseLike<{
          data: { role?: string | null } | null;
          error?: { message: string } | null;
        }>;
      };
    };
  };
};

export type AdminAccessResult =
  | { allowed: true }
  | { allowed: false; reason: "unauthenticated" | "forbidden" | "error" };

export async function authorizeBusinessDashboardAccess(
  authClient: AdminAccessClient
): Promise<AdminAccessResult> {
  try {
    const {
      data: { user },
      error: authError,
    } = await authClient.auth.getUser();

    if (authError || !user) {
      return { allowed: false, reason: "unauthenticated" };
    }

    const { data: profile, error: profileError } = await authClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return { allowed: false, reason: "error" };
    }

    if (profile?.role !== "admin") {
      return { allowed: false, reason: "forbidden" };
    }

    return { allowed: true };
  } catch {
    return { allowed: false, reason: "error" };
  }
}

export function parseDashboardRange(
  raw: string | string[] | undefined
): DashboardRangeDays {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "7") return 7;
  if (val === "90") return 90;
  return DEFAULT_DASHBOARD_RANGE_DAYS;
}

export function parseActivitySort(
  raw: string | string[] | undefined
): CompanyActivitySort {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "last_login_asc") return "last_login_asc";
  if (val === "name_asc") return "name_asc";
  return "last_login_desc";
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }
  const asUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    map.hour,
    map.minute,
    map.second
  );
  return asUtc - date.getTime();
}

/**
 * Returns the exact UTC instant corresponding to 00:00:00 in `Europe/Warsaw`
 * for the calendar day `daysAgo` days before `now`'s Warsaw local date.
 * Properly handles CET (+01:00) and CEST (+02:00) transitions.
 */
export function getWarsawDayStartUtc(now: Date, daysAgo: number): Date {
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_DASHBOARD_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const map: Record<string, number> = {};
  for (const part of dateParts) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }

  const targetUtcMidnight = Date.UTC(
    map.year,
    map.month - 1,
    map.day - daysAgo,
    0,
    0,
    0,
    0
  );
  const firstGuess = new Date(targetUtcMidnight);
  const offset1 = getTimeZoneOffsetMs(firstGuess, BUSINESS_DASHBOARD_TIME_ZONE);
  const candidate = new Date(targetUtcMidnight - offset1);
  const offset2 = getTimeZoneOffsetMs(candidate, BUSINESS_DASHBOARD_TIME_ZONE);
  return new Date(targetUtcMidnight - offset2);
}

const regionDisplayNames = (() => {
  try {
    return new Intl.DisplayNames(["pl"], { type: "region" });
  } catch {
    return null;
  }
})();

export function formatCountryLabel(countryCode: string | null | undefined): {
  code: string;
  label: string;
} {
  const normalized = (countryCode ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalized)) {
    return { code: "—", label: "Nieokreślony" };
  }
  const translated = regionDisplayNames?.of(normalized);
  return {
    code: normalized,
    label: translated && translated !== normalized ? translated : normalized,
  };
}

export type MetricBreakdownItem = {
  code: string;
  label: string;
  count: number;
};

export type LoginState =
  | "logged_in"
  | "never_logged_in"
  | "missing_auth_record";

export type CompanyActivityRow = {
  companyId: string;
  companyName: string;
  countryCode: string;
  countryLabel: string;
  isVerified: boolean;
  loginState: LoginState;
  lastSignInAt: string | null;
  daysSinceLastLogin: number | null;
  inactiveOver30d: boolean;
};

export type BusinessDashboardErrors = {
  profiles: string | null;
  companies: string | null;
  offers: string | null;
  capacityRequests: string | null;
  interests: string | null;
  inquiries: string | null;
  authUsers: string | null;
};

export type BusinessDashboardReport = {
  generatedAt: string;
  timeZone: typeof BUSINESS_DASHBOARD_TIME_ZONE;
  rangeDays: DashboardRangeDays;
  periodStartIso: string;
  periodEndIso: string;
  sort: CompanyActivitySort;
  acquisition: {
    totalAccounts: number | null;
    accountsWithCompany: number | null;
    accountsWithoutCompany: number | null;
    accountsWithCompanySharePct: number | null;
    totalCompanies: number | null;
    verifiedCompanies: number | null;
    multipleCompaniesPerAccountCount: number | null;
  };
  marketplace: {
    activeOffers: number | null;
    activeCapacityRequests: number | null;
    sentRfqs: number | null;
    submittedInterests: number | null;
    activeInterests: number | null;
  };
  growth: {
    newAccounts: number | null;
    newCompanies: number | null;
    newOffers: number | null;
    newCapacityRequests: number | null;
    newRfqs: number | null;
  };
  geography: {
    byCountry: MetricBreakdownItem[] | null;
  };
  referrals: {
    bySource: MetricBreakdownItem[] | null;
    accountsWithReferral: number | null;
    accountsWithoutReferral: number | null;
  };
  activity: {
    activeAccounts7d: number | null;
    activeAccounts30d: number | null;
    activeAccounts90d: number | null;
    accountsLoggedInOver30dAgo: number | null;
    accountsNeverLoggedIn: number | null;
    accountsMissingAuthRecord: number | null;
    companiesLoggedInOver30dAgo: number | null;
    companiesNeverLoggedIn: number | null;
    companiesMissingAuthRecord: number | null;
    accountsWithoutCompanyProfile: number | null;
    companyRows: CompanyActivityRow[] | null;
  };
  errors: BusinessDashboardErrors;
};

type QueryPageResult = {
  data: unknown[] | null;
  count?: number | null;
  error: { message: string } | null;
};

export type DashboardDataClient = {
  from: (table: string) => {
    select: (
      columns: string,
      options?: { count?: "exact" }
    ) => {
      order: (
        column: string,
        options: { ascending: boolean }
      ) => {
        range: (from: number, to: number) => PromiseLike<QueryPageResult>;
      };
    };
  };
  auth: {
    admin: {
      listUsers: (params: { page: number; perPage: number }) => Promise<{
        data: {
          users?: Array<{ id?: string; last_sign_in_at?: string | null }>;
          nextPage?: number | null;
          lastPage?: number;
          total?: number;
        } | null;
        error?: { message: string } | null;
      }>;
    };
  };
};

type ProfileRow = {
  id: string;
  referral_source?: string | null;
  created_at: string;
};

type CompanyRow = {
  id: string;
  user_id: string | null;
  name: string | null;
  country_code: string | null;
  is_verified: boolean | null;
  created_at: string;
};

type OfferRow = {
  id: string;
  status: string | null;
  created_at: string;
};

type CapacityRequestRow = {
  id: string;
  status: string | null;
  expires_at: string | null;
  created_at: string;
};

type InterestRow = {
  id: string;
  status: string | null;
};

type InquiryRow = {
  id: string;
  created_at: string;
};

/**
 * Paginates a PostgREST table deterministically by `id ASC` using `{ count: "exact" }`.
 * Advances `offset` by actual returned batch length so API max-row caps (e.g. 500 rows)
 * never cause silent truncation. Rejects `data: null`, thrown errors, and count mismatches.
 * Note: multi-page reads over live concurrent writes do not guarantee a single snapshot.
 */
async function fetchAllTableRows<T extends { id?: string }>(
  client: DashboardDataClient,
  table: string,
  columns: string,
  safeErrorMessage: string
): Promise<{ rows: T[]; error: string | null }> {
  const rows: T[] = [];
  const seenIds = new Set<string>();
  let offset = 0;
  let expectedCount: number | null = null;

  try {
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const res = await client
        .from(table)
        .select(columns, { count: "exact" })
        .order("id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);

      if (!res || res.error || !Array.isArray(res.data)) {
        return { rows: [], error: safeErrorMessage };
      }

      if (typeof res.count === "number" && Number.isFinite(res.count) && res.count >= 0) {
        if (expectedCount === null) {
          expectedCount = res.count;
        }
      }

      const batch = res.data as T[];
      if (batch.length === 0) {
        if (expectedCount !== null && offset < expectedCount) {
          return { rows: [], error: `${safeErrorMessage} (niekompletna odpowiedź)` };
        }
        return { rows, error: null };
      }

      let addedNew = 0;
      for (const row of batch) {
        if (row && typeof row.id === "string" && row.id.length > 0) {
          if (!seenIds.has(row.id)) {
            seenIds.add(row.id);
            rows.push(row);
            addedNew += 1;
          }
        } else {
          rows.push(row);
          addedNew += 1;
        }
      }

      offset += batch.length;

      if (addedNew === 0 && (expectedCount === null || rows.length < expectedCount)) {
        return { rows: [], error: `${safeErrorMessage} (niespójna paginacja)` };
      }

      if (expectedCount !== null && offset >= expectedCount) {
        if (seenIds.size > 0 && rows.length < expectedCount) {
          return { rows: [], error: `${safeErrorMessage} (niespójna liczba rekordów)` };
        }
        return { rows, error: null };
      }
    }

    return { rows: [], error: `${safeErrorMessage} (przekroczono limit stron)` };
  } catch {
    return { rows: [], error: safeErrorMessage };
  }
}

/**
 * Paginates `auth.admin.listUsers` using SDK metadata (`total`) without assuming
 * a short page means end-of-data (handles API per-page caps such as 500 rows).
 * Note: `@supabase/auth-js` v2.105.4 truncates parsed Link `nextPage` to 1 digit
 * for pages >= 10, so `total` + empty-page/no-progress detection are authoritative.
 */
async function fetchAllAuthLastLogins(
  client: DashboardDataClient,
  safeErrorMessage: string
): Promise<{ map: Map<string, string | null>; error: string | null }> {
  const map = new Map<string, string | null>();
  let expectedTotal: number | null = null;

  try {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const res = await client.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
      if (!res || res.error || !res.data || !Array.isArray(res.data.users)) {
        return { map: new Map(), error: safeErrorMessage };
      }

      const users = res.data.users;
      if (
        typeof res.data.total === "number" &&
        Number.isFinite(res.data.total) &&
        res.data.total > 0
      ) {
        if (expectedTotal === null) {
          expectedTotal = res.data.total;
        }
      }

      if (users.length === 0) {
        if (expectedTotal !== null && map.size < expectedTotal) {
          return { map: new Map(), error: `${safeErrorMessage} (niekompletna odpowiedź)` };
        }
        return { map, error: null };
      }

      let addedNew = 0;
      for (const u of users) {
        if (u && typeof u.id === "string" && u.id.length > 0 && !map.has(u.id)) {
          map.set(u.id, u.last_sign_in_at ?? null);
          addedNew += 1;
        }
      }

      if (addedNew === 0) {
        return { map: new Map(), error: `${safeErrorMessage} (niespójna paginacja)` };
      }

      if (expectedTotal !== null && map.size >= expectedTotal) {
        return { map, error: null };
      }
    }

    return { map: new Map(), error: `${safeErrorMessage} (przekroczono limit stron)` };
  } catch {
    return { map: new Map(), error: safeErrorMessage };
  }
}

function isInPeriod(iso: string | null | undefined, startMs: number, endMs: number): boolean {
  if (!iso) return false;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return false;
  return ms >= startMs && ms <= endMs;
}

function sortCompanyRows(
  rows: CompanyActivityRow[],
  sort: CompanyActivitySort
): CompanyActivityRow[] {
  const copy = [...rows];
  copy.sort((a, b) => {
    if (sort === "name_asc") {
      return a.companyName.localeCompare(b.companyName, "pl");
    }
    const aMs = a.lastSignInAt ? Date.parse(a.lastSignInAt) : NaN;
    const bMs = b.lastSignInAt ? Date.parse(b.lastSignInAt) : NaN;
    const aValid = Number.isFinite(aMs);
    const bValid = Number.isFinite(bMs);

    if (sort === "last_login_asc") {
      if (!aValid && !bValid) return a.companyName.localeCompare(b.companyName, "pl");
      if (!aValid) return -1;
      if (!bValid) return 1;
      if (aMs !== bMs) return aMs - bMs;
      return a.companyName.localeCompare(b.companyName, "pl");
    }

    // Default: last_login_desc (most recent first, null/never last)
    if (!aValid && !bValid) return a.companyName.localeCompare(b.companyName, "pl");
    if (!aValid) return 1;
    if (!bValid) return -1;
    if (aMs !== bMs) return bMs - aMs;
    return a.companyName.localeCompare(b.companyName, "pl");
  });
  return copy;
}

/**
 * Fetches aggregate business KPIs and company-account login activity for the admin dashboard.
 * Caller MUST verify admin authentication and role (`authorizeBusinessDashboardAccess`)
 * before invoking this helper. Omits user e-mail addresses, personal names, and user IDs,
 * though company names (e.g. sole proprietorships) and login timestamps may still constitute
 * personal data under GDPR — access remains restricted strictly to administrators.
 */
export async function fetchBusinessDashboardReport(
  options: {
    rangeDays?: DashboardRangeDays;
    sort?: CompanyActivitySort;
    now?: Date;
  } = {},
  deps?: { adminClient?: DashboardDataClient; createClientFn?: () => DashboardDataClient }
): Promise<BusinessDashboardReport> {
  const rangeDays = options.rangeDays ?? DEFAULT_DASHBOARD_RANGE_DAYS;
  const sort = options.sort ?? "last_login_desc";
  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  // Exact calendar-day boundaries in Europe/Warsaw (inclusive of today: rangeDays total dates).
  const periodStartDate = getWarsawDayStartUtc(now, rangeDays - 1);
  const periodStartMs = periodStartDate.getTime();
  const start7dMs = getWarsawDayStartUtc(now, 6).getTime();
  const start30dMs = getWarsawDayStartUtc(now, 29).getTime();
  const start90dMs = getWarsawDayStartUtc(now, 89).getTime();

  let client: DashboardDataClient | null = null;
  try {
    client =
      deps?.adminClient ??
      (deps?.createClientFn
        ? deps.createClientFn()
        : (createAdminClient() as unknown as DashboardDataClient));
  } catch {
    client = null;
  }

  if (!client) {
    return {
      generatedAt: nowIso,
      timeZone: BUSINESS_DASHBOARD_TIME_ZONE,
      rangeDays,
      periodStartIso: periodStartDate.toISOString(),
      periodEndIso: nowIso,
      sort,
      acquisition: {
        totalAccounts: null,
        accountsWithCompany: null,
        accountsWithoutCompany: null,
        accountsWithCompanySharePct: null,
        totalCompanies: null,
        verifiedCompanies: null,
        multipleCompaniesPerAccountCount: null,
      },
      marketplace: {
        activeOffers: null,
        activeCapacityRequests: null,
        sentRfqs: null,
        submittedInterests: null,
        activeInterests: null,
      },
      growth: {
        newAccounts: null,
        newCompanies: null,
        newOffers: null,
        newCapacityRequests: null,
        newRfqs: null,
      },
      geography: { byCountry: null },
      referrals: {
        bySource: null,
        accountsWithReferral: null,
        accountsWithoutReferral: null,
      },
      activity: {
        activeAccounts7d: null,
        activeAccounts30d: null,
        activeAccounts90d: null,
        accountsLoggedInOver30dAgo: null,
        accountsNeverLoggedIn: null,
        accountsMissingAuthRecord: null,
        companiesLoggedInOver30dAgo: null,
        companiesNeverLoggedIn: null,
        companiesMissingAuthRecord: null,
        accountsWithoutCompanyProfile: null,
        companyRows: null,
      },
      errors: {
        profiles: SAFE_SOURCE_ERRORS.init,
        companies: SAFE_SOURCE_ERRORS.init,
        offers: SAFE_SOURCE_ERRORS.init,
        capacityRequests: SAFE_SOURCE_ERRORS.init,
        interests: SAFE_SOURCE_ERRORS.init,
        inquiries: SAFE_SOURCE_ERRORS.init,
        authUsers: SAFE_SOURCE_ERRORS.init,
      },
    };
  }

  const [
    profilesRes,
    companiesRes,
    offersRes,
    capacityRes,
    interestsRes,
    inquiriesRes,
    authUsersRes,
  ] = await Promise.all([
    fetchAllTableRows<ProfileRow>(
      client,
      "profiles",
      "id, referral_source, created_at",
      SAFE_SOURCE_ERRORS.profiles
    ),
    fetchAllTableRows<CompanyRow>(
      client,
      "companies",
      "id, user_id, name, country_code, is_verified, created_at",
      SAFE_SOURCE_ERRORS.companies
    ),
    fetchAllTableRows<OfferRow>(
      client,
      "offers",
      "id, status, created_at",
      SAFE_SOURCE_ERRORS.offers
    ),
    fetchAllTableRows<CapacityRequestRow>(
      client,
      "capacity_requests",
      "id, status, expires_at, created_at",
      SAFE_SOURCE_ERRORS.capacityRequests
    ),
    fetchAllTableRows<InterestRow>(
      client,
      "capacity_request_interests",
      "id, status",
      SAFE_SOURCE_ERRORS.interests
    ),
    fetchAllTableRows<InquiryRow>(
      client,
      "inquiries",
      "id, created_at",
      SAFE_SOURCE_ERRORS.inquiries
    ),
    fetchAllAuthLastLogins(client, SAFE_SOURCE_ERRORS.authUsers),
  ]);

  const errors: BusinessDashboardErrors = {
    profiles: profilesRes.error,
    companies: companiesRes.error,
    offers: offersRes.error,
    capacityRequests: capacityRes.error,
    interests: interestsRes.error,
    inquiries: inquiriesRes.error,
    authUsers: authUsersRes.error,
  };

  // Deduplicate by primary key to guarantee zero double counting across paginated reads.
  const profilesById = new Map<string, ProfileRow>();
  if (!errors.profiles) {
    for (const p of profilesRes.rows) {
      if (p.id && !profilesById.has(p.id)) {
        profilesById.set(p.id, p);
      }
    }
  }

  const companiesById = new Map<string, CompanyRow>();
  if (!errors.companies) {
    for (const c of companiesRes.rows) {
      if (c.id && !companiesById.has(c.id)) {
        companiesById.set(c.id, c);
      }
    }
  }

  const offersById = new Map<string, OfferRow>();
  if (!errors.offers) {
    for (const o of offersRes.rows) {
      if (o.id && !offersById.has(o.id)) {
        offersById.set(o.id, o);
      }
    }
  }

  const capacityById = new Map<string, CapacityRequestRow>();
  if (!errors.capacityRequests) {
    for (const cr of capacityRes.rows) {
      if (cr.id && !capacityById.has(cr.id)) {
        capacityById.set(cr.id, cr);
      }
    }
  }

  const interestsById = new Map<string, InterestRow>();
  if (!errors.interests) {
    for (const item of interestsRes.rows) {
      if (item.id && !interestsById.has(item.id)) {
        interestsById.set(item.id, item);
      }
    }
  }

  const inquiriesById = new Map<string, InquiryRow>();
  if (!errors.inquiries) {
    for (const inq of inquiriesRes.rows) {
      if (inq.id && !inquiriesById.has(inq.id)) {
        inquiriesById.set(inq.id, inq);
      }
    }
  }

  // A. Pozyskanie (distinguishing accounts vs companies — non-unique companies.user_id)
  const totalAccounts = errors.profiles ? null : profilesById.size;
  const totalCompanies = errors.companies ? null : companiesById.size;
  const verifiedCompanies = errors.companies
    ? null
    : Array.from(companiesById.values()).filter((c) => Boolean(c.is_verified)).length;

  const companyCountPerUser = new Map<string, number>();
  if (!errors.companies) {
    for (const c of Array.from(companiesById.values())) {
      if (c.user_id) {
        companyCountPerUser.set(
          c.user_id,
          (companyCountPerUser.get(c.user_id) ?? 0) + 1
        );
      }
    }
  }

  const multipleCompaniesPerAccountCount = errors.companies
    ? null
    : Array.from(companyCountPerUser.values()).filter((cnt) => cnt > 1).length;

  let accountsWithCompany: number | null = null;
  let accountsWithoutCompany: number | null = null;
  let accountsWithCompanySharePct: number | null = null;

  if (!errors.profiles && !errors.companies) {
    let matched = 0;
    for (const profileId of Array.from(profilesById.keys())) {
      if (companyCountPerUser.has(profileId)) {
        matched += 1;
      }
    }
    accountsWithCompany = matched;
    accountsWithoutCompany = profilesById.size - matched;
    accountsWithCompanySharePct =
      profilesById.size > 0
        ? Math.round((matched / profilesById.size) * 1000) / 10
        : null;
  }

  // B. Marketplace (current state)
  const activeOffers = errors.offers
    ? null
    : Array.from(offersById.values()).filter((o) => o.status === "active").length;

  const activeCapacityRequests = errors.capacityRequests
    ? null
    : Array.from(capacityById.values()).filter((cr) => {
        if (cr.status !== "active") return false;
        if (!cr.expires_at) return false;
        const expiresMs = Date.parse(cr.expires_at);
        return Number.isFinite(expiresMs) && expiresMs > nowMs;
      }).length;

  const sentRfqs = errors.inquiries ? null : inquiriesById.size;
  const submittedInterests = errors.interests ? null : interestsById.size;
  const activeInterests = errors.interests
    ? null
    : Array.from(interestsById.values()).filter((i) => i.status === "new").length;

  // C. Dynamika rozwoju (events in selected Europe/Warsaw period)
  const newAccounts = errors.profiles
    ? null
    : Array.from(profilesById.values()).filter((p) =>
        isInPeriod(p.created_at, periodStartMs, nowMs)
      ).length;

  const newCompanies = errors.companies
    ? null
    : Array.from(companiesById.values()).filter((c) =>
        isInPeriod(c.created_at, periodStartMs, nowMs)
      ).length;

  const newOffers = errors.offers
    ? null
    : Array.from(offersById.values()).filter((o) =>
        isInPeriod(o.created_at, periodStartMs, nowMs)
      ).length;

  const newCapacityRequests = errors.capacityRequests
    ? null
    : Array.from(capacityById.values()).filter((cr) =>
        isInPeriod(cr.created_at, periodStartMs, nowMs)
      ).length;

  const newRfqs = errors.inquiries
    ? null
    : Array.from(inquiriesById.values()).filter((inq) =>
        isInPeriod(inq.created_at, periodStartMs, nowMs)
      ).length;

  // D. Geografia (companies by country_code) & voluntary referral_source
  let byCountry: MetricBreakdownItem[] | null = null;
  if (!errors.companies) {
    const countryCounts = new Map<string, { code: string; label: string; count: number }>();
    for (const c of Array.from(companiesById.values())) {
      const { code, label } = formatCountryLabel(c.country_code);
      const current = countryCounts.get(code) ?? { code, label, count: 0 };
      current.count += 1;
      countryCounts.set(code, current);
    }
    byCountry = Array.from(countryCounts.values()).sort(
      (a, b) => b.count - a.count || a.code.localeCompare(b.code)
    );
  }

  let byReferralSource: MetricBreakdownItem[] | null = null;
  let accountsWithReferral: number | null = null;
  let accountsWithoutReferral: number | null = null;

  if (!errors.profiles) {
    const refCounts = new Map<string, number>();
    let withRef = 0;
    for (const p of Array.from(profilesById.values())) {
      const raw = typeof p.referral_source === "string"
        ? p.referral_source.trim().toLowerCase()
        : "";
      if (raw) {
        withRef += 1;
        // Strict allowlist Map lookup avoids prototype keys (e.g. "constructor")
        // and maps unknown values to a neutral category without leaking raw content.
        const safeCode = ALLOWED_REFERRAL_MAP.has(raw) ? raw : UNKNOWN_REFERRAL_CODE;
        refCounts.set(safeCode, (refCounts.get(safeCode) ?? 0) + 1);
      }
    }
    accountsWithReferral = withRef;
    accountsWithoutReferral = profilesById.size - withRef;
    byReferralSource = Array.from(refCounts.entries())
      .map(([code, count]) => ({
        code,
        label: ALLOWED_REFERRAL_MAP.get(code) ?? UNKNOWN_REFERRAL_LABEL,
        count,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "pl"));
  }

  // E. Aktywność kont powiązanych z firmami (auth.users.last_sign_in_at)
  // Mutually exclusive login categories for accounts (using start30dMs boundary):
  //   activeAccounts30d + accountsLoggedInOver30dAgo + accountsNeverLoggedIn + accountsMissingAuthRecord === totalAccounts
  let activeAccounts7d: number | null = null;
  let activeAccounts30d: number | null = null;
  let activeAccounts90d: number | null = null;
  let accountsLoggedInOver30dAgo: number | null = null;
  let accountsNeverLoggedIn: number | null = null;
  let accountsMissingAuthRecord: number | null = null;
  let companiesLoggedInOver30dAgo: number | null = null;
  let companiesNeverLoggedIn: number | null = null;
  let companiesMissingAuthRecord: number | null = null;
  let companyRows: CompanyActivityRow[] | null = null;

  if (!errors.profiles && !errors.authUsers) {
    let a7 = 0;
    let a30 = 0;
    let a90 = 0;
    let loggedOver30 = 0;
    let accNever = 0;
    let accMissingAuth = 0;
    for (const profileId of Array.from(profilesById.keys())) {
      if (!authUsersRes.map.has(profileId)) {
        accMissingAuth += 1;
        continue;
      }
      const lastSignInAt = authUsersRes.map.get(profileId) ?? null;
      const ms = lastSignInAt ? Date.parse(lastSignInAt) : NaN;
      if (Number.isFinite(ms)) {
        if (ms >= start7dMs && ms <= nowMs) a7 += 1;
        if (ms >= start30dMs && ms <= nowMs) a30 += 1;
        if (ms >= start90dMs && ms <= nowMs) a90 += 1;
        if (ms < start30dMs) loggedOver30 += 1;
      } else {
        accNever += 1;
      }
    }
    activeAccounts7d = a7;
    activeAccounts30d = a30;
    activeAccounts90d = a90;
    accountsLoggedInOver30dAgo = loggedOver30;
    accountsNeverLoggedIn = accNever;
    accountsMissingAuthRecord = accMissingAuth;
  }

  if (!errors.companies && !errors.authUsers) {
    let compLoggedOver30 = 0;
    let compNever = 0;
    let compMissingAuth = 0;
    const rows: CompanyActivityRow[] = [];

    for (const c of Array.from(companiesById.values())) {
      const { code, label } = formatCountryLabel(c.country_code);
      const hasAuthRecord = Boolean(c.user_id && authUsersRes.map.has(c.user_id));
      const lastSignInAt =
        hasAuthRecord && c.user_id ? (authUsersRes.map.get(c.user_id) ?? null) : null;
      const ms = lastSignInAt ? Date.parse(lastSignInAt) : NaN;
      const hasValidLogin = Number.isFinite(ms);
      const loginState: LoginState = !hasAuthRecord
        ? "missing_auth_record"
        : hasValidLogin
          ? "logged_in"
          : "never_logged_in";
      const daysSinceLastLogin = hasValidLogin
        ? Math.max(0, Math.floor((nowMs - ms) / MS_PER_DAY))
        : null;
      // Only accounts with a recorded login timestamp older than the 30-day window belong here.
      const inactiveOver30d = loginState === "logged_in" && ms < start30dMs;

      if (loginState === "never_logged_in") compNever += 1;
      if (loginState === "missing_auth_record") compMissingAuth += 1;
      if (inactiveOver30d) compLoggedOver30 += 1;

      rows.push({
        companyId: c.id,
        companyName: c.name?.trim() || "Firma bez nazwy",
        countryCode: code,
        countryLabel: label,
        isVerified: Boolean(c.is_verified),
        loginState,
        lastSignInAt: hasValidLogin ? lastSignInAt : null,
        daysSinceLastLogin,
        inactiveOver30d,
      });
    }

    companiesLoggedInOver30dAgo = compLoggedOver30;
    companiesNeverLoggedIn = compNever;
    companiesMissingAuthRecord = compMissingAuth;
    companyRows = sortCompanyRows(rows, sort);
  }

  return {
    generatedAt: nowIso,
    timeZone: BUSINESS_DASHBOARD_TIME_ZONE,
    rangeDays,
    periodStartIso: periodStartDate.toISOString(),
    periodEndIso: nowIso,
    sort,
    acquisition: {
      totalAccounts,
      accountsWithCompany,
      accountsWithoutCompany,
      accountsWithCompanySharePct,
      totalCompanies,
      verifiedCompanies,
      multipleCompaniesPerAccountCount,
    },
    marketplace: {
      activeOffers,
      activeCapacityRequests,
      sentRfqs,
      submittedInterests,
      activeInterests,
    },
    growth: {
      newAccounts,
      newCompanies,
      newOffers,
      newCapacityRequests,
      newRfqs,
    },
    geography: {
      byCountry,
    },
    referrals: {
      bySource: byReferralSource,
      accountsWithReferral,
      accountsWithoutReferral,
    },
    activity: {
      activeAccounts7d,
      activeAccounts30d,
      activeAccounts90d,
      accountsLoggedInOver30dAgo,
      accountsNeverLoggedIn,
      accountsMissingAuthRecord,
      companiesLoggedInOver30dAgo,
      companiesNeverLoggedIn,
      companiesMissingAuthRecord,
      accountsWithoutCompanyProfile: accountsWithoutCompany,
      companyRows,
    },
    errors,
  };
}
