import type { Metadata } from "next";
import OfferDetailView, {
  generateOfferDetailMetadata,
} from "@/components/views/OfferDetailView";

type OfferDetailsPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: OfferDetailsPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  return generateOfferDetailMetadata({ slug: params.slug, locale: "pl" });
}

export default async function OfferDetailsPage({ params: paramsPromise }: OfferDetailsPageProps) {
  const params = await paramsPromise;
  return <OfferDetailView slug={params.slug} locale="pl" />;
}
