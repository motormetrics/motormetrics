import { Skeleton } from "@heroui/react";
import { MdxLink } from "@web/app/(main)/(site)/blog/components/mdx-components";
import { GuideHead } from "@web/app/(main)/(site)/learn/[slug]/components/guide-head";
import { GuideTool } from "@web/app/(main)/(site)/learn/[slug]/components/guide-tool";
import {
  GUIDES,
  getAllGuideSlugs,
  getGuideBySlug,
} from "@web/app/(main)/(site)/learn/lib/guides";
import { Hairline, OverviewPage } from "@web/components/shared/overview";
import { RelatedLinks } from "@web/components/shared/page-layout";
import { StructuredData } from "@web/components/structured-data";
import { SITE_TITLE, SITE_URL } from "@web/config";
import { generateBreadcrumbSchema } from "@web/lib/metadata";
import { baseOpenGraph, baseTwitter } from "@web/lib/metadata/social";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { Suspense } from "react";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import type { Article, DefinedTerm, WithContext } from "schema-dts";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);

  if (!guide) {
    return { title: "Guide Not Found" };
  }

  const canonical = `/learn/${guide.slug}`;

  return {
    title: guide.title,
    description: guide.description,
    authors: [{ name: SITE_TITLE, url: SITE_URL }],
    creator: SITE_TITLE,
    publisher: SITE_TITLE,
    openGraph: {
      ...baseOpenGraph,
      title: guide.title,
      description: guide.description,
      type: "article",
      publishedTime: guide.lastUpdated,
      modifiedTime: guide.lastUpdated,
      authors: [SITE_TITLE],
      url: `${SITE_URL}${canonical}`,
    },
    twitter: {
      ...baseTwitter,
      title: guide.title,
      description: guide.description,
    },
    alternates: {
      canonical,
    },
  };
}

export async function generateStaticParams() {
  return getAllGuideSlugs().map((slug) => ({ slug }));
}

/**
 * The article body, held at the comp's 700px reading measure on the page's
 * left edge.
 *
 * `prose` carries the markdown; the modifiers pull its greys onto the site's
 * own tokens so the copy matches the type around it.
 */
async function GuideContent({
  slug,
  content,
}: {
  slug: string;
  content: string;
}) {
  "use cache";
  cacheLife("max");
  cacheTag(`learn:${slug}`);

  return (
    <article className="prose dark:prose-invert max-w-prose prose-headings:scroll-mt-24 prose-headings:font-bold prose-a:text-accent prose-headings:text-foreground prose-li:text-foreground prose-p:text-foreground prose-strong:text-foreground prose-td:text-foreground prose-th:text-muted prose-th:text-xs prose-p:leading-relaxed prose-headings:tracking-tight">
      <MDXRemote
        components={{ a: MdxLink }}
        source={content}
        options={{
          mdxOptions: {
            format: "md",
            remarkPlugins: [remarkGfm],
            rehypePlugins: [
              rehypeSlug,
              [
                rehypeAutolinkHeadings,
                {
                  behavior: "append",
                  properties: {
                    className: ["permalink"],
                  },
                },
              ],
            ],
          },
        }}
      />
    </article>
  );
}

/**
 * The shell every guide shares. Only `Guide` reads the slug, so the frame and
 * skeleton stay in the App Shell that Partial Prefetching serves for any link.
 */
export default function GuidePage({ params }: PageProps) {
  return (
    <OverviewPage className="mx-auto max-w-5xl gap-8 max-md:gap-6">
      <Suspense fallback={<GuideSkeleton />}>
        <Guide params={params} />
      </Suspense>
    </OverviewPage>
  );
}

/** Stands in for the guide head and body while the slug resolves. */
function GuideSkeleton() {
  return (
    <>
      <div className="flex max-w-prose flex-col gap-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-5 w-3/4" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-5/6" />
        <Skeleton className="h-6 w-4/6" />
      </div>
    </>
  );
}

async function Guide({ params }: PageProps) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);

  if (!guide) {
    notFound();
  }

  const articleSchema: WithContext<Article> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    datePublished: guide.lastUpdated,
    dateModified: guide.lastUpdated,
    url: `${SITE_URL}/learn/${guide.slug}`,
    mainEntityOfPage: `${SITE_URL}/learn/${guide.slug}`,
    inLanguage: "en-SG",
    author: {
      "@type": "Organization",
      name: SITE_TITLE,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_TITLE,
      url: SITE_URL,
    },
    articleSection: "Educational Guide",
    isPartOf: {
      "@type": "WebPage",
      name: "Learn",
      url: `${SITE_URL}/learn`,
    },
  };

  const definedTermSchema: WithContext<DefinedTerm> = {
    "@context": "https://schema.org",
    "@type": "DefinedTerm",
    name: guide.term,
    description: guide.excerpt,
    inDefinedTermSet: {
      "@type": "DefinedTermSet",
      name: "Singapore Automotive Terms",
      url: `${SITE_URL}/learn`,
    },
  };

  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Learn", path: "/learn" },
    { name: guide.term, path: `/learn/${guide.slug}` },
  ]);

  return (
    <>
      <StructuredData data={articleSchema} />
      <StructuredData data={definedTermSchema} />
      <StructuredData
        data={{ "@context": "https://schema.org", ...breadcrumbSchema }}
      />

      <GuideHead guide={guide} />

      <GuideTool guide={guide} />

      <Hairline />

      <GuideContent content={guide.content} slug={guide.slug} />

      {/* The guide ends as the data pages do: the pages carrying its live
          figures, then the guides it leans on, as one row of links. */}
      <RelatedLinks
        links={[
          ...guide.relatedLinks,
          ...GUIDES.filter(
            ({ slug, term }) =>
              slug !== guide.slug && guide.relatedTerms.includes(term),
          ).map(({ slug, term }) => ({
            href: `/learn/${slug}`,
            label: `Guide: ${term}`,
          })),
          { href: "/learn", label: "All guides" },
        ]}
      />
    </>
  );
}
