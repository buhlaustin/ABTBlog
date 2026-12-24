import type { Metadata } from "next";
import { profile, ventures } from "@/lib/profile";
import { siteConfig } from "@/lib/site";
import { aboutRoutes, shippingRules, shippingRulesSource } from "@/lib/about";

const ogImage = {
  url: siteConfig.ogImage,
  width: 1200,
  height: 630,
  alt: siteConfig.ogImageAlt,
} as const;

function absoluteUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return new URL(normalized, siteConfig.url).href;
}

type PageMetadataInput = {
  /** Short page title (layout adds ` · Austin Buhl` unless absoluteTitle). */
  title: string;
  description: string;
  /** Site path with trailing slash, e.g. `/blog/` or `/about/`. */
  path: string;
  absoluteTitle?: boolean;
  noIndex?: boolean;
  openGraphType?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  tags?: string[];
  image?: string;
  imageAlt?: string;
};

/** Per-page metadata with canonical URL, Open Graph, and Twitter cards. */
export function pageMetadata(input: PageMetadataInput): Metadata {
  const canonical = absoluteUrl(input.path);
  const pageOgImage = input.image
    ? {
        url: absoluteUrl(input.image),
        alt: input.imageAlt ?? input.title,
      }
    : ogImage;
  const twitterImage = input.image ? absoluteUrl(input.image) : siteConfig.ogImage;
  const socialTitle = input.absoluteTitle
    ? input.title
    : `${input.title} · ${siteConfig.name}`;

  const openGraph: Metadata["openGraph"] =
    input.openGraphType === "article"
      ? {
          title: socialTitle,
          description: input.description,
          url: canonical,
          siteName: siteConfig.name,
          locale: siteConfig.locale,
          type: "article",
          images: [pageOgImage],
          publishedTime: input.publishedTime,
          modifiedTime: input.modifiedTime,
          authors: input.authors,
          tags: input.tags,
        }
      : {
          title: socialTitle,
          description: input.description,
          url: canonical,
          siteName: siteConfig.name,
          locale: siteConfig.locale,
          type: "website",
          images: [pageOgImage],
        };

  return {
    title: input.absoluteTitle ? { absolute: input.title } : input.title,
    description: input.description,
    alternates: { canonical },
    openGraph,
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description: input.description,
      images: [twitterImage],
    },
    robots: input.noIndex ? { index: false, follow: false } : undefined,
  };
}

/** Root layout defaults (homepage + fallback). */
export function rootSiteMetadata(): Metadata {
  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: siteConfig.defaultTitle,
      template: `%s · ${siteConfig.name}`,
    },
    description: siteConfig.description,
    applicationName: siteConfig.name,
    authors: [{ name: siteConfig.name, url: siteConfig.url }],
    creator: siteConfig.name,
    icons: {
      icon: [{ url: siteConfig.favicon, type: "image/svg+xml" }],
    },
    openGraph: {
      title: siteConfig.defaultTitle,
      description: siteConfig.description,
      url: siteConfig.url,
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      type: "website",
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: siteConfig.defaultTitle,
      description: siteConfig.description,
      images: [siteConfig.ogImage],
    },
  };
}

/** Stable id so every page that describes Austin points at the same Person entity. */
export const PERSON_ID = `${siteConfig.url}/#person`;

function personEntity() {
  return {
    "@type": "Person",
    "@id": PERSON_ID,
    name: siteConfig.name,
    url: siteConfig.url,
    image: profile.avatarUrl,
    jobTitle: "Software Engineer, Founder & Independent AI Researcher",
    description:
      "Knoxville software engineer, founder, and independent AI researcher, building Contlas, shared context and accountability for teams running multiple AI agents, Co-Founder & CEO of ClassQuip, and the creator of Roast-Driven Development, an independent research project on adversarial multi-agent collaboration.",
    knowsAbout: [
      "AI-assisted software engineering",
      "AI agent orchestration",
      "Adversarial multi-agent collaboration",
      "Roast-Driven Development",
      "Education technology",
      "LTI 1.3 and OneRoster integration",
      "Real-time web (WebRTC)",
      "Android development",
      "Game development",
    ],
    address: {
      "@type": "PostalAddress",
      addressLocality: "Knoxville",
      addressRegion: "TN",
      addressCountry: "US",
    },
    worksFor: [
      {
        "@type": "Organization",
        name: ventures.contlas.name,
        url: ventures.contlas.url,
      },
      {
        "@type": "Organization",
        name: ventures.classQuip.name,
        url: ventures.classQuip.url,
      },
    ],
    sameAs: [
      siteConfig.github,
      siteConfig.twitter,
      "https://www.linkedin.com/in/austinbuhl20",
    ],
  };
}

export function personJsonLd() {
  return { "@context": "https://schema.org", ...personEntity() };
}

/** /about/: ProfilePage whose main entity is the Person, plus the published shipping rules. */
export function aboutPageJsonLd() {
  const pageUrl = absoluteUrl("/about/");
  const rulesUrl = absoluteUrl(shippingRulesSource.path);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${pageUrl}#profilepage`,
        url: pageUrl,
        name: aboutPageSeo.title,
        description: aboutPageSeo.description,
        isPartOf: { "@id": `${siteConfig.url}/#website` },
        mainEntity: { "@id": PERSON_ID },
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
        hasPart: { "@id": `${pageUrl}#shipping-rules` },
        significantLink: [
          absoluteUrl(aboutRoutes.rdd),
          absoluteUrl(aboutRoutes.rddPost),
          absoluteUrl(aboutRoutes.rddCaseStudy),
          absoluteUrl(aboutRoutes.classQuipCaseStudy),
          absoluteUrl("/blog/"),
        ],
      },
      personEntity(),
      {
        "@type": "CreativeWork",
        "@id": `${pageUrl}#shipping-rules`,
        name: "Austin Buhl's four shipping rules",
        author: { "@id": PERSON_ID },
        datePublished: shippingRulesSource.published,
        isBasedOn: rulesUrl,
        text: shippingRules.map((rule, i) => `${i + 1}. ${rule}`).join("\n"),
      },
      {
        "@type": "WebSite",
        "@id": `${siteConfig.url}/#website`,
        url: siteConfig.url,
        name: siteConfig.name,
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
          { "@type": "ListItem", position: 2, name: "About", item: pageUrl },
        ],
      },
    ],
  };
}

export const aboutPageSeo = {
  title: "About Austin Buhl · Software Engineer, Founder & Independent AI Researcher",
  description:
    "Knoxville software engineer, founder, and independent AI researcher. Contlas, ClassQuip, Roast-Driven Development, and how Austin Buhl ships with AI agents.",
} as const;

export function faqPageJsonLd(
  items: ReadonlyArray<{ question: string; answer: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function breadcrumbJsonLd(
  items: ReadonlyArray<{ name: string; path: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

function authorRef(name: string) {
  // Link posts written by Austin to the shared Person entity; leave guest authors as plain names.
  return name === siteConfig.name
    ? { "@type": "Person", "@id": PERSON_ID, name, url: siteConfig.url }
    : { "@type": "Person", name };
}

export function articleJsonLd(input: {
  title: string;
  description: string;
  path: string;
  datePublished: string;
  authorName: string;
  /** Blog categories, emitted as articleSection. */
  categories?: readonly string[];
  /** Blog tags, emitted as keywords. */
  keywords?: readonly string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    description: input.description,
    datePublished: input.datePublished,
    author: authorRef(input.authorName),
    mainEntityOfPage: absoluteUrl(input.path),
    publisher: authorRef(siteConfig.name),
    ...(input.categories?.length
      ? { articleSection: [...input.categories] }
      : {}),
    ...(input.keywords?.length ? { keywords: input.keywords.join(", ") } : {}),
  };
}

/** /blog/: Blog entity listing every published post, authored by the shared Person. */
export function blogIndexJsonLd(
  posts: ReadonlyArray<{
    slug: string;
    title: string;
    date: string;
    description: string;
  }>,
) {
  const pageUrl = absoluteUrl("/blog/");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        "@id": `${pageUrl}#blog`,
        url: pageUrl,
        name: `Blog · ${siteConfig.name}`,
        description: blogPageSeo.description,
        author: { "@id": PERSON_ID },
        publisher: { "@id": PERSON_ID },
        blogPost: posts.map((post) => ({
          "@type": "BlogPosting",
          headline: post.title,
          url: absoluteUrl(`/blog/${post.slug}/`),
          datePublished: post.date,
          description: post.description,
          author: { "@id": PERSON_ID },
        })),
      },
      {
        "@type": "Person",
        "@id": PERSON_ID,
        name: siteConfig.name,
        url: siteConfig.url,
      },
    ],
  };
}

export const blogPageSeo = {
  description:
    "Independent research, engineering practices, founder experiences, and lessons from building software with AI, by Austin Buhl.",
} as const;
