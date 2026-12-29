import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Footer from "@/components/Footer";
import PanelNavbar from "@/components/PanelNavbar";
import {
  fetchAdminActivityReport,
  type ActivityRange,
} from "@/lib/admin/activityReport";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Ruch i aktywność firm | Panel admina",
  description:
    "Podgląd aktywności zalogowanych firm, wyświetleń ofert, krajów i lejka konwersji.",
};

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams?: {
    range?: string | string[];
  };
};

function parseRange(raw: string | string[] | undefined): ActivityRange {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === "1d" || val === "30d") return val;
  return "7d";
}

function formatDateTime(value: string) {
  try {
    return new Intl.DateTimeFormat("pl-PL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function formatDeviceLabel(device: string) {
  if (device === "mobile") return "Telefon";
  if (device === "tablet") return "Tablet";
  return "Komputer";
}

function formatPercent(part: number, total: number) {
  if (!total || total <= 0) return "0%";
  return `${Math.round((part / total) * 100)}%`;
}

export default async function AdminActivityPage({ searchParams }: PageProps) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/logowanie");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    redirect("/panel");
  }

  const range = parseRange(searchParams?.range);
  const report = await fetchAdminActivityReport(range);

  const rangeOptions: Array<{ key: ActivityRange; label: string }> = [
    { key: "1d", label: "Ostatnie 24h" },
    { key: "7d", label: "7 dni" },
    { key: "30d", label: "30 dni" },
  ];

  return (
    <>
      <PanelNavbar />
      <main className="min-h-screen bg-slate-50 pt-[72px]">
        <section className="mx-auto max-w-[1400px] px-6 py-12 md:py-16">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <Link
                href="/admin"
                className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-[#1a5f3c] no-underline hover:underline"
              >
                <i className="fas fa-arrow-left"></i>
                Powrót do panelu admina
              </Link>
              <h1 className="text-3xl font-extrabold text-slate-900">
                Ruch na stronie i aktywność firm
              </h1>
              <p className="mt-2 max-w-3xl text-sm text-slate-500">
                Podgląd zalogowanych firm (kto co oglądał), najpopularniejszych
                ofert i krajów oraz lejka konwersji. Boty i wizyty adminów są
                automatycznie odfiltrowane.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              {rangeOptions.map((opt) => (
                <Link
                  key={opt.key}
                  href={`/admin/aktywnosc?range=${opt.key}`}
                  className={
                    range === opt.key
                      ? "rounded-xl bg-[#1a5f3c] px-4 py-2 text-xs font-bold text-white no-underline"
                      : "rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 no-underline hover:bg-slate-100"
                  }
                >
                  {opt.label}
                </Link>
              ))}
            </div>
          </div>

          {report.migrationMissing ? (
            <div className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
              <p className="font-bold">
                Wymagana migracja bazy danych: 00044_page_visits_analytics.sql
              </p>
              <p className="mt-1">
                Uruchom plik{" "}
                <code>supabase/migrations/00044_page_visits_analytics.sql</code>{" "}
                w Supabase SQL Editor, aby rozpocząć zliczanie wizyt i
                aktywności zalogowanych firm.
              </p>
            </div>
          ) : null}

          {/* PRIORYTET 1: Zalogowane firmy i gorące sygnały sprzedażowe */}
          <section className="mb-10">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  1. Aktywność zalogowanych użytkowników i firm
                </h2>
                <p className="text-xs text-slate-500">
                  Kto był ostatnio na portalu, co oglądał i gdzie warto się
                  odezwać.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
                  <i className="fas fa-fire text-amber-600"></i>
                  Oglądali cennik (lead PRO): {report.hotPricingLeadsCount}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-900">
                  <i className="fas fa-bolt text-blue-600"></i>
                  Utknęli przed 1. ofertą: {report.stalledOfferUsersCount}
                </span>
              </div>
            </div>

            <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-500">
                      <th className="px-4 py-3.5">Ostatnia wizyta</th>
                      <th className="px-4 py-3.5">Użytkownik</th>
                      <th className="px-4 py-3.5">Firma / Plan</th>
                      <th className="px-4 py-3.5">Sygnał sprzedażowy</th>
                      <th className="px-4 py-3.5">Odsłony / Kraj</th>
                      <th className="px-4 py-3.5">Ostatnio oglądane podstrony</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.loggedInUsers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          Brak zarejestrowanej aktywności zalogowanych firm w
                          wybranym okresie.
                        </td>
                      </tr>
                    ) : (
                      report.loggedInUsers.map((item) => (
                        <tr key={item.userId} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                            {formatDateTime(item.lastSeenAt)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">
                              {item.fullName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {item.email}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {item.companyId ? (
                              <Link
                                href={`/admin/firmy/${item.companyId}`}
                                className="font-semibold text-[#1a5f3c] no-underline hover:underline"
                              >
                                {item.companyName || "Firma"}
                              </Link>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Brak profilu firmy
                              </span>
                            )}
                            <div className="text-[11px] font-semibold uppercase text-slate-400">
                              {item.companyPlan || "free"} · ofert:{" "}
                              {item.offersCount}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {item.visitedPricing ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                                  🔥 Oglądał cennik
                                </span>
                              ) : null}
                              {item.stalledAtNewOffer ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-900">
                                  ⚡ Bez 1. oferty
                                </span>
                              ) : null}
                              {!item.visitedPricing && !item.stalledAtNewOffer ? (
                                <span className="text-xs text-slate-400">—</span>
                              ) : null}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                            <strong>{item.pageViews}</strong> odsł.
                            {item.country ? ` · ${item.country}` : ""}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1.5">
                              {item.recentPaths.map((p) => (
                                <span
                                  key={p}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                                >
                                  {p}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* PRIORYTET 2: Najpopularniejsze oferty, podstrony, kraje i źródła */}
          <section className="mb-10">
            <h2 className="mb-4 text-xl font-extrabold text-slate-900">
              2. Wyświetlenia ofert, podstron i kraje odwiedzających
            </h2>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
                  Najczęściej oglądane oferty
                </h3>
                {report.topOffers.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    Brak wyświetleń pojedynczych ofert w tym okresie.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {report.topOffers.map((item) => (
                      <div
                        key={item.path}
                        className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <Link
                          href={item.path}
                          target="_blank"
                          className="truncate font-semibold text-[#1a5f3c] no-underline hover:underline"
                        >
                          {item.path}
                        </Link>
                        <span className="shrink-0 font-bold text-slate-700">
                          {item.views} odsł. ({item.uniqueSessions} sesji)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
                  Najpopularniejsze podstrony
                </h3>
                {report.topPages.length === 0 ? (
                  <p className="text-sm text-slate-400">
                    Brak danych o odsłonach w tym okresie.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {report.topPages.map((item) => (
                      <div
                        key={item.path}
                        className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <span className="truncate font-mono font-semibold text-slate-800">
                          {item.path}
                        </span>
                        <span className="shrink-0 font-bold text-slate-700">
                          {item.views} odsł. ({item.uniqueSessions} sesji)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 grid gap-6 md:grid-cols-3">
              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
                  Kraje odwiedzających
                </h3>
                <div className="flex flex-wrap gap-2">
                  {report.byCountry.length === 0 ? (
                    <span className="text-sm text-slate-400">Brak danych</span>
                  ) : (
                    report.byCountry.map((item) => (
                      <span
                        key={item.label}
                        className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-[#1a5f3c]"
                      >
                        <span>{item.label}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-800">
                          {item.count}
                        </span>
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
                  Urządzenia
                </h3>
                <div className="flex flex-wrap gap-2">
                  {report.byDevice.length === 0 ? (
                    <span className="text-sm text-slate-400">Brak danych</span>
                  ) : (
                    report.byDevice.map((item) => (
                      <span
                        key={item.label}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700"
                      >
                        <span>{formatDeviceLabel(item.label)}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-800">
                          {item.count} ({formatPercent(item.count, report.funnel.totalViews)})
                        </span>
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-slate-500">
                  Źródła wejść (UTM / Referrer)
                </h3>
                <div className="flex flex-wrap gap-2">
                  {report.bySource.length === 0 ? (
                    <span className="text-sm text-slate-400">Brak danych</span>
                  ) : (
                    report.bySource.map((item) => (
                      <span
                        key={item.label}
                        className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700"
                      >
                        <span>{item.label}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-800">
                          {item.count}
                        </span>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* PRIORYTET 3: Lejek konwersji */}
          <section>
            <h2 className="mb-4 text-xl font-extrabold text-slate-900">
              3. Lejek konwersji (wybrany okres)
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Odsłony stron
                </p>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {report.funnel.totalViews}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Unikalne sesje: {report.funnel.uniqueSessions}
                </p>
              </div>

              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Aktywni zalogowani
                </p>
                <p className="mt-2 text-3xl font-extrabold text-slate-900">
                  {report.funnel.loggedInActiveUsers}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Zalogowanych firm / kont
                </p>
              </div>

              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Nowe rejestracje
                </p>
                <p className="mt-2 text-3xl font-extrabold text-[#1a5f3c]">
                  {report.funnel.newAccounts}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Konwersja z sesji:{" "}
                  {formatPercent(
                    report.funnel.newAccounts,
                    report.funnel.uniqueSessions
                  )}
                </p>
              </div>

              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Nowe profile firm
                </p>
                <p className="mt-2 text-3xl font-extrabold text-[#1a5f3c]">
                  {report.funnel.newCompanies}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Z rejestracji:{" "}
                  {formatPercent(
                    report.funnel.newCompanies,
                    report.funnel.newAccounts
                  )}
                </p>
              </div>

              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Nowe oferty
                </p>
                <p className="mt-2 text-3xl font-extrabold text-[#1a5f3c]">
                  {report.funnel.newOffers}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Z nowych firm:{" "}
                  {formatPercent(
                    report.funnel.newOffers,
                    report.funnel.newCompanies
                  )}
                </p>
              </div>
            </div>
          </section>
        </section>
      </main>
      <Footer />
    </>
  );
}
