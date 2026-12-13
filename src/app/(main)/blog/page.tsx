import Link from "next/link";
import { BlogArchive } from "@/components/blog-archive";
import { CategoryChips } from "@/components/category-chips";
import { JsonLd } from "@/components/json-ld";
import { Reveal } from "@/components/reveal";
import { formatBlogDate, getAllPosts, getFeaturedPosts } from "@/lib/blog";
import { blogIndexJsonLd, blogPageSeo, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Blog",
  description: blogPageSeo.description,
  path: "/blog/",
});

export default function BlogIndexPage() {
  const posts = getAllPosts();
  const featured = getFeaturedPosts();
  const archivePosts = posts.map((post) => ({
    slug: post.slug,
    title: post.title,
    date: post.date,
    dateLabel: formatBlogDate(post.date),
    author: post.author,
    description: post.description,
    categories: post.categories,
  }));

  return (
    <>
      <JsonLd data={blogIndexJsonLd(posts)} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-safe py-7 sm:py-16">
        <Reveal when="mount">
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Blog
          </h1>
        </Reveal>
        <Reveal when="mount" delayMs={80}>
          <p className="mt-4 text-muted">
            Independent research, engineering practices, founder experiences,
            and lessons from building software with AI.
          </p>
          <p className="mt-3 text-sm text-muted">
            New here? Start with the featured writing below, or read{" "}
            <Link
              href="/about/"
              className="font-semibold text-accent underline-offset-2 hover:underline"
            >
              about my work
            </Link>{" "}
            and the{" "}
            <Link
              href="/rdd/"
              className="font-semibold text-accent underline-offset-2 hover:underline"
            >
              Roast-Driven Development demo
            </Link>
            .
          </p>
        </Reveal>

        {featured.length ? (
          <Reveal className="mt-10">
            <section
              aria-labelledby="featured-heading"
              className="rounded-2xl border border-border bg-surface p-4 sm:p-6"
            >
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-muted">
                Start here
              </p>
              <h2
                id="featured-heading"
                className="font-display mt-1 text-xl font-bold tracking-tight text-foreground"
              >
                Featured writing
              </h2>
              <ol className="mt-4 grid list-none gap-3 pl-0 sm:grid-cols-2">
                {featured.map((post, index) => (
                  <li
                    key={post.slug}
                    className={`relative rounded-xl border border-border bg-white p-4 transition hover:border-zinc-400 ${
                      index === 0 ? "sm:col-span-2" : ""
                    }`}
                  >
                    <time
                      dateTime={post.date}
                      className="font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      {formatBlogDate(post.date)}
                    </time>
                    <h3 className="font-display mt-1 text-base font-bold leading-snug sm:text-lg">
                      <Link
                        href={`/blog/${post.slug}/`}
                        className="text-foreground after:absolute after:inset-0 after:content-[''] hover:text-accent"
                      >
                        {post.title}
                      </Link>
                    </h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">
                      {post.description}
                    </p>
                    <CategoryChips categories={post.categories} />
                  </li>
                ))}
              </ol>
            </section>
          </Reveal>
        ) : null}

        <BlogArchive posts={archivePosts} />
      </main>
    </>
  );
}
