// "More for {Exam}" cross-links between an exam's course page (landing),
// its resizer and its age calculator (phase 136). Targets come from
// config/examCourseLinks.ts; the pure helpers are tested in
// examCrossLinks.test.ts.

import { EXAM_COURSE_PATHS } from "@/config/examCourseLinks";
import type { Locale } from "./dictionary";

/** Landing course path for a resizer exam slug, when one is configured. */
export function coursePathFor(resizerSlug: string, paths: Readonly<Record<string, string>> = EXAM_COURSE_PATHS) {
  return paths[resizerSlug.toLowerCase()];
}

/** Absolute landing URL for a course path, locale-prefixed like landing's own URLs. */
export function courseUrl(path: string, locale: Locale): string {
  return `https://clearcutoff.in${locale === "en" ? "" : `/${locale}`}${path}`;
}

/**
 * For an age-calculator page: the resizer exam it belongs to and that exam's
 * course path — only for exams with a configured course page. The two tools
 * name some exams differently ("up-tet" resizer, "uptet" age calculator),
 * so the hyphen-less resizer slug also matches (same rule as
 * teachingTemplate.ts `ageCalculatorSlugFor`).
 */
export function ageCalculatorCrossLinksFrom(
  ageSlug: string,
  resizerSlugs: readonly string[],
  paths: Readonly<Record<string, string>> = EXAM_COURSE_PATHS,
): { resizerSlug: string; coursePath: string } | undefined {
  const age = ageSlug.toLowerCase();
  for (const resizerSlug of resizerSlugs) {
    const coursePath = coursePathFor(resizerSlug, paths);
    if (!coursePath) continue;
    if (resizerSlug === age || resizerSlug.replace(/-/g, "") === age) return { resizerSlug, coursePath };
  }
  return undefined;
}

/** Build-time wrapper: reads the resizer exam list. */
export async function ageCalculatorCrossLinks(ageSlug: string) {
  const { getResizerExams } = await import("./resizerExams");
  return ageCalculatorCrossLinksFrom(ageSlug, (await getResizerExams()).map((exam) => exam.slug));
}
