/**
 * Phase 160-3: the test habits shown on the Summary tab of the exam report. Pure rules over the
 * per-question rows the report already has (order, chosen option, correct, seconds spent). No
 * request, no storage. Answer changes are not stored anywhere yet, so there is no habit for them.
 */
export interface HabitQuestion {
  /** 1-based option the learner chose; null = not answered. */
  user_option: number | null | undefined;
  is_correct: number | boolean | null | undefined;
  /** Seconds spent on the question (accumulated). */
  time_spent: number | null | undefined;
}

export type Habit =
  | { key: "rushed_wrong"; count: number; sec: number }
  | { key: "slow_wrong"; count: number; sec: number }
  | { key: "late_skips"; count: number; total: number }
  | { key: "same_wrong_option"; count: number; wrong: number; option: number };

/** A wrong answer given faster than this was probably not read. */
export const RUSH_SEC = 10;
/** A wrong answer that took longer than this (or twice the usual time, if more) cost time for nothing. */
export const SLOW_MIN_SEC = 90;
/** The last share of the paper checked for blank answers. */
export const LATE_SHARE = 0.2;
/** Enough instances to call it a habit rather than chance. */
export const MIN_COUNT = 3;
/** One option holding at least this share of the wrong answers. */
export const SAME_OPTION_SHARE = 0.5;
export const MAX_HABITS = 3;

const answered = (q: HabitQuestion) => q.user_option != null;
const isWrong = (q: HabitQuestion) => answered(q) && !Number(q.is_correct);
const secs = (q: HabitQuestion) => Number(q.time_spent ?? 0);

function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** The learner's habits in this test, strongest first, at most MAX_HABITS. `questions` in paper order. */
export function detectHabits(questions: HabitQuestion[]): Habit[] {
  const total = questions.length;
  if (total === 0) return [];
  const found: { habit: Habit; weight: number }[] = [];
  const wrong = questions.filter(isWrong);

  // Time is only trusted when it was recorded for the question (0 = no time kept).
  const rushed = wrong.filter((q) => secs(q) > 0 && secs(q) < RUSH_SEC);
  if (rushed.length >= MIN_COUNT) found.push({ habit: { key: "rushed_wrong", count: rushed.length, sec: RUSH_SEC }, weight: rushed.length });

  const usual = median(questions.filter((q) => answered(q) && secs(q) > 0).map(secs));
  const slowSec = Math.max(SLOW_MIN_SEC, Math.round(usual * 2));
  const slow = wrong.filter((q) => secs(q) > slowSec);
  if (slow.length >= MIN_COUNT) found.push({ habit: { key: "slow_wrong", count: slow.length, sec: slowSec }, weight: slow.length });

  const lastN = Math.max(1, Math.round(total * LATE_SHARE));
  const blank = questions.slice(-lastN).filter((q) => !answered(q)).length;
  if (blank >= MIN_COUNT && blank / lastN >= 0.5) found.push({ habit: { key: "late_skips", count: blank, total: lastN }, weight: blank });

  const byOption = new Map<number, number>();
  for (const q of wrong) byOption.set(Number(q.user_option), (byOption.get(Number(q.user_option)) ?? 0) + 1);
  const [topOption, topCount] = [...byOption.entries()].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
  if (wrong.length >= MIN_COUNT + 1 && topCount >= MIN_COUNT && topCount / wrong.length >= SAME_OPTION_SHARE) {
    found.push({ habit: { key: "same_wrong_option", count: topCount, wrong: wrong.length, option: topOption }, weight: topCount });
  }

  return found
    .sort((a, b) => b.weight - a.weight)
    .slice(0, MAX_HABITS)
    .map((f) => f.habit);
}
