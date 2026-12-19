import { afterClaim, momentAllowed, type Moment, type MomentState } from "./moments";
import { programOffNow } from "./askState";

/**
 * Phase 162-3: what the browser remembers about referral moments (per learner, in localStorage like askState.ts).
 * If storage is blocked nothing can be remembered, so no moment is shown at all: an ask that cannot honour its weekly
 * limit would repeat on every result.
 */
const stateKey = (uid: string) => `cc-referral-moment-v1:${uid}`;
const resultKey = (uid: string) => `cc-referral-result-v1:${uid}`;
const SEEN_KEEP = 30;

function usable(): boolean {
  try {
    const k = "cc-referral-moment-probe";
    localStorage.setItem(k, "1");
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}

function readJson<T extends object>(k: string): T {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

function writeJson(k: string, v: object): void {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage blocked: usable() already keeps moments off */
  }
}

/** May this moment ask be shown now? (program on for this browser, weekly rest, milestone not asked yet.) */
export function canShowMoment(uid: string, moment: Moment, now = Date.now()): boolean {
  if (!usable() || programOffNow(uid, now)) return false;
  return momentAllowed(readJson<MomentState>(stateKey(uid)), moment, now);
}

/** Call once, when the ask was actually shown. */
export function claimMoment(uid: string, moment: Moment, now = Date.now()): void {
  writeJson(stateKey(uid), afterClaim(readJson<MomentState>(stateKey(uid)), moment, now));
}

type ResultMemory = { seen?: string[]; best?: Record<string, number> };

/**
 * Notes one finished test. `fresh` is false when this attempt was already seen on this browser (re-opened result);
 * `bestBefore` is the best percentage seen for this course before it (null = none yet). Updates both.
 */
export function noteResult(
  uid: string,
  courseId: string,
  attemptId: string,
  percent: number,
): { fresh: boolean; bestBefore: number | null } {
  if (!usable() || !Number.isFinite(percent)) return { fresh: false, bestBefore: null };
  const mem = readJson<ResultMemory>(resultKey(uid));
  const seen = Array.isArray(mem.seen) ? mem.seen : [];
  const best = mem.best && typeof mem.best === "object" ? mem.best : {};
  const before = typeof best[courseId] === "number" ? best[courseId] : null;
  const fresh = !seen.includes(attemptId);
  writeJson(resultKey(uid), {
    seen: fresh ? [...seen, attemptId].slice(-SEEN_KEEP) : seen,
    best: { ...best, [courseId]: Math.max(before ?? 0, percent) },
  });
  return { fresh, bestBefore: before };
}
