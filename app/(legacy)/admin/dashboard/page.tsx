import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Footer from "@/components/Footer";
import PanelNavbar from "@/components/PanelNavbar";
import {
  ALLOWED_DASHBOARD_RANGES,
  authorizeBusinessDashboardAccess,
  BUSINESS_DASHBOARD_TIME_ZONE,
  fetchBusinessDashboardReport,
  parseActivitySort,
  parseDashboardRange,
  type CompanyActivitySort,
  type DashboardRangeDays,
} from "@/lib/admin/businessDashboard";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard biznesowy | Panel administratora",
  description:
    "Agregowane wskaźniki rozwoju marketplace WolneMoce oraz aktywność logowań firm.",
};

export const dynamic = "force-dynamic";

function formatMetric(value: number | null, suffix = ""): string {
  if (value === null) return "Błąd";
  return `${value.toLocaleString("pl-PL")}${suffix}`;
}

function formatWarsawDateTime(iso: string | null): string {
  if (!iso) return "Brak logowania";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Brak logowania";
  return new Intl.DateTimeFormat("pl-PL", {
    timeZone: BUSINESS_DASHBOARD_TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function formatDaysSinceLogin(days: number | null): string {
  if (days === null) return "—";
  if (days === 0) return "Mniej niż 24 godziny";
  if (days === 1) return "1 dzień";
  return `${days} dni`;
}

function buildDashboardHref(
  range: DashboardRangeDays,
  sort: CompanyActivitySort
): string {
  const params = new URLSearchParams();
  params.set("range", String(range));
  if (sort !== "last_login_desc") {
    params.set("sort", sort);
  }
  return `/admin/dashboard?${params.toString()}`;
}

function KpiCard({
  label,
  value,
  hint,
  accent = false,
  error = false,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
  error?: boolean;
}) {
  return (
    <div
      className={`min-w-0 rounded-[20px] border p-5 shadow-sm ${
        error
          ? "border-red-200 bg-red-50/60"
          : accent
            ? "border-emerald-200 bg-emerald-50/40"
            : "border-slate-200 bg-white"
      }`}
    >
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p
        className={`mt-2 text-3xl font-extrabold ${
          error
            ? "text-red-700"
            : accent
              ? "text-[#1a5f3c]"
              : "text-slate-900"
        }`}
      >
        {value}
      </p>
      {hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export default async function AdminBusinessDashboardPage({
  searchParams: searchParamsPromise,
}: {
  searchParams?: Promise<{
    range?: string | string[];
    sort?: string | string[];
  }>;
}) {
  const searchParams = await searchParamsPromise;
  const supabase = await createClient();
  const access = await authorizeBusinessDashboardAccess(
    supabase as unknown as Parameters<typeof authorizeBusinessDashboardAccess>[0]
  );

  if (!access.allowed) {
    if (access.reason === "unauthenticated") {
      redirect("/logowanie");
    }
    redirect("/panel");
  }

  const rangeDays = parseDashboardRange(searchParams?.range);
  const sort = parseActivitySort(searchParams?.sort);
  const report = await fetchBusinessDashboardReport({ rangeDays, sort });

  const errorEntries = Object.entries(report.errors).filter(
    (entry): entry is [string, string] => Boolean(entry[1])
  );
  const maxCountryCount = Math.max(
    1,
    ...(report.geography.byCountry ?? []).map((item) => item.count)
  );
  const maxReferralCount = Math.max(
    1,
    ...(report.referrals.bySource ?? []).map((item) => item.count)
  );

  const sortOptions: Array<{ key: CompanyActivitySort; label: string }> = [
    { key: "last_login_desc", label: "Najnowsze logowanie" },
    { key: "last_login_asc", label: "Najstarsze / brak" },
    { key: "name_asc", label: "Nazwa A–Z" },
  ];

  return (
    <>
      <PanelNavbar />
      <main className="min-h-screen bg-slate-50 pt-[128px]">
        <section className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6 md:py-14">
          <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <Link
                href="/admin"
                className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-[#1a5f3c] no-underline hover:underline"
              >
                <i className="fas fa-arrow-left text-xs"></i>
                Wróć do panelu administratora
              </Link>
              <p className="text-xs font-bold uppercase tracking-wide text-[#1a5f3c]">
                Business Overview · BI.1
              </p>
              <h1 className="mt-1 text-3xl font-extrabold text-slate-900">
                Dashboard biznesowy
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                Agregaty rozwoju marketplace oparte wyłącznie na danych
                biznesowych Supabase oraz dacie ostatniego logowania konta. Bez
                śledzenia odwiedzanych stron, cookies analitycznych i UTM.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Stan na: {formatWarsawDateTime(report.generatedAt)} (
                {BUSINESS_DASHBOARD_TIME_ZONE})
              </p>
            </div>

            <div
              className="inline-flex w-fit items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm"
              role="group"
              aria-label="Zakres czasu dla dynamiki rozwoju"
            >
              {ALLOWED_DASHBOARD_RANGES.map((days) => (
                <Link
                  key={days}
                  href={buildDashboardHref(days, sort)}
                  className={
                    rangeDays === days
                      ? "rounded-xl bg-[#1a5f3c] px-4 py-2 text-xs font-bold text-white no-underline"
                      : "rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 no-underline hover:bg-slate-100"
                  }
                >
                  {days} dni
                </Link>
              ))}
            </div>
          </div>

          {errorEntries.length > 0 ? (
            <div className="mb-8 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
              <p className="font-bold">
                Nie udało się pobrać części danych (błędne źródła nie są
                pokazywane jako zero):
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
                {errorEntries.map(([source, message]) => (
                  <li key={source}>
                    <span className="font-semibold">{source}:</span> {message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* A. Pozyskanie — bieżący stan */}
          <section className="mb-10">
            <div className="mb-4">
              <h2 className="text-xl font-extrabold text-slate-900">
                Pozyskanie — stan bieżący
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Konta użytkowników i profile firm są liczone oddzielnie
                (jedno konto może mieć więcej niż jedną firmę).
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <KpiCard
                label="Wszystkie konta"
                value={formatMetric(report.acquisition.totalAccounts)}
                error={Boolean(report.errors.profiles)}
              />
              <KpiCard
                label="Konta z firmą"
                value={formatMetric(report.acquisition.accountsWithCompany)}
                error={Boolean(report.errors.profiles || report.errors.companies)}
                accent
              />
              <KpiCard
                label="Konta bez firmy"
                value={formatMetric(report.acquisition.accountsWithoutCompany)}
                error={Boolean(report.errors.profiles || report.errors.companies)}
              />
              <KpiCard
                label="Udział kont z firmą"
                value={
                  report.acquisition.accountsWithCompanySharePct === null
                    ? report.errors.profiles || report.errors.companies
                      ? "Błąd"
                      : "—"
                    : `${report.acquisition.accountsWithCompanySharePct.toLocaleString("pl-PL")}%`
                }
                hint="Wskaźnik stanu (nie konwersja kohortowa)"
                error={Boolean(report.errors.profiles || report.errors.companies)}
              />
              <KpiCard
                label="Zarejestrowane firmy"
                value={formatMetric(report.acquisition.totalCompanies)}
                hint={
                  report.acquisition.multipleCompaniesPerAccountCount !== null &&
                  report.acquisition.multipleCompaniesPerAccountCount > 0
                    ? `Konta z >1 firmą: ${report.acquisition.multipleCompaniesPerAccountCount}`
                    : "Relacja sprawdzona: 1 konto może mieć wiele firm"
                }
                error={Boolean(report.errors.companies)}
              />
              <KpiCard
                label="Zweryfikowane firmy"
                value={formatMetric(report.acquisition.verifiedCompanies)}
                error={Boolean(report.errors.companies)}
                accent
              />
            </div>
          </section>

          {/* B. Marketplace — bieżący stan */}
          <section className="mb-10">
            <div className="mb-4">
              <h2 className="text-xl font-extrabold text-slate-900">
                Marketplace — stan bieżący
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Aktywne oferty (<code>status = active</code>), aktywne i
                niewygasłe zapytania produkcyjne, wysłane RFQ (
                <code>inquiries</code>) oraz zgłoszone zainteresowania.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Aktywne oferty"
                value={formatMetric(report.marketplace.activeOffers)}
                error={Boolean(report.errors.offers)}
                accent
              />
              <KpiCard
                label="Aktywne zapytania"
                value={formatMetric(report.marketplace.activeCapacityRequests)}
                hint="Status active i niewygasłe expires_at"
                error={Boolean(report.errors.capacityRequests)}
              />
              <KpiCard
                label="Wysłane RFQ"
                value={formatMetric(report.marketplace.sentRfqs)}
                hint="Łącznie rekordy inquiries"
                error={Boolean(report.errors.inquiries)}
              />
              <KpiCard
                label="Zgłoszone zainteresowania"
                value={formatMetric(report.marketplace.submittedInterests)}
                hint={
                  report.marketplace.activeInterests !== null
                    ? `W tym status new: ${report.marketplace.activeInterests}`
                    : undefined
                }
                error={Boolean(report.errors.interests)}
              />
            </div>
          </section>

          {/* C. Dynamika rozwoju — zdarzenia w wybranym okresie */}
          <section className="mb-10">
            <div className="mb-4">
              <h2 className="text-xl font-extrabold text-slate-900">
                Dynamika rozwoju — ostatnie {rangeDays} dni
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Zdarzenia utworzone od{" "}
                <strong>{formatWarsawDateTime(report.periodStartIso)}</strong> do{" "}
                <strong>{formatWarsawDateTime(report.periodEndIso)}</strong> (
                {BUSINESS_DASHBOARD_TIME_ZONE}).
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <KpiCard
                label="Nowe konta"
                value={formatMetric(report.growth.newAccounts)}
                error={Boolean(report.errors.profiles)}
              />
              <KpiCard
                label="Nowe firmy"
                value={formatMetric(report.growth.newCompanies)}
                error={Boolean(report.errors.companies)}
              />
              <KpiCard
                label="Nowe oferty"
                value={formatMetric(report.growth.newOffers)}
                error={Boolean(report.errors.offers)}
              />
              <KpiCard
                label="Nowe zapytania"
                value={formatMetric(report.growth.newCapacityRequests)}
                error={Boolean(report.errors.capacityRequests)}
              />
              <KpiCard
                label="Nowe RFQ"
                value={formatMetric(report.growth.newRfqs)}
                error={Boolean(report.errors.inquiries)}
              />
            </div>
          </section>

          {/* D. Geografia i dobrowolne źródła pozyskania */}
          <section className="mb-10 grid gap-6 lg:grid-cols-2">
            <div className="min-w-0 rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900">
                Firmy według kraju rejestracji
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Na podstawie pola <code>companies.country_code</code> (ISO-2).
              </p>
              {report.errors.companies ? (
                <p className="mt-4 text-sm text-red-700">
                  Błąd odczytu danych firm.
                </p>
              ) : (report.geography.byCountry ?? []).length === 0 ? (
                <p className="mt-4 text-sm text-slate-400">
                  Brak zarejestrowanych firm.
                </p>
              ) : (
                <ul className="mt-5 space-y-3">
                  {(report.geography.byCountry ?? []).map((item) => (
                    <li key={item.code}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-slate-800">
                          {item.label}{" "}
                          <span className="text-xs font-bold text-slate-400">
                            ({item.code})
                          </span>
                        </span>
                        <span className="font-bold text-slate-900">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#1a5f3c]"
                          style={{
                            width: `${Math.max(4, Math.round((item.count / maxCountryCount) * 100))}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="min-w-0 rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-slate-900">
                Dobrowolne deklaracje źródła pozyskania
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Pole <code>profiles.referral_source</code> („Skąd o nas
                wiesz?”). Bez UTM i bez śledzenia przeglądarki.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Z deklaracją
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-[#1a5f3c]">
                    {formatMetric(report.referrals.accountsWithReferral)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Bez deklaracji
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">
                    {formatMetric(report.referrals.accountsWithoutReferral)}
                  </p>
                </div>
              </div>

              {report.errors.profiles ? (
                <p className="mt-4 text-sm text-red-700">
                  Błąd odczytu deklaracji.
                </p>
              ) : (report.referrals.bySource ?? []).length === 0 ? (
                <p className="mt-5 text-sm text-slate-400">
                  Brak dobrowolnych deklaracji w bazie.
                </p>
              ) : (
                <ul className="mt-5 space-y-3">
                  {(report.referrals.bySource ?? []).map((item) => (
                    <li key={item.code}>
                      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                        <span className="font-semibold text-slate-800">
                          {item.label}
                        </span>
                        <span className="font-bold text-slate-900">
                          {item.count}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#1a5f3c]"
                          style={{
                            width: `${Math.max(4, Math.round((item.count / maxReferralCount) * 100))}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* E. Aktywność firm (logowanie powiązanego konta — NIE wizyta na stronie!) */}
          <section>
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  Aktywność firm (logowania powiązanych kont)
                </h2>
                <p className="mt-1 max-w-3xl text-sm text-slate-500">
                  Oparte wyłącznie na dacie ostatniego logowania powiązanego konta
                  (<code>auth.users.last_sign_in_at</code>), a nie na aktywności
                  konkretnego profilu firmy ani wizytach na stronie (pomiar ruchu
                  GA4 to osobny sprint BI.3). Widok nie zawiera adresów e-mail,
                  imion ani identyfikatorów użytkowników; nazwy jednoosobowych
                  działalności i daty logowań mogą jednak stanowić dane osobowe
                  (dostęp wyłącznie dla administratora).
                </p>
              </div>
              <div
                className="inline-flex w-fit flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1 shadow-sm"
                role="group"
                aria-label="Sortowanie firm według ostatniego logowania"
              >
                {sortOptions.map((opt) => (
                  <Link
                    key={opt.key}
                    href={buildDashboardHref(rangeDays, opt.key)}
                    className={
                      sort === opt.key
                        ? "rounded-xl bg-[#1a5f3c] px-3 py-1.5 text-xs font-bold text-white no-underline"
                        : "rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 no-underline hover:bg-slate-100"
                    }
                  >
                    {opt.label}
                  </Link>
                ))}
              </div>
            </div>

            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Aktywne konta (7 dni)"
                value={formatMetric(report.activity.activeAccounts7d)}
                hint="Wg last_sign_in_at"
                error={Boolean(report.errors.profiles || report.errors.authUsers)}
                accent
              />
              <KpiCard
                label="Aktywne konta (30 dni)"
                value={formatMetric(report.activity.activeAccounts30d)}
                hint="Logowanie w oknie 30 dni"
                error={Boolean(report.errors.profiles || report.errors.authUsers)}
              />
              <KpiCard
                label="Aktywne konta (90 dni)"
                value={formatMetric(report.activity.activeAccounts90d)}
                hint="Logowanie w oknie 90 dni"
                error={Boolean(report.errors.profiles || report.errors.authUsers)}
              />
              <KpiCard
                label="Konta bez profilu firmy"
                value={formatMetric(
                  report.activity.accountsWithoutCompanyProfile
                )}
                error={Boolean(report.errors.profiles || report.errors.companies)}
              />
              <KpiCard
                label="Konta z log. >30 dni temu"
                value={formatMetric(report.activity.accountsLoggedInOver30dAgo)}
                hint="Tylko z zapisaną datą logowania"
                error={Boolean(report.errors.profiles || report.errors.authUsers)}
              />
              <KpiCard
                label="Konta: nigdy / brak Auth"
                value={
                  report.activity.accountsNeverLoggedIn === null ||
                  report.activity.accountsMissingAuthRecord === null
                    ? "Błąd"
                    : `${report.activity.accountsNeverLoggedIn} / ${report.activity.accountsMissingAuthRecord}`
                }
                hint="Nigdy nie logowano / brak rekordu Auth"
                error={Boolean(report.errors.profiles || report.errors.authUsers)}
              />
              <KpiCard
                label="Firmy z log. >30 dni temu"
                value={formatMetric(report.activity.companiesLoggedInOver30dAgo)}
                hint="Właściciel logował się >30 dni temu"
                error={Boolean(report.errors.companies || report.errors.authUsers)}
              />
              <KpiCard
                label="Firmy: nigdy / brak Auth"
                value={
                  report.activity.companiesNeverLoggedIn === null ||
                  report.activity.companiesMissingAuthRecord === null
                    ? "Błąd"
                    : `${report.activity.companiesNeverLoggedIn} / ${report.activity.companiesMissingAuthRecord}`
                }
                hint="Nigdy nie logowano / brak rekordu Auth"
                error={Boolean(report.errors.companies || report.errors.authUsers)}
              />
            </div>

            <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-3.5">Firma</th>
                      <th className="px-4 py-3.5">Kraj rejestracji</th>
                      <th className="px-4 py-3.5">Ostatnie logowanie</th>
                      <th className="px-4 py-3.5">Dni od logowania</th>
                      <th className="px-4 py-3.5">Status logowania</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.errors.companies || report.errors.authUsers ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-sm text-red-700"
                        >
                          Nie udało się pobrać danych aktywności logowań firm.
                        </td>
                      </tr>
                    ) : (report.activity.companyRows ?? []).length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          Brak zarejestrowanych firm do wyświetlenia.
                        </td>
                      </tr>
                    ) : (
                      (report.activity.companyRows ?? []).map((row) => (
                        <tr
                          key={row.companyId}
                          className="hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/admin/firmy/${row.companyId}`}
                                className="font-semibold text-[#1a5f3c] no-underline hover:underline"
                              >
                                {row.companyName}
                              </Link>
                              {row.isVerified ? (
                                <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#1a5f3c]">
                                  Zweryfikowana
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                            {row.countryLabel}{" "}
                            <span className="font-bold text-slate-400">
                              ({row.countryCode})
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                            {row.loginState === "missing_auth_record"
                              ? "Brak rekordu Auth"
                              : row.loginState === "never_logged_in"
                                ? "Nigdy nie logowano"
                                : formatWarsawDateTime(row.lastSignInAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs font-bold text-slate-900">
                            {formatDaysSinceLogin(row.daysSinceLastLogin)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {row.loginState === "missing_auth_record" ? (
                              <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700">
                                Brak rekordu Auth
                              </span>
                            ) : row.loginState === "never_logged_in" ? (
                              <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
                                Nigdy nie logowano
                              </span>
                            ) : row.inactiveOver30d ? (
                              <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                                Ponad 30 dni
                              </span>
                            ) : (
                              <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-[#1a5f3c]">
                                Aktywna (&le;30 dni)
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </section>
      </main>
      <Footer />
    </>
  );
}
