import { describe, expect, it } from "vitest";
import { afterClaim, isNewBest, momentAllowed, MOMENT_REST_MS, resultMoment, streakMoment } from "./moments";
import { momentsOnFromValue } from "./momentsValue";

const NOW = 1_800_000_000_000;

describe("streakMoment", () => {
  it("fires only on exactly 7 and 30", () => {
    expect(streakMoment(7)).toBe("streak_7");
    expect(streakMoment(30)).toBe("streak_30");
    for (const n of [0, 1, 6, 8, 29, 31, 365, -7, NaN, null, undefined]) expect(streakMoment(n as number)).toBeNull();
  });
});

describe("isNewBest", () => {
  it("needs an earlier best and a strictly higher score", () => {
    expect(isNewBest(80, 70)).toBe(true);
    expect(isNewBest(70, 70)).toBe(false);
    expect(isNewBest(60, 70)).toBe(false);
    expect(isNewBest(80, null)).toBe(false);
    expect(isNewBest(80, 0)).toBe(false);
    expect(isNewBest(NaN, 50)).toBe(false);
    expect(isNewBest(undefined, 50)).toBe(false);
  });
});

describe("resultMoment", () => {
  it("passed beats best score; below the cutoff asks nothing; no pass mark can still give a best score", () => {
    expect(resultMoment(true, 90, 50)).toBe("exam_passed");
    expect(resultMoment(true, 40, null)).toBe("exam_passed");
    expect(resultMoment(false, 90, 50)).toBeNull();
    expect(resultMoment(null, 90, 50)).toBe("best_score");
    expect(resultMoment(null, 40, 50)).toBeNull();
    expect(resultMoment(undefined, undefined, undefined)).toBeNull();
  });
});

describe("momentAllowed / afterClaim", () => {
  it("allows the first ask, then rests for 7 days across all moments", () => {
    let s = {};
    expect(momentAllowed(s, "exam_passed", NOW)).toBe(true);
    s = afterClaim(s, "exam_passed", NOW);
    expect(momentAllowed(s, "best_score", NOW + MOMENT_REST_MS - 1)).toBe(false);
    expect(momentAllowed(s, "best_score", NOW + MOMENT_REST_MS)).toBe(true);
  });
  it("asks each streak milestone only once, even after the rest", () => {
    let s = afterClaim({}, "streak_7", NOW);
    const later = NOW + 30 * MOMENT_REST_MS;
    expect(momentAllowed(s, "streak_7", later)).toBe(false);
    expect(momentAllowed(s, "streak_30", later)).toBe(true);
    s = afterClaim(s, "streak_30", later);
    expect(s.done).toEqual(["streak_7", "streak_30"]);
    expect(momentAllowed(s, "exam_passed", later + MOMENT_REST_MS)).toBe(true);
  });
  it("does not keep a ask blocked forever when the stored time is in the future", () => {
    expect(momentAllowed({ lastAt: NOW + 10 * MOMENT_REST_MS }, "exam_passed", NOW)).toBe(true);
  });
  it("a repeated claim of a milestone does not duplicate it", () => {
    const s = afterClaim(afterClaim({}, "streak_7", NOW), "streak_7", NOW + 1);
    expect(s.done).toEqual(["streak_7"]);
  });
});

describe("flag value", () => {
  it("only the explicit variant turns it on", () => {
    expect(momentsOnFromValue("moments")).toBe(true);
    for (const v of ["control", "", "Moments", "true", null, undefined, 1, true]) expect(momentsOnFromValue(v)).toBe(false);
  });
});
