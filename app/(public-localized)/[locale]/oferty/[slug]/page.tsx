import type { Metadata } from "next";
import { notFound } from "next/navigation";
import OfferDetailView, {
  generateOfferDetailMetadata,
} from "@/components/views/OfferDetailView";
import { isSupportedLocale } from "@/lib/i18n/config";

type LocalizedOfferDetailsPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: LocalizedOfferDetailsPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return generateOfferDetailMetadata({
    slug: params.slug,
    locale: params.locale,
  });
}

export default async function LocalizedOfferDetailsPage({
  params: paramsPromise,
}: LocalizedOfferDetailsPageProps) {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return <OfferDetailView slug={params.slug} locale={params.locale} />;
}
