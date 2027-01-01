import "server-only";

import { UTM_ATTRIBUTION_ENABLED } from "@/lib/analytics";
import { createAdminClient } from "@/lib/supabase/admin";

export const SAFE_MODE_PROFILES_SELECT =
  "id, full_name, email, role, referral_source, created_at" as const;

export const FULL_UTM_PROFILES_SELECT =
  "id, full_name, email, role, utm_source, utm_medium, utm_campaign, utm_content, utm_captured_at, referral_source, created_at" as const;

export const UTM_SAFE_MODE_NOTICE =
  "Automatyczna atrybucja kampanii UTM jest czasowo wyłączona. Dane o źródłach pozyskania pochodzą z dobrowolnych deklaracji użytkowników." as const;

export type UtmRegistrationRow = {
  userId: string;
  createdAt: string;
  email: string;
  fullName: string;
  role: string;
  companyId: string | null;
  companyName: string | null;
  companyPlan: string | null;
  companyVerified: boolean;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmCapturedAt: string | null;
  referralSource: string | null;
};

export type UtmReportFilters = {
  source?: string;
  campaign?: string;
  onlyUtm?: boolean;
};

export type UtmReportResult = {
  utmReportingEnabled: boolean;
  rows: UtmRegistrationRow[];
  totalAccounts: number;
  accountsWithCompany: number;
  accountsWithReferral: number;
  accountsWithUtm: number | null;
  companiesFromUtm: number | null;
  sourceOptions: string[];
  campaignOptions: string[];
  bySource: Array<{ label: string; count: number }>;
  byCampaign: Array<{ label: string; count: number }>;
  byReferralSource: Array<{ label: string; count: number }>;
  migrationMissing: boolean;
};

export function getAdminAcquisitionProfilesSelect(): string {
  return UTM_ATTRIBUTION_ENABLED
    ? FULL_UTM_PROFILES_SELECT
    : SAFE_MODE_PROFILES_SELECT;
}

export function getAcquisitionCsvFilename(dateStamp: string): string {
  return UTM_ATTRIBUTION_ENABLED
    ? `wolnemoce-utm-${dateStamp}.csv`
    : `wolnemoce-pozyskanie-${dateStamp}.csv`;
}

type ProfileRowRecord = {
  id: string;
  full_name?: string | null;
  email?: string | null;
  role?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_captured_at?: string | null;
  referral_source?: string | null;
  created_at: string;
};

type CompanyRowRecord = {
  id: string;
  user_id: string | null;
  name: string | null;
  plan: string | null;
  is_verified: boolean | null;
};

type AuthListUserRecord = {
  id?: string;
  email?: string;
};

export type AdminReportClient = {
  from: (table: string) => {
    select: (columns: string) => {
      order?: (
        column: string,
        options: { ascending: boolean }
      ) => {
        limit: (count: number) => Promise<{
          data: unknown[] | null;
          error: { code?: string; message: string } | null;
        }>;
      };
      limit: (count: number) => Promise<{
        data: unknown[] | null;
        error: { code?: string; message: string } | null;
      }>;
    };
  };
  auth: {
    admin: {
      listUsers: (params: { page: number; perPage: number }) => Promise<{
        data: { users?: AuthListUserRecord[] } | null;
      }>;
    };
  };
};

export async function fetchAdminUtmReport(
  filters: UtmReportFilters = {},
  deps?: { adminClient?: AdminReportClient }
): Promise<UtmReportResult> {
  const adminClient = (deps?.adminClient ??
    createAdminClient()) as unknown as AdminReportClient;
  const utmEnabled = UTM_ATTRIBUTION_ENABLED;
  const profilesSelect = getAdminAcquisitionProfilesSelect();

  const profilesQuery = adminClient.from("profiles").select(profilesSelect);
  const profilesRes = profilesQuery.order
    ? await profilesQuery.order("created_at", { ascending: false }).limit(2000)
    : await profilesQuery.limit(2000);

  if (profilesRes.error) {
    const lowerMessage = profilesRes.error.message.toLowerCase();
    const isMissingColumn =
      profilesRes.error.code === "42703" ||
      lowerMessage.includes("utm_source") ||
      lowerMessage.includes("referral_source");

    if (isMissingColumn) {
      return {
        utmReportingEnabled: utmEnabled,
        rows: [],
        totalAccounts: 0,
        accountsWithCompany: 0,
        accountsWithReferral: 0,
        accountsWithUtm: utmEnabled ? 0 : null,
        companiesFromUtm: utmEnabled ? 0 : null,
        sourceOptions: [],
        campaignOptions: [],
        bySource: [],
        byCampaign: [],
        byReferralSource: [],
        migrationMissing: true,
      };
    }

    throw new Error(profilesRes.error.message);
  }

  // Note: `handle_new_user()` does not populate `profiles.email` for all accounts, so
  // `auth.admin.listUsers` is retained solely to map `id -> email`; user_metadata is never read.
  const [companiesRes, authUsersRes] = await Promise.all([
    adminClient
      .from("companies")
      .select("id, user_id, name, plan, is_verified")
      .limit(2000),
    adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 }),
  ]);

  const companyByUserId = new Map<
    string,
    { id: string; name: string | null; plan: string | null; is_verified: boolean }
  >();
  for (const company of (companiesRes.data ?? []) as CompanyRowRecord[]) {
    if (company.user_id) {
      companyByUserId.set(company.user_id, {
        id: company.id,
        name: company.name,
        plan: company.plan,
        is_verified: Boolean(company.is_verified),
      });
    }
  }

  const emailByUserId = new Map<string, string>();
  for (const authUser of authUsersRes.data?.users ?? []) {
    if (authUser.id && authUser.email) {
      emailByUserId.set(authUser.id, authUser.email);
    }
  }

  const allRows: UtmRegistrationRow[] = (
    (profilesRes.data ?? []) as ProfileRowRecord[]
  ).map((p) => {
    const company = companyByUserId.get(p.id);
    return {
      userId: p.id,
      createdAt: p.created_at,
      email: p.email || emailByUserId.get(p.id) || "",
      fullName: p.full_name || "",
      role: p.role || "user",
      companyId: company?.id ?? null,
      companyName: company?.name ?? null,
      companyPlan: company?.plan ?? null,
      companyVerified: company?.is_verified ?? false,
      utmSource: utmEnabled ? (p.utm_source ?? null) : null,
      utmMedium: utmEnabled ? (p.utm_medium ?? null) : null,
      utmCampaign: utmEnabled ? (p.utm_campaign ?? null) : null,
      utmContent: utmEnabled ? (p.utm_content ?? null) : null,
      utmCapturedAt: utmEnabled ? (p.utm_captured_at ?? null) : null,
      referralSource: p.referral_source ?? null,
    };
  });

  const referralCounts = new Map<string, number>();
  let accountsWithCompany = 0;
  let accountsWithReferral = 0;

  for (const row of allRows) {
    if (row.companyId) {
      accountsWithCompany += 1;
    }
    if (row.referralSource) {
      accountsWithReferral += 1;
      referralCounts.set(
        row.referralSource,
        (referralCounts.get(row.referralSource) ?? 0) + 1
      );
    }
  }

  const byReferralSource = Array.from(referralCounts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  if (!utmEnabled) {
    // Reporting Guard (SEC.2.1C.1a.2): ignore UTM filters (`source`, `campaign`, `onlyUtm`)
    // and never expose disabled UTM counts as real zeros.
    return {
      utmReportingEnabled: false,
      rows: allRows,
      totalAccounts: allRows.length,
      accountsWithCompany,
      accountsWithReferral,
      accountsWithUtm: null,
      companiesFromUtm: null,
      sourceOptions: [],
      campaignOptions: [],
      bySource: [],
      byCampaign: [],
      byReferralSource,
      migrationMissing: false,
    };
  }

  const sourceCounts = new Map<string, number>();
  const campaignCounts = new Map<string, number>();
  let accountsWithUtm = 0;
  let companiesFromUtm = 0;

  for (const row of allRows) {
    const hasUtm = Boolean(
      row.utmSource || row.utmMedium || row.utmCampaign || row.utmContent
    );
    if (hasUtm) {
      accountsWithUtm += 1;
      if (row.companyId) {
        companiesFromUtm += 1;
      }
    }
    if (row.utmSource) {
      sourceCounts.set(row.utmSource, (sourceCounts.get(row.utmSource) ?? 0) + 1);
    }
    if (row.utmCampaign) {
      campaignCounts.set(
        row.utmCampaign,
        (campaignCounts.get(row.utmCampaign) ?? 0) + 1
      );
    }
  }

  const sourceFilter = filters.source?.trim() || "";
  const campaignFilter = filters.campaign?.trim() || "";

  const filteredRows = allRows.filter((row) => {
    const hasUtm = Boolean(
      row.utmSource || row.utmMedium || row.utmCampaign || row.utmContent
    );
    if (filters.onlyUtm && !hasUtm) {
      return false;
    }
    if (sourceFilter && row.utmSource !== sourceFilter) {
      return false;
    }
    if (campaignFilter && row.utmCampaign !== campaignFilter) {
      return false;
    }
    return true;
  });

  const bySource = Array.from(sourceCounts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  const byCampaign = Array.from(campaignCounts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);

  return {
    utmReportingEnabled: true,
    rows: filteredRows,
    totalAccounts: allRows.length,
    accountsWithCompany,
    accountsWithReferral,
    accountsWithUtm,
    companiesFromUtm,
    sourceOptions: bySource.map((item) => item.label),
    campaignOptions: byCampaign.map((item) => item.label),
    bySource,
    byCampaign,
    byReferralSource,
    migrationMissing: false,
  };
}

const CSV_LEADING_WHITESPACE_OR_CONTROL = new RegExp("^[\\s\\p{Cc}\\p{Cf}]+", "u");

function escapeCsvCell(raw: string | null | undefined): string {
  const value = String(raw ?? "");
  // Detect formula prefixes without changing the original exported text.
  const formulaCandidate = value
    .normalize("NFKC")
    .replace(CSV_LEADING_WHITESPACE_OR_CONTROL, "");
  const needsTextPrefix =
    /^[=+\-@]/.test(formulaCandidate) || /^[\t\r\n]/.test(value);
  const safe = needsTextPrefix ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildUtmCsv(rows: UtmRegistrationRow[]): string {
  if (!UTM_ATTRIBUTION_ENABLED) {
    const header = [
      "created_at",
      "email",
      "full_name",
      "company_name",
      "company_plan",
      "referral_source",
    ].join(",");

    const body = rows.map((row) =>
      [
        escapeCsvCell(row.createdAt),
        escapeCsvCell(row.email),
        escapeCsvCell(row.fullName),
        escapeCsvCell(row.companyName),
        escapeCsvCell(row.companyPlan),
        escapeCsvCell(row.referralSource),
      ].join(",")
    );

    // UTF-8 BOM ensures Polish characters open properly in Excel
    return `\uFEFF${[header, ...body].join("\r\n")}`;
  }

  const header = [
    "created_at",
    "email",
    "full_name",
    "company_name",
    "company_plan",
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_captured_at",
    "referral_source",
  ].join(",");

  const body = rows.map((row) =>
    [
      escapeCsvCell(row.createdAt),
      escapeCsvCell(row.email),
      escapeCsvCell(row.fullName),
      escapeCsvCell(row.companyName),
      escapeCsvCell(row.companyPlan),
      escapeCsvCell(row.utmSource),
      escapeCsvCell(row.utmMedium),
      escapeCsvCell(row.utmCampaign),
      escapeCsvCell(row.utmContent),
      escapeCsvCell(row.utmCapturedAt),
      escapeCsvCell(row.referralSource),
    ].join(",")
  );

  // UTF-8 BOM ensures Polish characters open properly in Excel
  return `\uFEFF${[header, ...body].join("\r\n")}`;
}

export type ExportAuthClient = {
  auth: {
    getUser: () => Promise<{
      data: { user: { id: string } | null };
      error: unknown;
    }>;
  };
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        maybeSingle: () => Promise<{
          data: { role?: string | null } | null;
        }>;
      };
    };
  };
};

export type AdminExportExecutionResult =
  | {
      ok: false;
      status: 401 | 403 | 500 | 503;
      body: { error: string };
      headers: Record<string, string>;
    }
  | {
      ok: true;
      status: 200;
      csv: string;
      headers: Record<string, string>;
    };

export async function executeAdminAcquisitionCsvExport(params: {
  searchParams: URLSearchParams;
  authClient: ExportAuthClient;
  fetchReport?: (filters: UtmReportFilters) => Promise<UtmReportResult>;
  nowDate?: Date;
}): Promise<AdminExportExecutionResult> {
  const noStoreHeaders = { "Cache-Control": "no-store" };

  try {
    const {
      data: { user },
      error: authError,
    } = await params.authClient.auth.getUser();

    if (authError || !user) {
      return {
        ok: false,
        status: 401,
        body: { error: "Unauthorized" },
        headers: noStoreHeaders,
      };
    }

    const { data: profile } = await params.authClient
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role !== "admin") {
      return {
        ok: false,
        status: 403,
        body: { error: "Forbidden" },
        headers: noStoreHeaders,
      };
    }

    // In Safe Mode, ignore legacy UTM query parameters (`source`, `campaign`, `onlyUtm`).
    const filters: UtmReportFilters = UTM_ATTRIBUTION_ENABLED
      ? {
          source: params.searchParams.get("source") ?? undefined,
          campaign: params.searchParams.get("campaign") ?? undefined,
          onlyUtm: params.searchParams.get("onlyUtm") === "1",
        }
      : {};

    const fetchReportFn = params.fetchReport ?? fetchAdminUtmReport;
    const report = await fetchReportFn(filters);

    if (report.migrationMissing) {
      return {
        ok: false,
        status: 503,
        body: { error: "Acquisition attribution schema unavailable" },
        headers: noStoreHeaders,
      };
    }

    const csv = buildUtmCsv(report.rows);
    const dateStamp = (params.nowDate ?? new Date()).toISOString().slice(0, 10);
    const filename = getAcquisitionCsvFilename(dateStamp);

    return {
      ok: true,
      status: 200,
      csv,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    };
  } catch (error) {
    console.error("Admin acquisition CSV export failed", {
      message: error instanceof Error ? error.message : "UnknownError",
    });
    return {
      ok: false,
      status: 500,
      body: { error: "Could not generate CSV export" },
      headers: noStoreHeaders,
    };
  }
}
