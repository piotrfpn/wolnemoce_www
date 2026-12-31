import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ContactView from "@/components/views/ContactView";
import {
  isSupportedLocale,
  prefixedLocales,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { createPageMetadata } from "@/lib/seo";

type LocaleContactPageProps = {
  params: Promise<{
    locale: string;
  }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export function generateStaticParams() {
  return prefixedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params: paramsPromise }: LocaleContactPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  const dictionary = getDictionary(params.locale);

  return createPageMetadata({
    title: dictionary.seo.contact.title,
    description: dictionary.seo.contact.description,
    path: "/kontakt",
    locale: params.locale,
  });
}

export default async function LocalizedContactPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: LocaleContactPageProps) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return <ContactView searchParams={searchParams} locale={params.locale} />;
}
