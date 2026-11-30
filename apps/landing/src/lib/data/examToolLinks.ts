import type { Locale } from "@/lib/i18n/config";
import { buildLocalizedUrl } from "@/lib/seo/metadata";

// Free Tools pages (apps/tools, served at clearcutoff.in/tools/* by the
// Worker) that an exam's course page links to. ONE place for these targets
// in landing: keyed by the exam code of /exam/<code>-preparation, so another
// exam only needs a row here (phase 136). The two Tools apps name some exams
// differently ("up-tet" in the resizer, "uptet" in the age calculator), so
// both slugs are spelled out. Only list pages that exist in every locale
// Tools serves (en, hi, mr).
const EXAM_TOOL_LINKS: Readonly<Record<string, { resizerSlug?: string; ageCalculatorSlug?: string }>> = {
  uptet: { resizerSlug: "up-tet", ageCalculatorSlug: "uptet" },
};

export type ExamToolLinkKind = "resizer" | "ageCalculator";

export interface ExamToolLink {
  kind: ExamToolLinkKind;
  /** Absolute URL, locale-prefixed like the Tools app's own URLs (/hi/tools/…). */
  href: string;
}

/** The exam's Tools links for this locale, in display order ([] when none). */
export function examToolLinks(code: string, locale: Locale): ExamToolLink[] {
  const entry = EXAM_TOOL_LINKS[code.toLowerCase()];
  if (!entry) return [];
  const links: ExamToolLink[] = [];
  if (entry.resizerSlug) {
    links.push({ kind: "resizer", href: buildLocalizedUrl(locale, `/tools/resizer/${entry.resizerSlug}`) });
  }
  if (entry.ageCalculatorSlug) {
    links.push({
      kind: "ageCalculator",
      href: buildLocalizedUrl(locale, `/tools/age-eligibility-calculator/${entry.ageCalculatorSlug}`),
    });
  }
  return links;
}
