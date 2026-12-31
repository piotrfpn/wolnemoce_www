import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BlogDetailView, {
  generateBlogDetailMetadata,
} from "@/components/views/BlogDetailView";
import { isSupportedLocale } from "@/lib/i18n/config";

type LocalizedBlogArticlePageProps = {
  params: Promise<{
    locale: string;
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: LocalizedBlogArticlePageProps): Promise<Metadata> {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return generateBlogDetailMetadata({
    slug: params.slug,
    locale: params.locale,
  });
}

export default async function LocalizedBlogArticlePage({
  params: paramsPromise,
}: LocalizedBlogArticlePageProps) {
  const params = await paramsPromise;
  if (!isSupportedLocale(params.locale)) {
    notFound();
  }

  return <BlogDetailView slug={params.slug} locale={params.locale} />;
}
