"use client";

import Link from "next/link";
import { useState } from "react";
import { CategoryChips } from "@/components/category-chips";
import { BLOG_CATEGORIES } from "@/lib/blog-categories";

export type ArchivePost = {
  slug: string;
  title: string;
  date: string;
  dateLabel: string;
  author: string;
  description: string;
  categories: string[];
};

const ALL = "All";

/** Category filter plus the chronological archive. "All" is the default and the server-rendered view. */
export function BlogArchive({ posts }: { posts: ArchivePost[] }) {
  const [active, setActive] = useState<string>(ALL);

  const counts = new Map<string, number>();
  for (const post of posts) {
    for (const category of post.categories) {
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
  }

  const visible =
    active === ALL
      ? posts
      : posts.filter((post) => post.categories.includes(active));

  const options = [ALL, ...BLOG_CATEGORIES.filter((c) => counts.has(c))];

  return (
    <section aria-labelledby="archive-heading" className="mt-14">
      <h2
        id="archive-heading"
        className="font-display text-xl font-bold tracking-tight text-foreground"
      >
        All writing
      </h2>
      <div
        role="group"
        aria-label="Filter posts by category"
        className="mt-4 flex flex-wrap gap-2"
      >
        {options.map((option) => {
          const pressed = option === active;
          const count = option === ALL ? posts.length : counts.get(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={pressed}
              onClick={() => setActive(option)}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                pressed
                  ? "border-foreground bg-foreground text-white"
                  : "border-border bg-white text-foreground hover:border-zinc-400"
              }`}
            >
              {option}
              <span
                className={`font-mono text-xs font-medium ${pressed ? "text-zinc-200" : "text-muted"}`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted" role="status" aria-live="polite">
        {active === ALL
          ? `Showing all ${posts.length} posts, newest first.`
          : `Showing ${visible.length} ${visible.length === 1 ? "post" : "posts"} in ${active}, newest first.`}
      </p>
      <ul className="mt-6 divide-y divide-border/80">
        {visible.map((post) => (
          <li key={post.slug} className="py-8 first:pt-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <time
                dateTime={post.date}
                className="font-mono text-xs uppercase tracking-wider text-muted"
              >
                {post.dateLabel}
              </time>
              <span className="text-xs text-muted" aria-hidden>
                ·
              </span>
              <span className="text-xs font-semibold text-foreground">
                {post.author}
              </span>
            </div>
            <h3 className="font-display mt-2 text-xl font-bold">
              <Link
                href={`/blog/${post.slug}/`}
                className="text-foreground hover:text-accent"
              >
                {post.title}
              </Link>
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {post.description}
            </p>
            <CategoryChips categories={post.categories} />
          </li>
        ))}
      </ul>
    </section>
  );
}
