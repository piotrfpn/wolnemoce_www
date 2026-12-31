import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HowItWorksView from "@/components/views/HowItWorksView";
import {
  isSupportedLocale,
  prefixedLocales,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { createPageMetadata } from "@/lib/seo";

type LocaleHowItWorksPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export function generateStaticParams() {
  return prefixedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params: paramsPromise }: LocaleHowItWorksPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  const dictionary = getDictionary(params.locale);

  return createPageMetadata({
    title: dictionary.seo.howItWorks.title,
    description: dictionary.seo.howItWorks.description,
    path: "/jak-to-dziala",
    locale: params.locale,
  });
}

export default async function LocalizedHowItWorksPage({
  params: paramsPromise,
}: LocaleHowItWorksPageProps) {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return <HowItWorksView locale={params.locale} />;
}
