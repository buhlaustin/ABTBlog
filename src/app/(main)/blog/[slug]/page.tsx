import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCallButton } from "@/components/book-call-button";
import { JsonLd } from "@/components/json-ld";
import { BlogPlayableEmbed } from "@/components/blog-playable-embed";
import { MarkdownContent } from "@/components/markdown-content";
import { PostAuthorCard } from "@/components/post-author-card";
import { CategoryChips } from "@/components/category-chips";
import {
  formatBlogDate,
  getAllPostSlugs,
  getPostBySlug,
  getRelatedPosts,
} from "@/lib/blog";
import { getAllCaseStudies } from "@/lib/case-studies";
import { articleJsonLd, pageMetadata } from "@/lib/seo";

const EDTECH_CONVERSION_TAGS = [
  "edtech",
  "lti",
  "oneroster",
  "integrations",
  "consulting",
] as const;

function postShowsEdtechCta(tags: string[]): boolean {
  const normalized = new Set(tags.map((tag) => tag.toLowerCase()));
  return EDTECH_CONVERSION_TAGS.some((tag) => normalized.has(tag));
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllPostSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return {};
  return pageMetadata({
    title: post.seoTitle ?? post.title,
    description: post.description,
    path: `/blog/${post.slug}/`,
    openGraphType: "article",
    publishedTime: new Date(post.date).toISOString(),
    authors: [post.author],
    tags: post.tags,
  });
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const jsonLd = articleJsonLd({
    title: post.title,
    description: post.description,
    path: `/blog/${post.slug}/`,
    datePublished: new Date(post.date).toISOString(),
    authorName: post.author,
    categories: post.categories,
    keywords: post.tags,
  });

  const related = getRelatedPosts(post, 3);
  const caseStudy = post.relatedCaseStudy
    ? getAllCaseStudies().find((study) => study.slug === post.relatedCaseStudy)
    : undefined;
  const showsRddLinks = post.categories.includes("Research & Methodology");
  const showsAiLinks = post.categories.includes("AI & Agentic Engineering");

  return (
    <>
      <JsonLd data={jsonLd} />
    <main className="mx-auto w-full max-w-2xl flex-1 px-safe py-7 sm:py-16">
      <Link
        href="/blog/"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:text-blue-700 active:text-blue-800"
      >
        ← Blog
      </Link>
      <article className="mt-4 sm:mt-6">
        <time
          dateTime={post.date}
          className="font-mono text-xs uppercase tracking-wider text-muted"
        >
          {formatBlogDate(post.date)}
        </time>
        <h1 className="font-display mt-3 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
          {post.title}
        </h1>
        <CategoryChips categories={post.categories} />
        <div className="mt-4">
          <PostAuthorCard variant="byline" authorName={post.author} />
        </div>
        <div className="mt-8">
          <MarkdownContent content={post.content} />
        </div>
        {post.playable ? (
          <BlogPlayableEmbed
            title={post.playable.title}
            entryPath={post.playable.entry}
            workHref={post.playable.workHref}
          />
        ) : null}
        {postShowsEdtechCta(post.tags) ? (
          <aside className="lift-card mt-10 rounded-2xl border border-border bg-surface-raised p-6 sm:p-8">
            <p className="text-sm leading-relaxed text-muted">
              Working through an LTI or rostering problem right now? I do this
              as fixed-scope sprints and monthly retainers.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <Link
                href="/services/lti-oneroster-integration-sprint/"
                className="text-sm font-semibold text-accent hover:text-blue-700"
              >
                LTI 1.3 + OneRoster Integration Sprint →
              </Link>
              <BookCallButton variant="secondary" />
            </div>
          </aside>
        ) : null}
        {related.length || caseStudy || showsRddLinks || showsAiLinks ? (
          <aside
            aria-labelledby="keep-reading-heading"
            className="mt-12 border-t border-border/80 pt-10"
          >
            <h2
              id="keep-reading-heading"
              className="font-display text-lg font-bold tracking-tight"
            >
              Keep reading
            </h2>
            {related.length ? (
              <ul className="mt-4 list-none space-y-3 pl-0">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/blog/${item.slug}/`}
                      className="font-semibold text-accent hover:text-blue-700"
                    >
                      {item.title}
                    </Link>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted">
                      {item.description}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
            {caseStudy || showsRddLinks || showsAiLinks ? (
              <ul className="mt-5 flex list-none flex-col gap-2 pl-0 text-sm font-semibold sm:flex-row sm:flex-wrap sm:gap-x-5">
                {caseStudy ? (
                  <li>
                    <Link
                      href={`/case-studies/${caseStudy.slug}/`}
                      className="text-accent hover:text-blue-700"
                    >
                      Case study: {caseStudy.title} →
                    </Link>
                  </li>
                ) : null}
                {showsRddLinks ? (
                  <li>
                    <Link
                      href="/rdd/"
                      className="text-accent hover:text-blue-700"
                    >
                      Try the Roast-Driven Development demo →
                    </Link>
                  </li>
                ) : null}
                {showsAiLinks ? (
                  <li>
                    <Link
                      href="/about/#philosophy"
                      className="text-accent hover:text-blue-700"
                    >
                      How I build with AI →
                    </Link>
                  </li>
                ) : null}
              </ul>
            ) : null}
          </aside>
        ) : null}
        <aside
          aria-labelledby="about-author-heading"
          className="mt-12 border-t border-border/80 pt-10"
        >
          <h2
            id="about-author-heading"
            className="font-display text-lg font-bold tracking-tight"
          >
            About the author
          </h2>
          <PostAuthorCard variant="footer" authorName={post.author} />
        </aside>
      </article>
    </main>
    </>
  );
}
