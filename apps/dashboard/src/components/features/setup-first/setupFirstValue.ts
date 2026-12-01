// Phase 122: the "finish setup" Learn page (design: Exam-Add prototype, tab 2, "Proposed") for a learner who has an
// exam but has not chosen a level/paper in ANY enrolment yet. It was the `setup_first` arm of the GrowthBook A/B test
// `dash_all_setup_first_202611`; the test ended on 2026-12-01 and this flow is now shown to every such learner.
// Pure file, no React; the state and hook are in ./useSetupFirstStore.

/** The minimum of an enrolment this decision needs (`ExamEnrollment` from `@/types/Exam` satisfies it). */
export type SetupCourse = { stage_id?: number | string | null } | null | undefined;

/**
 * The learner sees the "finish setup" flow only while NONE of their enrolments has a level/paper (`stage_id`). As soon as
 * any enrolment of theirs has one (they finished their first exam's setup), they get the normal dashboard for good, also
 * when they later add a second exam without a paper. No enrolment at all (data still loading, or not enrolled) = no.
 */
export function needsFirstSetup(courses: readonly SetupCourse[] | null | undefined): boolean {
  if (!courses || courses.length === 0) return false;
  return courses.every((c) => c != null && (c.stage_id === null || c.stage_id === undefined || c.stage_id === ""));
}
