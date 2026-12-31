import { notFound, redirect } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n/config";

type LocalePanelRedirectPageProps = {
  params: Promise<{
    locale: string;
    segments?: string[];
  }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function getQueryString(
  searchParams?: Awaited<LocalePanelRedirectPageProps["searchParams"]>
) {
  if (!searchParams) {
    return "";
  }

  const params = new URLSearchParams();

  Object.entries(searchParams).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, item));
      return;
    }

    if (typeof value === "string") {
      params.set(key, value);
    }
  });

  const query = params.toString();

  return query ? `?${query}` : "";
}

export default async function LocalePanelRedirectPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: LocalePanelRedirectPageProps) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  if (!isSupportedLocale(params.locale) || params.locale === "pl") {
    notFound();
  }

  const nestedPath = params.segments?.length
    ? `/${params.segments.map(encodeURIComponent).join("/")}`
    : "";

  redirect(`/panel${nestedPath}${getQueryString(searchParams)}`);
}
