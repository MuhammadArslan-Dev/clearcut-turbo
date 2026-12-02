import { daysToExam } from "./courseCardMeta";

/**
 * Learn page "Exam mode" widget (phase 143, Design #11): shown only in the last 29 days before the exam.
 *
 * The day count is `daysToExam` (IST calendar days, the same helper the My Courses card prints as
 * "N days to exam") - never a second date calculation. It is null for a missing / "Upcoming" / unparseable /
 * PAST date, and 0 on the exam day itself.
 */
export const EXAM_MODE_MAX_DAYS = 30;

export type ExamModeStage = "build" | "mock" | "revise";

export interface ExamModeState {
  /** Whole days left, 0 = exam day. */
  days: number;
  /** 0 = Build base (29-8 days), 1 = Mock week (7-3), 2 = Revise only (2-0). */
  stageIndex: 0 | 1 | 2;
  stage: ExamModeStage;
}

/** Stage by days left (design: "30-8 / 7-3 / 2-0 days"; 30 itself is outside the widget's window). */
export function examModeStage(days: number): { stageIndex: 0 | 1 | 2; stage: ExamModeStage } {
  if (days <= 2) return { stageIndex: 2, stage: "revise" };
  if (days <= 7) return { stageIndex: 1, stage: "mock" };
  return { stageIndex: 0, stage: "build" };
}

/** null = the widget is hidden (30+ days away, passed, missing or unreadable date). */
export function examModeState(examMetadata: unknown, now: Date = new Date()): ExamModeState | null {
  const days = daysToExam(examMetadata, now);
  if (days === null || days >= EXAM_MODE_MAX_DAYS) return null;
  return { days, ...examModeStage(days) };
}
