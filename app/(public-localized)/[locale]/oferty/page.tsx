import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OffersListView from "@/components/views/OffersListView";
import { isSupportedLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { createPageMetadata } from "@/lib/seo";

type LocaleOffersPageProps = {
  params: Promise<{
    locale: string;
  }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params: paramsPromise }: LocaleOffersPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  const dictionary = getDictionary(params.locale);

  return createPageMetadata({
    title: dictionary.seo.offers.title,
    description: dictionary.seo.offers.description,
    path: "/oferty",
    locale: params.locale,
  });
}

export default async function LocalizedOffersPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: LocaleOffersPageProps) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return <OffersListView searchParams={searchParams} locale={params.locale} />;
}
