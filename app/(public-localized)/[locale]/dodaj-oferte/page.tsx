import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  getLocalizedPath,
  isSupportedLocale,
  supportedLocales,
  type Locale,
} from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { createClient } from "@/lib/supabase/server";

type LocaleAddOfferPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: LocaleAddOfferPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  const dictionary = getDictionary(params.locale);

  return {
    title: dictionary.addOfferPage.seoTitle,
    description: dictionary.addOfferPage.seoDescription,
    alternates: {
      languages: Object.fromEntries(
        supportedLocales.map((locale) => [
          locale,
          getLocalizedPath("/dodaj-oferte", locale),
        ])
      ),
    },
  };
}

export default async function LocalizedAddOfferPage({
  params: paramsPromise,
}: LocaleAddOfferPageProps) {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/panel/oferty/nowa");
  }

  const loginHref = `${getLocalizedPath(
    "/logowanie",
    params.locale as Locale
  )}?next=${encodeURIComponent("/panel/oferty/nowa")}`;
  redirect(loginHref);
}
