import type { CutoffMeterSummary } from "./cutoffMeter";

/** Questions a single test needs to unlock the meter (backend config; 5 when an older backend omits it). */
export const DEFAULT_UNLOCK_QUESTIONS = 5;

/**
 * What a Cutoff Meter summary DISPLAYS, derived in one place (phase 140). The My Courses card
 * (`MyCourseCard`) and the payment page's score card both read it, so the two can never show a
 * different score, gap or cutoff for the same course. No second calculation: it only picks the
 * display fields the backend already computed (`display_meter ?? meter`, `display_gap ?? gap`)
 * and rounds them the way the card always did.
 */
export interface MeterReading {
  /** Not enough answers yet (or no score): the meter shows "?". */
  locked: boolean;
  /** Display-only decay while idle (never true when locked). */
  cooling: boolean;
  /** Rounded predicted score (0 when locked; never show it then). */
  value: number;
  /** Marks below the cutoff (positive) or above it (negative), unrounded. */
  gap: number;
  /** Rounded pass mark (the cutoff). */
  pass: number;
  /** Paper total. */
  max: number;
  /** Questions one test needs to unlock the meter. */
  toUnlock: number;
  /** "N marks to go": ceil of a positive gap, 0 at or above the cutoff. */
  marksToGo: number;
  /** "+N above the cutoff": rounded, 0 below it. */
  marksAbove: number;
}

export function meterReading(meter: CutoffMeterSummary): MeterReading {
  const locked = meter.locked || meter.meter === null;
  const gap = meter.display_gap ?? meter.gap ?? 0;
  return {
    locked,
    cooling: !locked && !!meter.cooling?.active,
    value: Math.round(meter.display_meter ?? meter.meter ?? 0),
    gap,
    pass: Math.round(meter.pass_mark),
    max: meter.max_marks,
    toUnlock: meter.unlock_min_test_questions ?? DEFAULT_UNLOCK_QUESTIONS,
    marksToGo: gap > 0 ? Math.ceil(gap) : 0,
    marksAbove: gap > 0 ? 0 : Math.round(-gap),
  };
}
