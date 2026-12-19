/**
 * Phase 163 (R9): how often the referral asks show (design 1A / 1B / 1C,
 * phase 162 rule "max 1 ask per user per week"). Per user, in localStorage —
 * a cleared browser just sees the ask again, nothing breaks.
 *
 * - Learn banner (client 2026-12-06): shows on every visit to everyone the
 *   program is on for - no weekly rest and no snooze (the banner has no × any
 *   more; an old × snooze stored by the previous card is ignored).
 * - Payment success always shows (the best moment, design 1B) and also counts
 *   as this week's ask.
 * - When the program is off for this user, the summary is not fetched again
 *   for 1 h (so an admin switching it on shows up within the hour).
 */

const DAY = 86_400_000;
const REST = 7 * DAY;
const OFF_RECHECK = 60 * 60 * 1000;
const ZONE_FRESH = 3 * DAY;
const ZONE_KEY = "cc-referral-zone-up-v1";

type AskState = { lastShownAt?: number; snoozeUntil?: number; offUntil?: number };

const key = (uid: string) => `cc-referral-ask-v1:${uid}`;

function read(uid: string): AskState {
  try {
    return JSON.parse(localStorage.getItem(key(uid)) ?? "{}") as AskState;
  } catch {
    return {};
  }
}

function write(uid: string, s: AskState): void {
  try {
    localStorage.setItem(key(uid), JSON.stringify(s));
  } catch {
    /* storage blocked: the ask simply shows again next time */
  }
}

export type AskPlace = "learn" | "payment" | "result";

/** Whether this place may show an ask now. Records the showing (call once per mount). */
export function claimAsk(uid: string, place: AskPlace, now = Date.now()): boolean {
  const s = read(uid);
  if (s.offUntil && now < s.offUntil) return false;
  if (place === "payment") {
    write(uid, { ...s, lastShownAt: now });
    return true;
  }
  // Learn: always (no rest, no snooze).
  write(uid, { ...s, lastShownAt: now });
  return true;
}

export function snoozeAsk(uid: string, now = Date.now()): void {
  write(uid, { ...read(uid), snoozeUntil: now + REST });
}

/** The program is off for this user: do not ask (or fetch) again for an hour. */
export function markProgramOff(uid: string, now = Date.now()): void {
  write(uid, { ...read(uid), offUntil: now + OFF_RECHECK });
}

/** Called when the Cutoff Meter moved UP a zone (lib/analytics/cutoffMeter.ts). */
export function noteZoneUp(now = Date.now()): void {
  try {
    localStorage.setItem(ZONE_KEY, String(now));
  } catch {
    /* ignore */
  }
}

/** A zone-up in the last 3 days: the Learn ask uses the "Study with a friend" copy (design 1C). */
export function recentZoneUp(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(ZONE_KEY));
    return at > 0 && now - at < ZONE_FRESH;
  } catch {
    return false;
  }
}

/** Phase 162-3: is the program marked off for this user right now (the 1 h recheck window of markProgramOff)? */
export function programOffNow(uid: string, now = Date.now()): boolean {
  const s = read(uid);
  return !!s.offUntil && now < s.offUntil;
}
