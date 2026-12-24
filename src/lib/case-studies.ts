import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { blogDateToIso } from "@/lib/blog";

const caseStudiesDirectory = path.join(process.cwd(), "content", "case-studies");

export interface CaseStudy {
  slug: string;
  title: string;
  seoTitle?: string;
  date: string;
  format: "client" | "research";
  client: string;
  clientType: string;
  role: string;
  timeframe: string;
  stack: string[];
  summary: string;
  metaDescription: string;
  problem: string;
  approach: string;
  results: string[];
  quote: string;
  quoteAuthor: string;
  featured: boolean;
  /** Optional tie-breaker for studies sharing the same date; higher sorts first. */
  sortOrder: number;
  pdfUrl?: string;
  pdfLabel?: string;
  relatedBlogSlug?: string;
  relatedBlogTitle?: string;
  ogImage?: string;
  ogImageAlt?: string;
  content: string;
}

export function getAllCaseStudies(): CaseStudy[] {
  if (!fs.existsSync(caseStudiesDirectory)) {
    return [];
  }

  const files = fs
    .readdirSync(caseStudiesDirectory)
    .filter((f) => f.endsWith(".md") && !f.startsWith("_"));

  return files
    .map((filename) => {
      const raw = fs.readFileSync(
        path.join(caseStudiesDirectory, filename),
        "utf8",
      );
      const { data, content } = matter(raw);
      const slug =
        (typeof data.slug === "string" ? data.slug : null) ??
        filename.replace(/\.md$/, "");

      return {
        slug,
        title: String(data.title ?? slug),
        seoTitle:
          typeof data.seoTitle === "string" && data.seoTitle.trim()
            ? data.seoTitle.trim()
            : undefined,
        date: blogDateToIso(data.date) || String(data.date ?? ""),
        format: (data.format === "research" ? "research" : "client") as
          | "client"
          | "research",
        client: String(data.client ?? ""),
        clientType: String(data.clientType ?? ""),
        role: String(data.role ?? ""),
        timeframe: String(data.timeframe ?? ""),
        stack: Array.isArray(data.stack) ? data.stack.map(String) : [],
        summary: String(data.summary ?? ""),
        metaDescription: String(
          data.metaDescription ?? data.summary ?? "",
        ),
        problem: String(data.problem ?? ""),
        approach: String(data.approach ?? ""),
        results: Array.isArray(data.results) ? data.results.map(String) : [],
        quote: String(data.quote ?? ""),
        quoteAuthor: String(data.quoteAuthor ?? ""),
        featured: Boolean(data.featured),
        sortOrder:
          typeof data.sortOrder === "number" && Number.isFinite(data.sortOrder)
            ? data.sortOrder
            : 0,
        pdfUrl:
          typeof data.pdfUrl === "string" && data.pdfUrl.trim()
            ? data.pdfUrl.trim()
            : undefined,
        pdfLabel:
          typeof data.pdfLabel === "string" && data.pdfLabel.trim()
            ? data.pdfLabel.trim()
            : undefined,
        relatedBlogSlug:
          typeof data.relatedBlogSlug === "string" && data.relatedBlogSlug.trim()
            ? data.relatedBlogSlug.trim()
            : undefined,
        relatedBlogTitle:
          typeof data.relatedBlogTitle === "string" && data.relatedBlogTitle.trim()
            ? data.relatedBlogTitle.trim()
            : undefined,
        ogImage:
          typeof data.ogImage === "string" && data.ogImage.trim()
            ? data.ogImage.trim()
            : undefined,
        ogImageAlt:
          typeof data.ogImageAlt === "string" && data.ogImageAlt.trim()
            ? data.ogImageAlt.trim()
            : undefined,
        content,
      };
    })
    .filter((study) => study.date)
    .sort((a, b) => {
      const byDate = new Date(b.date).getTime() - new Date(a.date).getTime();
      if (byDate !== 0) return byDate;
      return b.sortOrder - a.sortOrder;
    });
}

export function getCaseStudyBySlug(slug: string): CaseStudy | undefined {
  return getAllCaseStudies().find((study) => study.slug === slug);
}

export function getAllCaseStudySlugs(): string[] {
  return getAllCaseStudies().map((study) => study.slug);
}
