import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AddOfferLinkClient from "@/components/AddOfferLinkClient";
import BlogCard, { type BlogCardArticle } from "@/components/BlogCard";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import StructuredData from "@/components/StructuredData";
import { parseBlogContent, type BlogImageSize } from "@/lib/blogContent";
import { getLocalizedPath, type Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/getDictionary";
import { getAbsoluteUrl, truncateSeoDescription } from "@/lib/seo";
import { createClient } from "@/lib/supabase/server";

type BlogDetailViewProps = {
  slug: string;
  locale: Locale;
};

type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  category: string | null;
  author_name: string | null;
  featured_image_path: string | null;
  featured_image_alt: string | null;
  tags: string[] | null;
  meta_title: string | null;
  meta_description: string | null;
  published_at: string | null;
  created_at: string | null;
};

const BLOG_IMAGE_FALLBACK = "/images/offers/automation.jpg";

function formatDate(value: string | null, locale: Locale) {
  if (!value) {
    return "Blog";
  }

  const dateLocales: Record<Locale, string> = {
    pl: "pl-PL",
    en: "en-US",
    de: "de-DE",
    uk: "uk-UA",
    es: "es-ES",
    fr: "fr-FR",
    zh: "zh-CN",
  };

  return new Intl.DateTimeFormat(dateLocales[locale], {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

async function getPublishedPost(slug: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("blog_posts")
    .select(
      "id, title, slug, excerpt, content, category, author_name, featured_image_path, featured_image_alt, tags, meta_title, meta_description, published_at, created_at"
    )
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (error || !data) {
    return null;
  }

  return data as BlogPost;
}

async function getSimilarPosts(currentPost: BlogPost) {
  const supabase = await createClient();
  const sameCategoryQuery = supabase
    .from("blog_posts")
    .select(
      "id, title, slug, excerpt, category, author_name, featured_image_path, featured_image_alt, tags, published_at, created_at"
    )
    .eq("status", "published")
    .neq("id", currentPost.id)
    .limit(2);

  const { data: sameCategory } = currentPost.category
    ? await sameCategoryQuery.eq("category", currentPost.category)
    : await sameCategoryQuery;

  const collected = (sameCategory ?? []) as BlogPost[];
  if (collected.length >= 2) {
    return collected.slice(0, 2);
  }

  const { data: otherPosts } = await supabase
    .from("blog_posts")
    .select(
      "id, title, slug, excerpt, category, author_name, featured_image_path, featured_image_alt, tags, published_at, created_at"
    )
    .eq("status", "published")
    .neq("id", currentPost.id)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(2);

  const byId = new Map<string, BlogPost>();
  [...collected, ...((otherPosts ?? []) as BlogPost[])].forEach((post) => {
    byId.set(post.id, post);
  });

  return Array.from(byId.values()).slice(0, 2);
}

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

function toBlogCardArticle(
  post: BlogPost,
  locale: Locale,
  supabase: ServerSupabaseClient
): BlogCardArticle {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    category: post.category,
    date: formatDate(post.published_at ?? post.created_at, locale),
    author: post.author_name,
    excerpt: post.excerpt,
    image: getBlogImageUrl(post.featured_image_path, supabase),
    imageAlt: post.featured_image_alt || post.title,
    tags: post.tags ?? [],
  };
}

function getBlogImageUrl(path: string | null, supabase: ServerSupabaseClient) {
  if (!path) {
    return BLOG_IMAGE_FALLBACK;
  }

  if (path.startsWith("/") || path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return supabase.storage.from("blog-images").getPublicUrl(path).data.publicUrl;
}

function getBlogDetailPath(slug: string, locale: Locale) {
  return getLocalizedPath(`/blog/${slug}`, locale);
}

function getBlogContentImageUrl(path: string, supabase: ServerSupabaseClient) {
  return supabase.storage.from("blog-images").getPublicUrl(path).data.publicUrl;
}

function getBlogContentImageFigureClass(size?: BlogImageSize) {
  const baseClass = "mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-2";

  if (!size) {
    return baseClass;
  }

  const sizeClasses: Record<BlogImageSize, string> = {
    small: "mx-auto max-w-sm",
    medium: "mx-auto max-w-xl",
    large: "mx-auto max-w-3xl",
    full: "w-full max-w-full",
  };

  return `${baseClass} ${sizeClasses[size]}`;
}

function renderContent(content: string, supabase: ServerSupabaseClient) {
  return parseBlogContent(content).map((block, index) => {
    if (block.type === "paragraph") {
      return (
        <p key={`paragraph-${index}`} className="mb-5">
          {block.text}
        </p>
      );
    }

    if (block.type === "image") {
      return (
        <figure key={`image-${index}`} className={getBlogContentImageFigureClass(block.size)}>
          <img
            src={getBlogContentImageUrl(block.path, supabase)}
            alt={block.alt || "Obraz w artykule"}
            className="h-auto w-full max-w-full rounded-xl object-cover"
          />
        </figure>
      );
    }

    return (
      <div key={`table-${index}`} className="mb-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="min-w-max w-full border-collapse text-left text-sm text-slate-700">
          <thead className="bg-slate-100 text-xs font-bold uppercase tracking-wide text-slate-600">
            <tr>
              {block.headers.map((header, headerIndex) => (
                <th key={`header-${headerIndex}`} scope="col" className="border-b border-slate-200 px-4 py-3">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={`row-${rowIndex}`} className="even:bg-slate-50/70">
                {row.map((cell, cellIndex) => (
                  <td key={`cell-${rowIndex}-${cellIndex}`} className="border-b border-slate-100 px-4 py-3 last:border-b-0">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  });
}

export async function generateBlogDetailMetadata({
  slug,
  locale,
}: BlogDetailViewProps): Promise<Metadata> {
  const t = getDictionary(locale).blogDetail;
  const post = await getPublishedPost(slug);
  const canonicalPath = getBlogDetailPath(slug, locale);

  if (!post) {
    return {
      title: t.notFoundTitle,
      description: t.notFoundDescription,
      alternates: {
        canonical: canonicalPath,
      },
    };
  }

  const socialTitle = post.meta_title || `${post.title} | Blog WolneMoce`;
  const title = socialTitle
    .replace(/\s*\|\s*(?:Blog\s+WolneMoce|WolneMoce\s+blog)$/i, "")
    .replace(/\s*\|\s*WolneMoce$/i, "");
  const description = truncateSeoDescription(
    post.meta_description || post.excerpt || post.content
  );
  const supabase = await createClient();
  const imageUrl = getAbsoluteUrl(getBlogImageUrl(post.featured_image_path, supabase));

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: socialTitle,
      description,
      url: canonicalPath,
      siteName: "WolneMoce",
      type: "article",
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: post.featured_image_alt || post.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [imageUrl],
    },
  };
}

export default async function BlogDetailView({
  slug,
  locale,
}: BlogDetailViewProps) {
  const t = getDictionary(locale).blogDetail;
  const post = await getPublishedPost(slug);

  if (!post) {
    notFound();
  }

  const similarPosts = await getSimilarPosts(post);
  const date = formatDate(post.published_at ?? post.created_at, locale);
  const supabase = await createClient();
  const imageUrl = getBlogImageUrl(post.featured_image_path, supabase);
  const imageAlt = post.featured_image_alt || post.title;
  const canonicalUrl = getAbsoluteUrl(getBlogDetailPath(post.slug, locale));
  const description = truncateSeoDescription(
    post.meta_description || post.excerpt || post.content
  );
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: post.title,
        description,
        image: getAbsoluteUrl(imageUrl),
        datePublished: post.published_at ?? post.created_at,
        author: {
          "@type": "Organization",
          name: post.author_name || "WolneMoce",
        },
        publisher: {
          "@type": "Organization",
          name: "WolneMoce",
        },
        mainEntityOfPage: canonicalUrl,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "WolneMoce",
            item: getAbsoluteUrl(getLocalizedPath("/", locale)),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: t.relatedArticles,
            item: getAbsoluteUrl(getLocalizedPath("/blog", locale)),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: post.title,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  return (
    <>
      <StructuredData data={jsonLd} />
      <Navbar locale={locale} />

      <main className="bg-white">
        <section className="relative overflow-hidden bg-gradient-to-br from-[#0d3d26] via-[#1a5f3c] to-[#2d8a5e] px-6 pb-16 pt-36 text-white md:pb-20">
          <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(circle_at_20%_50%,white_2px,transparent_2px),radial-gradient(circle_at_80%_20%,white_1px,transparent_1px),radial-gradient(circle_at_40%_80%,white_1.5px,transparent_1.5px)] [background-size:60px_60px,40px_40px,80px_80px]" />

          <div className="relative z-10 mx-auto max-w-[980px] min-w-0">
            <div className="mb-6 flex flex-col items-start gap-4 md:mb-8">
              <Link
                href={getLocalizedPath("/blog", locale)}
                className="inline-flex items-center gap-2 text-sm font-semibold text-white/80 no-underline transition hover:text-white"
              >
                <i className="fas fa-arrow-left text-xs"></i>
                {t.backToBlog}
              </Link>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium backdrop-blur">
                <i className="fas fa-newspaper text-[#fbbf24] text-[10px]"></i>
                {post.category ?? t.categoryFallback}
              </div>
            </div>

            <h1 className="text-3xl font-black leading-tight tracking-[-1px] md:text-5xl">
              {post.title}
            </h1>

            <div className="mt-6 flex flex-col gap-3 text-sm font-semibold text-white/85 sm:flex-row sm:flex-wrap sm:items-center">
              <span className="inline-flex items-center gap-2">
                <i className="fas fa-calendar text-[#fbbf24]"></i>
                {date}
              </span>
              <span className="inline-flex items-center gap-2">
                <i className="fas fa-user text-[#fbbf24]"></i>
                {post.author_name ?? "WolneMoce"}
              </span>
            </div>

            {post.tags && post.tags.length > 0 ? (
              <div className="mt-6 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-white/20 bg-white/15 px-3 py-1 text-xs font-bold text-white/85"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <section className="mx-auto max-w-[1100px] min-w-0 px-6 py-12 md:py-16">
          <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white p-3 shadow-xl">
            <img
              src={imageUrl}
              alt={imageAlt}
              className="h-[240px] w-full max-w-full rounded-[18px] object-cover md:h-[420px]"
            />
          </div>
        </section>

        <article className="mx-auto max-w-[860px] min-w-0 px-6 pb-16">
          <div className="max-w-none text-base leading-8 text-slate-600">
            {renderContent(post.content, supabase)}
          </div>
        </article>

        <section className="bg-slate-50 px-6 py-16">
          <div className="mx-auto max-w-[1400px]">
            <div className="section-header fade-in visible">
              <div className="section-label">{t.relatedArticles}</div>
              <h2 className="section-title">{t.readNext}</h2>
              <p className="section-desc">
                {t.relatedDescription}
              </p>
            </div>

            {similarPosts.length > 0 ? (
              <div className="grid min-w-0 gap-6 md:grid-cols-2">
                {similarPosts.map((similarPost) => (
                  <BlogCard
                    key={similarPost.id}
                    article={toBlogCardArticle(similarPost, locale, supabase)}
                    locale={locale}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="mx-auto max-w-[1400px] rounded-[24px] bg-gradient-to-br from-[#0d3d26] to-[#1a5f3c] p-8 text-center text-white md:p-12">
            <h2 className="text-3xl font-extrabold md:text-4xl">
              {t.ctaTitle}
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-white/80">
              {t.ctaDescription}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link href={getLocalizedPath("/oferty", locale)} className="btn btn-accent">
                {t.browseOffers}
              </Link>
              <AddOfferLinkClient locale={locale} className="btn btn-outline bg-white text-[#1a5f3c]">
                {t.addOffer}
              </AddOfferLinkClient>
            </div>
          </div>
        </section>
      </main>

      <Footer locale={locale} />
    </>
  );
}
