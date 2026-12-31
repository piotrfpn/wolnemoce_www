import type { Metadata } from "next";
import CapacityRequestDetailView, {
  generateCapacityRequestMetadata,
} from "@/components/views/CapacityRequestDetailView";

type CapacityRequestDetailsPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: CapacityRequestDetailsPageProps): Promise<Metadata> {
  const params = await paramsPromise;
  return generateCapacityRequestMetadata({
    slug: params.slug,
    locale: "pl",
  });
}

export default async function CapacityRequestDetailsPage({
  params: paramsPromise,
}: CapacityRequestDetailsPageProps) {
  const params = await paramsPromise;
  return (
    <CapacityRequestDetailView
      slug={params.slug}
      locale="pl"
    />
  );
}
