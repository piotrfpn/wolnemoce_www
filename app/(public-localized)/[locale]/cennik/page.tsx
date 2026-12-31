import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PricingView from "@/components/views/PricingView";
import {
  isSupportedLocale,
  prefixedLocales,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { createPageMetadata } from "@/lib/seo";

type LocalePricingPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export function generateStaticParams() {
  return prefixedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params: paramsPromise }: LocalePricingPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  const locale = params.locale;
  const dictionary = getDictionary(locale);

  return createPageMetadata({
    title: dictionary.seo.pricing.title,
    description: dictionary.seo.pricing.description,
    path: "/cennik",
    locale,
  });
}

export default async function LocalizedPricingPage({
  params: paramsPromise,
}: LocalePricingPageProps) {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return <PricingView locale={params.locale as Locale} />;
}
