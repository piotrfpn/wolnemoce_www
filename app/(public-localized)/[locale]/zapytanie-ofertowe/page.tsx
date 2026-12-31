import { notFound } from "next/navigation";
import { isSupportedLocale } from "@/lib/i18n/config";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import RfqRequestPageView from "@/components/views/RfqRequestPageView";

type LocalizedRfqRequestPageProps = {
  params: Promise<{
    locale: string;
  }>;
  searchParams?: Promise<{
    oferta?: string | string[];
  }>;
};

export default async function LocalizedRfqRequestPage({
  params: paramsPromise,
  searchParams: searchParamsPromise,
}: LocalizedRfqRequestPageProps) {
  const params = await paramsPromise;
  const searchParams = await searchParamsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return (
    <>
      <Navbar locale={params.locale} />
      <main className="bg-white">
        <RfqRequestPageView
          locale={params.locale}
          oferta={searchParams?.oferta}
        />
      </main>
      <Footer locale={params.locale} />
    </>
  );
}
