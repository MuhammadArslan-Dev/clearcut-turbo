/**
 * Phase 162-3: referral "moments", the wins after which a referral ask makes sense. Pure rules, no storage and no React
 * (storage lives in askState.ts, the card in features/referral).
 *
 * - exam_passed: the backend scorer says `passed === true` (null = the exam has no pass mark = no ask).
 * - best_score: this score beats the best the learner had before, and an earlier best exists.
 * - streak_7 / streak_30: the streak is exactly 7 or 30 days; each milestone asks once per learner.
 * One ask per learner per 7 days across these moments. The Learn banner and the payment-success ask keep their own rules.
 */
export type Moment = "exam_passed" | "best_score" | "streak_7" | "streak_30";

export interface MomentState {
  /** When a moment ask was last shown (ms). */
  lastAt?: number;
  /** Streak milestones already asked. */
  done?: Moment[];
}

const DAY = 86_400_000;
export const MOMENT_REST_MS = 7 * DAY;
const MILESTONES: Moment[] = ["streak_7", "streak_30"];

export function streakMoment(days: number | null | undefined): Moment | null {
  if (days === 7) return "streak_7";
  if (days === 30) return "streak_30";
  return null;
}

export function isNewBest(percentNow: number | null | undefined, bestBefore: number | null | undefined): boolean {
  if (typeof percentNow !== "number" || typeof bestBefore !== "number") return false;
  if (!Number.isFinite(percentNow) || !Number.isFinite(bestBefore)) return false;
  return bestBefore > 0 && percentNow > bestBefore;
}

/** The moment a finished test gives: passing the cutoff beats a new best. A test below the cutoff (passed === false) asks nothing, even with a new best. */
export function resultMoment(
  passed: boolean | null | undefined,
  percentNow: number | null | undefined,
  bestBefore: number | null | undefined,
): Moment | null {
  if (passed === true) return "exam_passed";
  if (passed === false) return null;
  if (isNewBest(percentNow, bestBefore)) return "best_score";
  return null;
}

export function momentAllowed(state: MomentState, moment: Moment, now: number): boolean {
  // A last-shown time in the future (clock changed) is ignored rather than blocking for good.
  if (state.lastAt && state.lastAt <= now && now - state.lastAt < MOMENT_REST_MS) return false;
  if (MILESTONES.includes(moment) && state.done?.includes(moment)) return false;
  return true;
}

export function afterClaim(state: MomentState, moment: Moment, now: number): MomentState {
  const done = MILESTONES.includes(moment) ? Array.from(new Set([...(state.done ?? []), moment])) : (state.done ?? []);
  return { lastAt: now, done };
}
