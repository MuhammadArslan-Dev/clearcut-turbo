import Text from "@clearcut/ui/text";
import LocaleLink from "./LocaleLink";
import type { ResizerExamSpec } from "@/lib/resizerExams";
import { getDict, type Locale } from "@/lib/dictionary";
import { courseUrl } from "@/lib/examCrossLinks";

const LINK_CLASS =
  "flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border-gray-subtle)] px-4 py-3 body-medium !font-semibold text-text-gray-normal hover:border-brand hover:text-brand transition-colors";

/**
 * "More for {Exam}" (CC-159): the exam's own clearcutoff.in course page,
 * its resizer (on the age-calculator page) and its age-limit calculator.
 * Sibling resizers are RelatedExams' job. Each link renders only when its
 * page really exists: the course page is `coursePath` from
 * config/examCourseLinks.ts (phase 136) or else the sheet's
 * `teachingPageSlug`; the age calculator slug comes from the age-calculator
 * data and the resizer slug from the resizer data, both loaded at build time.
 */
export default function TeachingLinks({
  exam,
  coursePath,
  resizerSlug,
  ageCalculatorSlug,
  locale,
}: {
  exam: Pick<ResizerExamSpec, "shortName"> & Partial<Pick<ResizerExamSpec, "teachingPageSlug">>;
  /** Landing path of the exam's course page (config/examCourseLinks.ts); wins over `teachingPageSlug`. */
  coursePath?: string;
  /** Link the exam's resizer (used on the age-calculator page). */
  resizerSlug?: string;
  ageCalculatorSlug?: string;
  locale: Locale;
}) {
  const t = getDict(locale).teaching.links;
  const spoke = getDict(locale).spoke;
  if (!coursePath && !exam.teachingPageSlug && !resizerSlug && !ageCalculatorSlug) return null;

  // Landing (clearcutoff.in) serves /exam/<code>-preparation and
  // /teaching/<slug> in en, hi and mr.
  const course = coursePath
    ? { href: courseUrl(coursePath, locale), label: t.coursePage(exam.shortName) }
    : exam.teachingPageSlug
      ? { href: courseUrl(`/teaching/${exam.teachingPageSlug}`, locale), label: t.teachingPage(exam.shortName) }
      : null;

  return (
    <div className="mt-16 md:mt-20 max-w-[620px] mx-auto flex flex-col gap-3">
      <Text as="h2" variant="heading-medium" weight="bold" color="gray-normal" className="text-center">
        {t.title(exam.shortName)}
      </Text>
      {course && (
        <a href={course.href} className={LINK_CLASS}>
          {course.label} <span aria-hidden="true">→</span>
        </a>
      )}
      {resizerSlug && (
        <LocaleLink locale={locale} href={`/${resizerSlug}`} className={LINK_CLASS}>
          {spoke.h1(exam.shortName)} <span aria-hidden="true">→</span>
        </LocaleLink>
      )}
      {ageCalculatorSlug && (
        <LocaleLink locale={locale} tool="age-eligibility-calculator" href={`/${ageCalculatorSlug}`} className={LINK_CLASS}>
          {t.ageCalculator(exam.shortName)} <span aria-hidden="true">→</span>
        </LocaleLink>
      )}
    </div>
  );
}
