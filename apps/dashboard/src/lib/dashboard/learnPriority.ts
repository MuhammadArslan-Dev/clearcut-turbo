/**
 * Phase 155 (Learn page, client pick "Option 12"): pure rules behind the "1 · Do this first" Today's Free Test
 * card and the "2 · Then / 2 · Now" Today's goals card. No React, no network: tested in learnPriority.test.ts.
 */
import type { DailyTestHistoryItem } from "@/lib/api/dailyTests";
import type { TodayGoals } from "./cutoffMeter";
import {
  NEW_DESIGN_STRIKE_1MONTH_PRICE,
  NEW_DESIGN_STRIKE_1YEAR_PRICE,
  NEW_DESIGN_STRIKE_AUTOPAY_PRICE,
  ORIGINAL_1MONTH_PRICE,
  ORIGINAL_1YEAR_PRICE,
  ORIGINAL_AUTOPAY_PRICE,
} from "@/lib/payment/examPriceOverrides";

export type LearnPlanVariant = "1month" | "1month-onetime" | "1year";

/** The plans the Learn plan ticket offers, in card order (= the payment page's `?plan=` values). */
export const LEARN_PLAN_VARIANTS: readonly LearnPlanVariant[] = ["1month", "1month-onetime", "1year"];
/** The pre-selected / fallback plan: the Recommended ₹99 autopay. */
export const LEARN_DEFAULT_PLAN: LearnPlanVariant = "1month";

/** Phase 155b: device-local memory of the plan a learner picked on the Learn ticket, one entry per course. */
export const learnPlanStorageKey = (courseGroupCode: string) => `cc-learn-plan-v1:${courseGroupCode}`;

/** A stored value -> a plan the ticket still offers, else null (unknown / removed plan, junk, nothing stored). */
export function parseSavedPlan(raw: string | null | undefined): LearnPlanVariant | null {
  return raw && (LEARN_PLAN_VARIANTS as readonly string[]).includes(raw) ? (raw as LearnPlanVariant) : null;
}

/**
 * Struck-through reference price per plan as the payment page shows it, in its two designs (phase 140 A/B test:
 * "current" page = ORIGINAL_*, "new_design" page = NEW_DESIGN_STRIKE_*). Display only, never charged.
 */
const STRIKE: Record<LearnPlanVariant, { current: number; newDesign: number }> = {
  "1month": { current: ORIGINAL_AUTOPAY_PRICE, newDesign: NEW_DESIGN_STRIKE_AUTOPAY_PRICE },
  "1month-onetime": { current: ORIGINAL_1MONTH_PRICE, newDesign: NEW_DESIGN_STRIKE_1MONTH_PRICE },
  "1year": { current: ORIGINAL_1YEAR_PRICE, newDesign: NEW_DESIGN_STRIKE_1YEAR_PRICE },
};

/**
 * Which payment-page design's struck prices the Learn ticket shows (user 2026-12-04: an original price on EVERY plan).
 * "current" = the control page (and MainPaywall). The Learn page cannot know a learner's phase 140 arm without
 * evaluating the GrowthBook flag, which would log an `$exposure` for people who never opened the payment page (the
 * test's denominator is "saw the loaded payment page"), so it does not read it. Consequence: a learner in the
 * "new_design" arm sees a different struck price for autopay and 1 year on the next page. When the test is decided,
 * set this to the winning design (or unify the constants).
 */
export const LEARN_STRIKE_DESIGN: "current" | "newDesign" = "current";

/**
 * What the Learn plan ticket shows for one plan: the price and the struck "original" (the payment page's reference price
 * for that plan, see LEARN_STRIKE_DESIGN). No strike when the original is missing or not above the price (never an
 * invented number). No saving percentage (user 2026-12-04: price + struck price only).
 */
export function planPriceDisplay(
  variant: LearnPlanVariant,
  price: number,
  strike: Record<LearnPlanVariant, { current: number; newDesign: number }> = STRIKE,
  design: "current" | "newDesign" = LEARN_STRIKE_DESIGN,
): { price: number; original: number | null } {
  const ref = strike[variant]?.[design];
  const original = ref != null && ref > price ? ref : null;
  return { price, original };
}

const IST_MS = 5.5 * 3600 * 1000;

/** Today's calendar date in India (the backend's daily-test day), as "YYYY-MM-DD". */
export function istDateKey(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_MS).toISOString().slice(0, 10);
}

/**
 * Today's daily test from the history (oldest first), or null when the latest generated test is not today's
 * (no test generated yet today): a test from an earlier day must never count as "today's test done".
 */
export function todaysDailyTest(
  tests: DailyTestHistoryItem[] | undefined | null,
  now: Date = new Date(),
): DailyTestHistoryItem | null {
  const last = tests?.length ? tests[tests.length - 1] : null;
  if (!last || last.test_date?.slice(0, 10) !== istDateKey(now)) return null;
  return last;
}

/** Today's test is finished (at least one completed attempt today). */
export function isTodaysTestDone(tests: DailyTestHistoryItem[] | undefined | null, now: Date = new Date()): boolean {
  return !!todaysDailyTest(tests, now)?.attempted;
}

/**
 * The score to show on the "Today's test done" card: the best completed attempt of today's test, else the plain
 * score; null when neither is known (the card then shows no score instead of a made-up one).
 */
export function todaysScore(item: DailyTestHistoryItem | null): { score: number; total: number } | null {
  if (!item?.attempted) return null;
  if (item.best_score && item.best_score.total_questions > 0) {
    return { score: item.best_score.score, total: item.best_score.total_questions };
  }
  if (item.score != null && item.total_questions > 0) return { score: item.score, total: item.total_questions };
  return null;
}

export const GOAL_ORDER = ["next_topic", "sectional_test", "full_length_test"] as const;

/**
 * Which goal row is "up next" once today's test is done: the first one (topic -> sectional -> full-length) that is
 * not done today and has something to open. -1 when every row is done or has nothing left.
 */
export function nextGoalIndex(goals: TodayGoals | undefined | null): number {
  if (!goals) return -1;
  return GOAL_ORDER.findIndex((k) => !goals[k].completed_today && goals[k].status !== "none");
}

/**
 * Phase 155c (QA only): which "Today's test done" design to show. `?donecard=a|b|c` picks one and is remembered for the
 * tab (sessionStorage), `?donecard=default` (or `off`) clears it; null = the normal done card. Nothing changes for anyone
 * who never passes the parameter.
 */
export type DoneCardVariant = "a" | "b" | "c";
export const DONE_CARD_STORAGE_KEY = "cc-qa-donecard";
export function parseDoneCardVariant(raw: string | null | undefined): DoneCardVariant | null {
  const v = (raw ?? "").trim().toLowerCase();
  return v === "a" || v === "b" || v === "c" ? v : null;
}
/** "6m 12s" parts from seconds; null for a missing / negative / non-finite value. */
export function durationParts(seconds: number | null | undefined): { m: number; s: number } | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  const total = Math.round(seconds);
  return { m: Math.floor(total / 60), s: total % 60 };
}
