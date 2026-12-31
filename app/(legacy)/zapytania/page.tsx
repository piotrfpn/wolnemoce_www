import type { Metadata } from "next";
import CapacityRequestsListView from "@/components/views/CapacityRequestsListView";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { createPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  const dictionary = getDictionary("pl");

  return createPageMetadata({
    title: dictionary.publicCapacityRequests.seo.title,
    description: dictionary.publicCapacityRequests.seo.description,
    path: "/zapytania",
    locale: "pl",
  });
}

type CapacityRequestsPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CapacityRequestsPage({
  searchParams: searchParamsPromise,
}: CapacityRequestsPageProps) {
  const searchParams = await searchParamsPromise;
  return (
    <CapacityRequestsListView
      locale="pl"
      searchParams={searchParams}
    />
  );
}
