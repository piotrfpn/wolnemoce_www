import type { Metadata } from "next";
import BlogDetailView, {
  generateBlogDetailMetadata,
} from "@/components/views/BlogDetailView";

type BlogArticlePageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params: paramsPromise,
}: BlogArticlePageProps): Promise<Metadata> {
  const params = await paramsPromise;
  return generateBlogDetailMetadata({ slug: params.slug, locale: "pl" });
}

export default async function BlogArticlePage({ params: paramsPromise }: BlogArticlePageProps) {
  const params = await paramsPromise;
  return <BlogDetailView slug={params.slug} locale="pl" />;
}
