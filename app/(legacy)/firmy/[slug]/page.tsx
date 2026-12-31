import type { Metadata } from "next";
import CompanyDetailView, {
  generateCompanyDetailMetadata,
} from "@/components/views/CompanyDetailView";

type CompanyProfilePageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: CompanyProfilePageProps): Promise<Metadata> {
  const params = await paramsPromise;
  return generateCompanyDetailMetadata({ slug: params.slug, locale: "pl" });
}

export default async function CompanyProfilePage({ params: paramsPromise }: CompanyProfilePageProps) {
  const params = await paramsPromise;
  return <CompanyDetailView slug={params.slug} locale="pl" />;
}
