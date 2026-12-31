import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ResetPasswordView from "@/components/views/ResetPasswordView";
import { isSupportedLocale, prefixedLocales } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";

type LocaleResetPasswordPageProps = {
  params: Promise<{
    locale: string;
  }>;
  searchParams?: Promise<{
    next?: string;
    return_to?: string;
  }>;
};

function getLocale(locale: string) {
  if (!isSupportedLocale(locale) || locale === "pl") {
    notFound();
  }

  return locale;
}

export function generateStaticParams() {
  return prefixedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params: paramsPromise,
}: LocaleResetPasswordPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const locale = getLocale(params.locale);
  const dictionary = getDictionary(locale);

  return {
    title: dictionary.auth.passwordRecovery.reset.title,
    description: dictionary.auth.passwordRecovery.reset.subtitle,
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function LocaleResetPasswordPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: LocaleResetPasswordPageProps) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  const locale = getLocale(params.locale);
  const redirectParamName =
    searchParams?.next !== undefined ? "next" : "return_to";

  return (
    <ResetPasswordView
      locale={locale}
      nextPath={searchParams?.next ?? searchParams?.return_to}
      redirectParamName={redirectParamName}
    />
  );
}
