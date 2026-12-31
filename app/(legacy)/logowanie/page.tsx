import type { Metadata } from "next";
import LoginView from "@/components/views/LoginView";
import { getDictionary } from "@/lib/i18n/getDictionary";

const dictionary = getDictionary("pl");

export const metadata: Metadata = {
  title: dictionary.auth.login.title,
  description: dictionary.auth.login.subtitle,
};

type LoginPageProps = {
  searchParams?: Promise<{
    error?: string;
    next?: string;
    return_to?: string;
  }>;
};

export default async function LoginPage({ searchParams: searchParamsPromise }: LoginPageProps) {
  const searchParams = await searchParamsPromise;
  const redirectParamName =
    searchParams?.next !== undefined ? "next" : "return_to";

  return (
    <LoginView
      locale="pl"
      nextPath={searchParams?.next ?? searchParams?.return_to}
      oauthError={searchParams?.error === "oauth"}
      redirectParamName={redirectParamName}
    />
  );
}
