import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CompanyDetailView, {
  generateCompanyDetailMetadata,
} from "@/components/views/CompanyDetailView";
import { isSupportedLocale } from "@/lib/i18n/config";

type LocalizedCompanyProfilePageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: LocalizedCompanyProfilePageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return generateCompanyDetailMetadata({
    slug: params.slug,
    locale: params.locale,
  });
}

export default async function LocalizedCompanyProfilePage({
  params: paramsPromise,
}: LocalizedCompanyProfilePageProps) {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return <CompanyDetailView slug={params.slug} locale={params.locale} />;
}
