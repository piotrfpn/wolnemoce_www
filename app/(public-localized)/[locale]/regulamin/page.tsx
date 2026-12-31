import type { Metadata } from "next";
import { notFound } from "next/navigation";
import TermsDocumentView from "@/components/views/TermsDocumentView";
import { isSupportedLocale, prefixedLocales } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { createPageMetadata } from "@/lib/seo";

type LocaleLegalPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

function getLocale(locale: string) {
  if (!isSupportedLocale(locale)) {
    notFound();
  }

  return locale;
}

export function generateStaticParams() {
  return prefixedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params: paramsPromise }: LocaleLegalPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const locale = getLocale(params.locale);
  const dictionary = getDictionary(locale);

  return createPageMetadata({
    title: dictionary.legal.terms.title,
    description: dictionary.legal.terms.description,
    path: "/regulamin",
    locale,
  });
}

export default async function LocaleTermsPage({ params: paramsPromise }: LocaleLegalPageProps) {
  const params = await paramsPromise;
  const locale = getLocale(params.locale);

  return <TermsDocumentView locale={locale} />;
}
