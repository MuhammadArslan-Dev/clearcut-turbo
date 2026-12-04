// pnpm --filter dashboard test
import { describe, expect, it } from "vitest";
import type { DailyTestHistoryItem } from "@/lib/api/dailyTests";
import type { TodayGoals } from "./cutoffMeter";
import { durationParts, parseDoneCardVariant, istDateKey, isTodaysTestDone, learnPlanStorageKey, LEARN_DEFAULT_PLAN, nextGoalIndex, parseSavedPlan, planPriceDisplay, todaysDailyTest, todaysScore } from "./learnPriority";

// 2026-12-02 10:00 IST = 04:30 UTC
const NOW = new Date("2026-12-02T04:30:00Z");

const item = (p: Partial<DailyTestHistoryItem>): DailyTestHistoryItem => ({
  test_id: "t",
  test_date: "2026-12-02",
  total_questions: 10,
  locked: false,
  attempted: false,
  in_progress: false,
  score: null,
  attempt_id: null,
  ...p,
});

const goal = (key: keyof TodayGoals, p: { completed_today?: boolean; status?: "todo" | "locked" | "none" } = {}) => ({
  key,
  status: p.status ?? "todo",
  locked: p.status === "locked",
  completed_today: p.completed_today ?? false,
  today_count: 0,
  progress: { done: 0, total: 10 },
});
const goals = (a = {}, b = {}, c = {}) =>
  ({ next_topic: goal("next_topic", a), sectional_test: goal("sectional_test", b), full_length_test: goal("full_length_test", c) }) as TodayGoals;

describe("istDateKey", () => {
  it("uses the India date, not UTC", () => {
    // 2026-12-01 20:00 UTC = 2026-12-02 01:30 IST
    expect(istDateKey(new Date("2026-12-01T20:00:00Z"))).toBe("2026-12-02");
    expect(istDateKey(new Date("2026-12-01T18:00:00Z"))).toBe("2026-12-01");
    expect(istDateKey(NOW)).toBe("2026-12-02");
  });
});

describe("todaysDailyTest / isTodaysTestDone", () => {
  it("returns the latest test only when it is today's", () => {
    const tests = [item({ test_date: "2026-12-01", attempted: true }), item({ test_date: "2026-12-02" })];
    expect(todaysDailyTest(tests, NOW)?.test_date).toBe("2026-12-02");
    expect(isTodaysTestDone(tests, NOW)).toBe(false);
  });
  it("yesterday's attempted test is not today's", () => {
    const tests = [item({ test_date: "2026-12-01", attempted: true })];
    expect(todaysDailyTest(tests, NOW)).toBeNull();
    expect(isTodaysTestDone(tests, NOW)).toBe(false);
  });
  it("today's attempted test = done", () => {
    expect(isTodaysTestDone([item({ attempted: true })], NOW)).toBe(true);
  });
  it("accepts a datetime string", () => {
    expect(isTodaysTestDone([item({ test_date: "2026-12-02 00:00:00", attempted: true })], NOW)).toBe(true);
  });
  it("empty / missing history", () => {
    expect(todaysDailyTest([], NOW)).toBeNull();
    expect(todaysDailyTest(undefined, NOW)).toBeNull();
    expect(isTodaysTestDone(null, NOW)).toBe(false);
  });
});

describe("todaysScore", () => {
  it("prefers the best attempt", () => {
    expect(todaysScore(item({ attempted: true, score: 4, best_score: { score: 7, total_questions: 10 } }))).toEqual({ score: 7, total: 10 });
  });
  it("falls back to the score", () => {
    expect(todaysScore(item({ attempted: true, score: 0 }))).toEqual({ score: 0, total: 10 });
  });
  it("nothing known / not attempted -> null", () => {
    expect(todaysScore(item({ attempted: true }))).toBeNull();
    expect(todaysScore(item({ score: 5 }))).toBeNull();
    expect(todaysScore(null)).toBeNull();
  });
});

describe("planPriceDisplay", () => {
  const S = {
    "1month": { current: 299, newDesign: 499 },
    "1month-onetime": { current: 499, newDesign: 499 },
    "1year": { current: 999, newDesign: 999 },
  };
  it("struck original on every plan, from the chosen design's reference prices", () => {
    expect(planPriceDisplay("1month-onetime", 139, S)).toEqual({ price: 139, original: 499 });
    expect(planPriceDisplay("1month", 99, S)).toEqual({ price: 99, original: 299 });
    expect(planPriceDisplay("1month", 99, S, "newDesign")).toEqual({ price: 99, original: 499 });
  });
  it("no strike when the original is not above the price", () => {
    expect(planPriceDisplay("1month-onetime", 499, S)).toEqual({ price: 499, original: null });
    expect(planPriceDisplay("1month-onetime", 600, S).original).toBeNull();
  });
  it("live constants (control design): 299 / 499 / 999", () => {
    expect(planPriceDisplay("1month", 99)).toEqual({ price: 99, original: 299 });
    expect(planPriceDisplay("1month-onetime", 139)).toEqual({ price: 139, original: 499 });
    expect(planPriceDisplay("1year", 699)).toEqual({ price: 699, original: 999 });
  });
});

describe("nextGoalIndex", () => {
  it("first row that is not done and has something to open", () => {
    expect(nextGoalIndex(goals())).toBe(0);
    expect(nextGoalIndex(goals({ completed_today: true }))).toBe(1);
    expect(nextGoalIndex(goals({ status: "none" }, { completed_today: true }))).toBe(2);
  });
  it("a locked row can be next (it leads to the unlock page)", () => {
    expect(nextGoalIndex(goals({ completed_today: true }, { status: "locked" }))).toBe(1);
  });
  it("all done or nothing left -> -1", () => {
    expect(nextGoalIndex(goals({ completed_today: true }, { completed_today: true }, { status: "none" }))).toBe(-1);
    expect(nextGoalIndex(undefined)).toBe(-1);
  });
});

describe("parseSavedPlan / learnPlanStorageKey", () => {
  it("accepts only plans the ticket offers", () => {
    expect(parseSavedPlan("1year")).toBe("1year");
    expect(parseSavedPlan("1month-onetime")).toBe("1month-onetime");
    expect(parseSavedPlan("1month")).toBe("1month");
  });
  it("unknown, removed, junk or nothing -> null (caller falls back to the Recommended plan)", () => {
    expect(parseSavedPlan("6months")).toBeNull();
    expect(parseSavedPlan("3months")).toBeNull();
    expect(parseSavedPlan("")).toBeNull();
    expect(parseSavedPlan(null)).toBeNull();
    expect(parseSavedPlan(undefined)).toBeNull();
    expect(parseSavedPlan('"1year"')).toBeNull();
    expect(LEARN_DEFAULT_PLAN).toBe("1month");
  });
  it("one key per course", () => {
    expect(learnPlanStorageKey("6b086ea04eb63")).toBe("cc-learn-plan-v1:6b086ea04eb63");
    expect(learnPlanStorageKey("a")).not.toBe(learnPlanStorageKey("b"));
  });
});

describe("parseDoneCardVariant / durationParts", () => {
  it("only a, b, c (any case) select a design", () => {
    expect(parseDoneCardVariant("a")).toBe("a");
    expect(parseDoneCardVariant(" B ")).toBe("b");
    expect(parseDoneCardVariant("c")).toBe("c");
    expect(parseDoneCardVariant("d")).toBeNull();
    expect(parseDoneCardVariant("default")).toBeNull();
    expect(parseDoneCardVariant(null)).toBeNull();
  });
  it("seconds -> minutes + seconds", () => {
    expect(durationParts(372)).toEqual({ m: 6, s: 12 });
    expect(durationParts(59.6)).toEqual({ m: 1, s: 0 });
    expect(durationParts(0)).toEqual({ m: 0, s: 0 });
    expect(durationParts(null)).toBeNull();
    expect(durationParts(-3)).toBeNull();
    expect(durationParts(Number.NaN)).toBeNull();
  });
});
