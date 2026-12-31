import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Footer from "@/components/Footer";
import PanelNavbar from "@/components/PanelNavbar";
import { createClient } from "@/lib/supabase/server";
import { getOfferLimitDisplay, canCreateOffer } from "@/lib/planEntitlements";
import OfferActionsClient from "./OfferActionsClient";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { getPanelLocale } from "@/lib/i18n/panelLocale";

export const metadata: Metadata = {
  title: "Moje oferty",
  description: "Zarządzaj ofertami swojej firmy w panelu WolneMoce.",
};

type OfferStatus = "draft" | "pending" | "active" | "rejected" | "archived";

export const dynamic = "force-dynamic";



const statusDescriptions: Record<OfferStatus, string> = {
  draft: "Oferta robocza. Nie jest widoczna publicznie.",
  pending: "Oferta czeka na akceptację administratora.",
  active: "Oferta jest widoczna publicznie.",
  rejected: "Oferta wymaga poprawek lub kontaktu z administracją.",
  archived: "Oferta nie jest widoczna publicznie.",
};

const statusIcons: Record<OfferStatus, string> = {
  draft: "fas fa-pen-ruler",
  pending: "fas fa-clock",
  active: "fas fa-circle-check",
  rejected: "fas fa-triangle-exclamation",
  archived: "fas fa-box-archive",
};

const statusClasses: Record<OfferStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  pending: "bg-amber-50 text-amber-700",
  active: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  archived: "bg-slate-100 text-slate-700",
};

function normalizeOfferStatus(value: string | null): OfferStatus {
  if (
    value === "draft" ||
    value === "pending" ||
    value === "active" ||
    value === "rejected" ||
    value === "archived"
  ) {
    return value;
  }

  return "pending";
}

function formatDate(value: string | null) {
  if (!value) {
    return "Brak daty";
  }

  return new Intl.DateTimeFormat("pl-PL", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export default async function PanelOffersPage({
  searchParams: searchParamsPromise,
}: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const searchParams = await searchParamsPromise;
  const locale = await getPanelLocale();
  const dictionary = getDictionary(locale);
  const t = dictionary.panel.offers;
  const tc = dictionary.panel.common;

  const statusLabels: Record<OfferStatus, string> = {
    draft: t.statusDraft,
    pending: t.statusPending,
    active: t.statusActive,
    rejected: t.statusRejected,
    archived: t.statusArchived,
  };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/logowanie");
  }

  const { data: company } = await supabase
    .from("companies")
    .select("id, name, industry, service_types, plan, custom_active_pending_offer_limit, plan_config(*)")
    .eq("user_id", user.id)
    .maybeSingle();

  const { data: offers } = company
    ? await supabase
        .from("offers")
        .select(
          "id, title, branch, service_type, power_available, min_order, lead_time, status, created_at"
        )
        .eq("company_id", company.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  let currentActivePendingCount = 0;
  if (offers) {
    currentActivePendingCount = offers.filter(
      (o) => o.status === "active" || o.status === "pending"
    ).length;
  }

  const plan = company?.plan ?? "free";
  const planConfigObj = Array.isArray(company?.plan_config)
    ? company.plan_config[0]
    : company?.plan_config;
  const planLimit = planConfigObj?.max_active_pending_offers;

  const { limit, isUnlimited, source } = getOfferLimitDisplay({
    plan,
    customLimit: company?.custom_active_pending_offer_limit,
    planLimit,
    activePendingCount: currentActivePendingCount
  });

  const canAdd = canCreateOffer(
    plan,
    company?.custom_active_pending_offer_limit,
    currentActivePendingCount,
    planLimit
  );

  return (
    <>
      <PanelNavbar />
      <main className="bg-slate-50 pt-[128px]">
        <section className="mx-auto max-w-[1200px] px-6 py-16">
          {searchParams?.draft_saved === "1" ? (
            <div className="mb-8 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Oferta została zapisana jako szkic. Nie została wysłana do moderacji.
            </div>
          ) : null}
          {searchParams?.pending_saved === "1" ? (
            <div className="mb-8 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Oferta została wysłana do moderacji.
            </div>
          ) : null}

          <div className="mb-8 flex min-w-0 flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <p className="mb-2 text-sm font-bold uppercase tracking-wide text-[#1a5f3c]">
                {dictionary.panel.dashboard.title}
              </p>
              <h1 className="text-3xl font-extrabold text-slate-900">
                {t.title}
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {t.subtitle}
              </p>
              
              {company && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm inline-flex items-center gap-3">
                  <i className="fas fa-gauge-high text-slate-400"></i>
                  {isUnlimited ? (
                    <span>{t.noGlobalLimit}</span>
                  ) : (
                    <span>
                      {currentActivePendingCount} / {limit} {t.limitUsed}
                      {source === "custom" ? ` (${t.individualLimit})` : ` (${t.planLimit})`}
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/panel" className="btn btn-outline">
                {t.backToPanel}
              </Link>
              {company ? (
                canAdd ? (
                  <Link href="/panel/oferty/nowa" className="btn btn-primary">
                    {t.addOffer}
                  </Link>
                ) : (
                  <button className="btn btn-primary opacity-50 cursor-not-allowed" disabled title={t.limitReached}>
                    {t.addOffer}
                  </button>
                )
              ) : null}
            </div>
          </div>

          {!company ? (
            <div className="rounded-[24px] border border-amber-200 bg-amber-50 p-6 shadow-sm md:p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#1a5f3c]">
                <i className="fas fa-building"></i>
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                Najpierw uzupełnij profil firmy.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                Oferty są powiązane z firmą, dlatego przed dodaniem pierwszej
                oferty uzupełnij dane rejestrowe, branżę i rodzaje usług.
              </p>
              <Link href="/panel/profil" className="mt-6 btn btn-primary">
                Uzupełnij profil firmy
              </Link>
            </div>
          ) : offers && offers.length > 0 ? (
            <div className="grid min-w-0 gap-5">
              {offers.map((offer) => {
                const status = normalizeOfferStatus(offer.status);

                return (
                  <article
                    key={offer.id}
                    className="min-w-0 rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm"
                  >
                    <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold ${statusClasses[status]}`}
                          >
                            <i className={statusIcons[status]}></i>
                            {statusLabels[status]}
                          </span>
                          <span className="text-xs font-semibold text-slate-400">
                            Utworzono: {formatDate(offer.created_at)}
                          </span>
                        </div>
                        <h2 className="text-xl font-extrabold text-slate-900">
                          {offer.title}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          {offer.branch} · {offer.service_type}
                        </p>
                        <p className="mt-3 max-w-2xl rounded-xl bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
                          {statusDescriptions[status]}
                        </p>
                        <div className="mt-5 grid min-w-0 gap-3 text-sm text-slate-600 md:grid-cols-3">
                          <p className="min-w-0">
                            <strong className="block text-slate-900">
                              Dostępna moc
                            </strong>
                            {offer.power_available ?? "Nie podano"}
                          </p>
                          <p className="min-w-0">
                            <strong className="block text-slate-900">
                              Minimalne zamówienie
                            </strong>
                            {offer.min_order ?? "Nie podano"}
                          </p>
                          <p className="min-w-0">
                            <strong className="block text-slate-900">
                              Termin realizacji
                            </strong>
                            {offer.lead_time ?? "Nie podano"}
                          </p>
                        </div>
                      </div>

                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row lg:flex-col">
                        <Link
                          href={`/panel/oferty/${offer.id}/edytuj`}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1a5f3c] px-4 py-2.5 text-sm font-bold text-white no-underline transition hover:bg-[#164f32] sm:w-auto"
                        >
                          <i className="fas fa-pen"></i>
                          {t.editOffer}
                        </Link>
                        <OfferActionsClient
                          offerId={offer.id}
                          status={offer.status}
                          dict={tc}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[24px] border border-slate-200 bg-white p-6 text-center shadow-sm md:p-8">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1a5f3c]/10 text-[#1a5f3c]">
                <i className="fas fa-list-check text-xl"></i>
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                {t.emptyTitle}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-500">
                {t.emptyDescription}
              </p>
              <Link href="/panel/oferty/nowa" className="mt-6 btn btn-primary">
                {t.addOffer}
              </Link>
            </div>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
