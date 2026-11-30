// SEO decisions for the exam blog routes (/[exam]/blog, /[exam]/blog/[slug]).
// Pure, tested in exam-blog-seo.test.ts (phase 136).

import type { Metadata } from "next";
import type { PageBreadcrumbItem } from "@clearcut/ui/page-breadcrumbs";

/**
 * A listing with no posts is a thin page ("No articles yet"): keep it out of
 * the index but let crawlers follow its links. It becomes indexable on its
 * own once the CMS has a post for the exam (ISR, regenerated daily).
 * Only call this with a post count that really came from the CMS — a failed
 * read must throw, never count as zero (it would cache a noindex).
 */
export function blogListingRobots(postCount: number): Metadata["robots"] | undefined {
  return postCount > 0 ? undefined : { index: false, follow: true };
}

/**
 * Visible breadcrumb trail for the exam blog pages. The exam crumb links to
 * the exam's question-bank hub (/[exam]), which exists only for exams the
 * blog serves (ALLOWED_EXAMS); for any other exam that hub is a 404, so the
 * trail skips it and names the exam in the blog crumb instead.
 */
export function examBlogBreadcrumbs({
  localePrefix,
  examName,
  examLabel,
  hasExamHub,
  post,
}: {
  localePrefix: string;
  examName: string;
  examLabel: string;
  hasExamHub: boolean;
  /** Post pages: the (shortened) post title; omitted on the listing. */
  post?: string;
}): PageBreadcrumbItem[] {
  const home = { name: "Home", url: `${localePrefix}/` };
  const blogUrl = `${localePrefix}/${examName}/blog`;
  const blogName = hasExamHub ? "Blog" : `${examLabel} Blog`;
  const exam = hasExamHub ? [{ name: examLabel, url: `${localePrefix}/${examName}` }] : [];
  return post
    ? [home, ...exam, { name: blogName, url: blogUrl }, { name: post }]
    : [home, ...exam, { name: blogName }];
}
