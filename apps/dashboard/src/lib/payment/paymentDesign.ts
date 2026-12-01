// Phase 140: A/B test of the payment page design (/payment/initiated). GrowthBook decides the variant (String flag below:
// "current" = control = today's page, "new_design" = the score-card design); Amplitude records the exposure and the
// existing payment events. This file is the pure part (unit tested); the reader is the PaymentDesignGate component.
import { zoneWidths } from "@clearcut/motion/meters/zones";
import type { CutoffMeterSummary } from "@/lib/dashboard/cutoffMeter";
import { meterReading } from "@/lib/dashboard/meterReading";

/** Naming rule (DEVELOPMENT_RULES 10A.5): <surface>_<exam|all>_<what>_<yyyymm>. */
export const PAYMENT_DESIGN_FLAG = "dash_all_payment_design_202612";
/** Control: exactly the payment page learners get today. */
export const PAYMENT_DESIGN_CONTROL = "current";
export const PAYMENT_DESIGN_NEW = "new_design";
export type PaymentDesign = typeof PAYMENT_DESIGN_CONTROL | typeof PAYMENT_DESIGN_NEW;

/**
 * Only the explicit "new_design" shows the new page. Anything else (flag off or missing, GrowthBook unreachable or late,
 * an unknown or empty value, a wrong type) is the current page: every failure path is today's behaviour.
 */
export function paymentDesignFromValue(value: unknown): PaymentDesign {
  return value === PAYMENT_DESIGN_NEW ? PAYMENT_DESIGN_NEW : PAYMENT_DESIGN_CONTROL;
}

/**
 * The learner's Cutoff Meter as an analytics bucket (`meter_state` on the payment events):
 * - "off": the backend has the meter switched off (`capabilities.cutoff_meter` false);
 * - "unknown": not known on this page (still loading, request failed, course absent, or not cached in the current design);
 * - "locked": no score yet; "above": at or above the cutoff;
 * - "near": below the cutoff but inside the "Almost there" zone (15 marks on a 150-mark paper, same share on others);
 * - "below": further below.
 */
export type MeterState = "off" | "unknown" | "locked" | "below" | "near" | "above";

export function meterState(meterOn: boolean | undefined, meter: CutoffMeterSummary | null | undefined): MeterState {
  if (meterOn === false) return "off";
  if (!meter) return "unknown";
  const r = meterReading(meter);
  if (r.locked) return "locked";
  if (r.gap <= 0) return "above";
  return r.gap <= zoneWidths({ max: r.max, cutoff: r.pass }).almost ? "near" : "below";
}

/**
 * New design headline (user decision 2026-12-01): the "{exam} Exam in N days" countdown (or the exam-day title at 0)
 * only when the real exam date is 0 to COUNTDOWN_MAX_DAYS days away, 90 included. Further away, past or no date: the
 * page keeps today's source-based headline.
 */
export const COUNTDOWN_MAX_DAYS = 90;

/** `daysToExam()` result -> the days to show in the headline, or null for the existing headline. */
export function countdownDays(days: number | null | undefined): number | null {
  if (days == null || !Number.isFinite(days) || days < 0 || days > COUNTDOWN_MAX_DAYS) return null;
  return days;
}

/**
 * "What you get" must only claim what the exam really has. Checked on the local DB copy (2026-12-01,
 * topic_contents -> t_video_contents): UGC has notes but 0 video lessons, so it says "Notes & study
 * material" instead of "Video lessons & notes". Matched on `exams.short_name` (upper-cased).
 * Re-check on production data before the test starts (phase 140 open decision).
 */
export const EXAMS_WITHOUT_VIDEO_LESSONS: readonly string[] = ["UGC"];

export function examHasVideoLessons(shortName: string | null | undefined): boolean {
  return !EXAMS_WITHOUT_VIDEO_LESSONS.includes(String(shortName ?? "").trim().toUpperCase());
}

/**
 * Short level label for "All levels: PRT, TGT, PGT": the part in brackets when the name has one
 * ("Level 1 (PRT)" -> "PRT"), otherwise the name itself ("Paper 1").
 */
export function shortLevelLabel(name: string): string {
  const inBrackets = /\(([^()]+)\)\s*$/.exec(name.trim());
  return (inBrackets?.[1] ?? name).trim();
}
