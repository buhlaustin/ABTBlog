import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { authorCard } from "@/lib/profile";
import { BLOG_CATEGORIES, type BlogCategory } from "@/lib/blog-categories";

const blogDirectory = path.join(process.cwd(), "content", "blog");

export const defaultBlogAuthor = authorCard.name;

export { BLOG_CATEGORIES, type BlogCategory };

export interface BlogPlayable {
  title: string;
  entry: string;
  workHref?: string;
}

/**
 * gray-matter parses an unquoted YAML date as a Date. String(date) is a
 * locale string, not YYYY-MM-DD, so slicing it and parsing again is Invalid Date.
 */
export function blogDateToIso(value: unknown): string {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const year = value.getUTCFullYear();
    const month = String(value.getUTCMonth() + 1).padStart(2, "0");
    const day = String(value.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  if (typeof value === "string") {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
    if (match) return match[1];
  }
  return "";
}

/** Calendar date from a YYYY-MM-DD string. Stays on that day in static HTML. */
export function formatBlogDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export interface BlogPost {
  slug: string;
  title: string;
  /** Shorter document title when the H1 is too long for a search result. */
  seoTitle?: string;
  date: string;
  description: string;
  tags: string[];
  /** One or more of BLOG_CATEGORIES, from `categories:` frontmatter. */
  categories: BlogCategory[];
  /** Curated "Featured writing" flag (`featured: true`) and its position (`featuredOrder`, ascending). */
  featured: boolean;
  featuredOrder?: number;
  /** Slug of a case study under content/case-studies/ to link from the post (`relatedCaseStudy`). */
  relatedCaseStudy?: string;
  author: string;
  ogImage?: string;
  ogImageAlt?: string;
  content: string;
  playable?: BlogPlayable;
}

function parseCategories(value: unknown, slug: string): BlogCategory[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error(`Blog post "${slug}": categories must be a list.`);
  }
  return value.map((entry) => {
    const name = String(entry);
    if (!(BLOG_CATEGORIES as readonly string[]).includes(name)) {
      throw new Error(
        `Blog post "${slug}": unknown category "${name}". Allowed: ${BLOG_CATEGORIES.join(", ")}.`,
      );
    }
    return name as BlogCategory;
  });
}

export function getAllPosts(): BlogPost[] {
  if (!fs.existsSync(blogDirectory)) {
    return [];
  }

  const files = fs.readdirSync(blogDirectory).filter((f) => f.endsWith(".md"));

  return files
    .map((filename) => {
      const raw = fs.readFileSync(path.join(blogDirectory, filename), "utf8");
      const { data, content } = matter(raw);
      const slug =
        (typeof data.slug === "string" ? data.slug : null) ??
        filename.replace(/\.md$/, "");

      const playableRaw = data.playable;
      let playable: BlogPlayable | undefined;
      if (playableRaw && typeof playableRaw === "object" && !Array.isArray(playableRaw)) {
        const p = playableRaw as Record<string, unknown>;
        if (typeof p.title === "string" && typeof p.entry === "string") {
          playable = {
            title: p.title,
            entry: p.entry,
            workHref: typeof p.workHref === "string" ? p.workHref : undefined,
          };
        }
      }

      return {
        slug,
        title: String(data.title ?? slug),
        seoTitle:
          typeof data.seoTitle === "string" && data.seoTitle.trim()
            ? data.seoTitle.trim()
            : undefined,
        date: blogDateToIso(data.date),
        description: String(data.description ?? ""),
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        categories: parseCategories(data.categories, slug),
        featured: data.featured === true,
        featuredOrder:
          typeof data.featuredOrder === "number" ? data.featuredOrder : undefined,
        relatedCaseStudy:
          typeof data.relatedCaseStudy === "string" && data.relatedCaseStudy.trim()
            ? data.relatedCaseStudy.trim()
            : undefined,
        author: String(data.author ?? defaultBlogAuthor),
        ogImage:
          typeof data.ogImage === "string" && data.ogImage.trim()
            ? data.ogImage.trim()
            : undefined,
        ogImageAlt:
          typeof data.ogImageAlt === "string" && data.ogImageAlt.trim()
            ? data.ogImageAlt.trim()
            : undefined,
        content,
        playable,
      };
    })
    .filter((post) => post.date)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/** Posts flagged `featured: true`, ordered by `featuredOrder` (then newest first). */
export function getFeaturedPosts(): BlogPost[] {
  return getAllPosts()
    .filter((post) => post.featured)
    .sort(
      (a, b) =>
        (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.featuredOrder ?? Number.MAX_SAFE_INTEGER),
    );
}

/** Other posts that share categories (weighted) or tags with `post`, best match first. */
export function getRelatedPosts(post: BlogPost, limit = 3): BlogPost[] {
  const categories = new Set<string>(post.categories);
  const tags = new Set(post.tags);
  return getAllPosts()
    .filter((other) => other.slug !== post.slug)
    .map((other) => ({
      other,
      score:
        other.categories.filter((c) => categories.has(c)).length * 2 +
        other.tags.filter((t) => tags.has(t)).length,
    }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        new Date(b.other.date).getTime() - new Date(a.other.date).getTime(),
    )
    .slice(0, limit)
    .map((entry) => entry.other);
}

export function getPostBySlug(slug: string): BlogPost | undefined {
  return getAllPosts().find((post) => post.slug === slug);
}

export function getAllPostSlugs(): string[] {
  return getAllPosts().map((post) => post.slug);
}
