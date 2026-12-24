import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { MarkdownContent } from "@/components/markdown-content";
import { formatBlogDate } from "@/lib/blog";
import {
  getAllCaseStudySlugs,
  getCaseStudyBySlug,
} from "@/lib/case-studies";
import { siteConfig } from "@/lib/site";
import {
  articleJsonLd,
  breadcrumbJsonLd,
  pageMetadata,
} from "@/lib/seo";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllCaseStudySlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const study = getCaseStudyBySlug(slug);
  if (!study) return {};
  return pageMetadata({
    title: study.seoTitle ?? study.title,
    description: study.metaDescription,
    path: `/case-studies/${study.slug}/`,
    openGraphType: "article",
    publishedTime: new Date(study.date).toISOString(),
    authors: [siteConfig.name],
    image: study.ogImage,
    imageAlt: study.ogImageAlt,
  });
}

export default async function CaseStudyPage({ params }: PageProps) {
  const { slug } = await params;
  const study = getCaseStudyBySlug(slug);
  if (!study) notFound();

  const path = `/case-studies/${study.slug}/`;
  const isResearch = study.format === "research";

  return (
    <>
      <JsonLd
        data={articleJsonLd({
          title: study.title,
          description: study.metaDescription,
          path,
          datePublished: new Date(study.date).toISOString(),
          authorName: siteConfig.name,
        })}
      />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Case studies", path: "/case-studies/" },
          { name: study.title, path },
        ])}
      />
      <main
        className={`mx-auto w-full ${
          isResearch ? "max-w-3xl" : "max-w-2xl"
        } flex-1 px-safe py-7 sm:py-16`}
      >
        <Link
          href="/case-studies/"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:text-blue-700"
        >
          ← Case studies
        </Link>
        <header className="mt-4">
          <p className="font-mono text-xs uppercase tracking-wider text-muted">
            {study.client}
            {study.clientType ? ` · ${study.clientType}` : ""}
            {isResearch && study.date ? ` · ${formatBlogDate(study.date)}` : ""}
          </p>
          <h1 className="font-display mt-3 text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            {study.title}
          </h1>
          <p className="mt-3 text-sm text-muted">
            {study.role} · {study.timeframe}
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {study.stack.map((tech) => (
              <li key={tech}>
                <span className="rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-foreground">
                  {tech}
                </span>
              </li>
            ))}
          </ul>
          {isResearch && (study.pdfUrl || study.relatedBlogSlug) ? (
            <div className="mt-6 flex flex-wrap gap-3">
              {study.pdfUrl ? (
                <a
                  href={study.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center rounded-xl bg-foreground px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-800"
                >
                  {study.pdfLabel ?? "Download original PDF"} ↗
                </a>
              ) : null}
              {study.relatedBlogSlug ? (
                <Link
                  href={`/blog/${study.relatedBlogSlug}/`}
                  className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground transition hover:bg-surface-raised"
                >
                  {study.relatedBlogTitle ?? "Read the companion blog story"} →
                </Link>
              ) : null}
            </div>
          ) : null}
        </header>

        {isResearch ? (
          <>
            <article className="mt-10 border-t border-border pt-8">
              <MarkdownContent content={study.content} />
            </article>

            {study.relatedBlogSlug ? (
              <aside className="mt-12 rounded-2xl border border-border bg-surface p-6">
                <p className="font-mono text-xs uppercase tracking-wider text-muted">
                  Companion Publication
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Looking for the lighter, first-person narrative of how this
                  Christmas Eve experiment unfolded?
                </p>
                <Link
                  href={`/blog/${study.relatedBlogSlug}/`}
                  className="mt-3 inline-flex text-sm font-semibold text-accent hover:text-blue-700"
                >
                  {study.relatedBlogTitle ?? "Read the blog article"} →
                </Link>
              </aside>
            ) : null}
          </>
        ) : (
          <>
            <section className="mt-10">
              <h2 className="font-display text-lg font-bold tracking-tight">
                The problem
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted">
                {study.problem}
              </p>
            </section>

            <section className="mt-10">
              <h2 className="font-display text-lg font-bold tracking-tight">
                What I did
              </h2>
              <p className="mt-3 text-base leading-relaxed text-muted">
                {study.approach}
              </p>
              {study.content.trim() ? (
                <div className="mt-6">
                  <MarkdownContent content={study.content} />
                </div>
              ) : null}
            </section>

            <section className="mt-10">
              <h2 className="font-display text-lg font-bold tracking-tight">
                Results
              </h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
                {study.results.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>

            {study.quote ? (
              <blockquote className="mt-10 border-l-4 border-accent pl-5 text-base italic text-foreground">
                {study.quote}
                {study.quoteAuthor ? (
                  <footer className="mt-2 text-sm not-italic text-muted">
                    — {study.quoteAuthor}
                  </footer>
                ) : null}
              </blockquote>
            ) : null}
          </>
        )}
      </main>
    </>
  );
}
