import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CapacityRequestDetailView, {
  generateCapacityRequestMetadata,
} from "@/components/views/CapacityRequestDetailView";
import { isSupportedLocale } from "@/lib/i18n/config";

type LocalizedCapacityRequestDetailsPageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: LocalizedCapacityRequestDetailsPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return generateCapacityRequestMetadata({
    slug: params.slug,
    locale: params.locale,
  });
}

export default async function LocalizedCapacityRequestDetailsPage({
  params: paramsPromise,
}: LocalizedCapacityRequestDetailsPageProps) {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return (
    <CapacityRequestDetailView
      slug={params.slug}
      locale={params.locale}
    />
  );
}
