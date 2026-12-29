import "server-only";

import { stripLocalePrefix } from "@/lib/i18n/config";
import { createAdminClient } from "@/lib/supabase/admin";

export type ActivityRange = "1d" | "7d" | "30d";

export type LoggedInUserActivity = {
  userId: string;
  fullName: string;
  email: string;
  companyId: string | null;
  companyName: string | null;
  companyPlan: string | null;
  offersCount: number;
  pageViews: number;
  lastSeenAt: string;
  country: string | null;
  recentPaths: string[];
  visitedPricing: boolean;
  stalledAtNewOffer: boolean;
};

export type PathStat = {
  path: string;
  views: number;
  uniqueSessions: number;
};

export type BreakdownStat = {
  label: string;
  count: number;
};

export type ActivityFunnel = {
  totalViews: number;
  uniqueSessions: number;
  loggedInActiveUsers: number;
  newAccounts: number;
  newCompanies: number;
  newOffers: number;
};

export type ActivityReportResult = {
  range: ActivityRange;
  migrationMissing: boolean;
  loggedInUsers: LoggedInUserActivity[];
  hotPricingLeadsCount: number;
  stalledOfferUsersCount: number;
  topOffers: PathStat[];
  topPages: PathStat[];
  byCountry: BreakdownStat[];
  byDevice: BreakdownStat[];
  bySource: BreakdownStat[];
  funnel: ActivityFunnel;
};

function getRangeDays(range: ActivityRange): number {
  if (range === "1d") return 1;
  if (range === "30d") return 30;
  return 7;
}

export async function fetchAdminActivityReport(
  range: ActivityRange = "7d"
): Promise<ActivityReportResult> {
  const adminClient = createAdminClient();
  const days = getRangeDays(range);
  const sinceIso = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const visitsRes = await adminClient
    .from("page_visits")
    .select(
      "visited_at, session_id, user_id, path, locale, country, device_type, referrer_host, utm_source, utm_campaign"
    )
    .gte("visited_at", sinceIso)
    .order("visited_at", { ascending: false })
    .limit(10000);

  if (visitsRes.error) {
    const isMissingTable =
      visitsRes.error.code === "42P01" ||
      visitsRes.error.message.toLowerCase().includes("page_visits");

    if (isMissingTable) {
      return {
        range,
        migrationMissing: true,
        loggedInUsers: [],
        hotPricingLeadsCount: 0,
        stalledOfferUsersCount: 0,
        topOffers: [],
        topPages: [],
        byCountry: [],
        byDevice: [],
        bySource: [],
        funnel: {
          totalViews: 0,
          uniqueSessions: 0,
          loggedInActiveUsers: 0,
          newAccounts: 0,
          newCompanies: 0,
          newOffers: 0,
        },
      };
    }

    throw new Error(visitsRes.error.message);
  }

  const visits = visitsRes.data ?? [];

  const [newAccountsRes, newCompaniesRes, newOffersRes] = await Promise.all([
    adminClient
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sinceIso),
    adminClient
      .from("companies")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sinceIso),
    adminClient
      .from("offers")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sinceIso),
  ]);

  // 1. Aggregate visits
  const uniqueSessions = new Set<string>();
  const pathStatsMap = new Map<string, { views: number; sessions: Set<string> }>();
  const offerStatsMap = new Map<string, { views: number; sessions: Set<string> }>();
  const countryMap = new Map<string, number>();
  const deviceMap = new Map<string, number>();
  const sourceMap = new Map<string, number>();

  const userVisitMap = new Map<
    string,
    {
      views: number;
      lastSeenAt: string;
      country: string | null;
      recentPaths: string[];
      visitedPricing: boolean;
      visitedNewOfferFlow: boolean;
    }
  >();

  for (const visit of visits) {
    uniqueSessions.add(visit.session_id);

    const normalizedPath = stripLocalePrefix(visit.path || "/");

    const pathEntry = pathStatsMap.get(normalizedPath) ?? {
      views: 0,
      sessions: new Set<string>(),
    };
    pathEntry.views += 1;
    pathEntry.sessions.add(visit.session_id);
    pathStatsMap.set(normalizedPath, pathEntry);

    if (
      normalizedPath.startsWith("/oferty/") &&
      normalizedPath.length > "/oferty/".length
    ) {
      const offerEntry = offerStatsMap.get(normalizedPath) ?? {
        views: 0,
        sessions: new Set<string>(),
      };
      offerEntry.views += 1;
      offerEntry.sessions.add(visit.session_id);
      offerStatsMap.set(normalizedPath, offerEntry);
    }

    const countryKey = visit.country || "Nieznany";
    countryMap.set(countryKey, (countryMap.get(countryKey) ?? 0) + 1);

    const deviceKey = visit.device_type || "desktop";
    deviceMap.set(deviceKey, (deviceMap.get(deviceKey) ?? 0) + 1);

    const sourceKey =
      visit.utm_source || visit.referrer_host || "Bezpośrednie";
    sourceMap.set(sourceKey, (sourceMap.get(sourceKey) ?? 0) + 1);

    if (visit.user_id) {
      const existing = userVisitMap.get(visit.user_id);
      const isPricing = normalizedPath.startsWith("/cennik");
      const isNewOfferFlow =
        normalizedPath.startsWith("/panel/oferty/nowa") ||
        normalizedPath.startsWith("/panel/profil") ||
        normalizedPath.startsWith("/dodaj-oferte");

      if (!existing) {
        userVisitMap.set(visit.user_id, {
          views: 1,
          lastSeenAt: visit.visited_at,
          country: visit.country,
          recentPaths: [normalizedPath],
          visitedPricing: isPricing,
          visitedNewOfferFlow: isNewOfferFlow,
        });
      } else {
        existing.views += 1;
        if (!existing.country && visit.country) {
          existing.country = visit.country;
        }
        if (isPricing) existing.visitedPricing = true;
        if (isNewOfferFlow) existing.visitedNewOfferFlow = true;
        if (
          existing.recentPaths.length < 5 &&
          !existing.recentPaths.includes(normalizedPath)
        ) {
          existing.recentPaths.push(normalizedPath);
        }
      }
    }
  }

  // 2. Enrich logged-in users with profile, company, email & offer counts
  const activeUserIds = Array.from(userVisitMap.keys());
  let loggedInUsers: LoggedInUserActivity[] = [];

  if (activeUserIds.length > 0) {
    const [profilesRes, companiesRes, authUsersRes] = await Promise.all([
      adminClient
        .from("profiles")
        .select("id, full_name, email, role")
        .in("id", activeUserIds),
      adminClient
        .from("companies")
        .select("id, user_id, name, plan")
        .in("user_id", activeUserIds),
      adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    ]);

    const profileById = new Map<
      string,
      { full_name: string | null; email: string | null; role: string | null }
    >();
    for (const p of profilesRes.data ?? []) {
      profileById.set(p.id, p);
    }

    const companyByUserId = new Map<
      string,
      { id: string; name: string | null; plan: string | null }
    >();
    const companyIds: string[] = [];
    for (const c of companiesRes.data ?? []) {
      if (c.user_id) {
        companyByUserId.set(c.user_id, {
          id: c.id,
          name: c.name,
          plan: c.plan,
        });
        companyIds.push(c.id);
      }
    }

    const offersCountByCompanyId = new Map<string, number>();
    if (companyIds.length > 0) {
      const offersRes = await adminClient
        .from("offers")
        .select("company_id")
        .in("company_id", companyIds);
      for (const o of offersRes.data ?? []) {
        if (o.company_id) {
          offersCountByCompanyId.set(
            o.company_id,
            (offersCountByCompanyId.get(o.company_id) ?? 0) + 1
          );
        }
      }
    }

    const emailByUserId = new Map<string, string>();
    for (const u of authUsersRes.data?.users ?? []) {
      if (u.id && u.email) {
        emailByUserId.set(u.id, u.email);
      }
    }

    loggedInUsers = activeUserIds
      .filter((uid) => profileById.get(uid)?.role !== "admin")
      .map((uid) => {
        const stats = userVisitMap.get(uid)!;
        const prof = profileById.get(uid);
        const comp = companyByUserId.get(uid);
        const offersCount = comp ? (offersCountByCompanyId.get(comp.id) ?? 0) : 0;

        return {
          userId: uid,
          fullName: prof?.full_name || "—",
          email: prof?.email || emailByUserId.get(uid) || "—",
          companyId: comp?.id ?? null,
          companyName: comp?.name ?? null,
          companyPlan: comp?.plan ?? null,
          offersCount,
          pageViews: stats.views,
          lastSeenAt: stats.lastSeenAt,
          country: stats.country,
          recentPaths: stats.recentPaths,
          visitedPricing: stats.visitedPricing,
          stalledAtNewOffer: stats.visitedNewOfferFlow && offersCount === 0,
        };
      })
      .sort((a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt));
  }

  const toSortedPathStats = (
    map: Map<string, { views: number; sessions: Set<string> }>,
    limit: number
  ): PathStat[] =>
    Array.from(map.entries())
      .map(([path, entry]) => ({
        path,
        views: entry.views,
        uniqueSessions: entry.sessions.size,
      }))
      .sort((a, b) => b.views - a.views)
      .slice(0, limit);

  const toSortedBreakdown = (
    map: Map<string, number>,
    limit: number
  ): BreakdownStat[] =>
    Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

  return {
    range,
    migrationMissing: false,
    loggedInUsers,
    hotPricingLeadsCount: loggedInUsers.filter((u) => u.visitedPricing).length,
    stalledOfferUsersCount: loggedInUsers.filter((u) => u.stalledAtNewOffer)
      .length,
    topOffers: toSortedPathStats(offerStatsMap, 12),
    topPages: toSortedPathStats(pathStatsMap, 12),
    byCountry: toSortedBreakdown(countryMap, 10),
    byDevice: toSortedBreakdown(deviceMap, 5),
    bySource: toSortedBreakdown(sourceMap, 10),
    funnel: {
      totalViews: visits.length,
      uniqueSessions: uniqueSessions.size,
      loggedInActiveUsers: loggedInUsers.length,
      newAccounts: newAccountsRes.count ?? 0,
      newCompanies: newCompaniesRes.count ?? 0,
      newOffers: newOffersRes.count ?? 0,
    },
  };
}
