/** The fixed set of blog categories. Posts list one or more in `categories:` frontmatter. */
export const BLOG_CATEGORIES = [
  "AI & Agentic Engineering",
  "Research & Methodology",
  "Software Engineering",
  "EdTech",
  "Entrepreneurship",
  "Games & Simulations",
  "Personal",
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];
