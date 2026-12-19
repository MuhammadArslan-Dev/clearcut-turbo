import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canShowMoment, claimMoment, noteResult } from "./momentState";
import { markProgramOff } from "./askState";
import { MOMENT_REST_MS } from "./moments";

function stubStorage(blocked = false) {
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    setItem: (k: string, v: string) => {
      if (blocked) throw new Error("blocked");
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  });
  return data;
}

const NOW = 1_800_000_000_000;
beforeEach(() => void stubStorage());
afterEach(() => vi.unstubAllGlobals());

describe("noteResult", () => {
  it("is fresh once per attempt and remembers the best per course", () => {
    expect(noteResult("u", "c1", "a1", 60)).toEqual({ fresh: true, bestBefore: null });
    expect(noteResult("u", "c1", "a2", 80)).toEqual({ fresh: true, bestBefore: 60 });
    expect(noteResult("u", "c1", "a2", 80)).toEqual({ fresh: false, bestBefore: 80 });
    expect(noteResult("u", "c1", "a3", 50)).toEqual({ fresh: true, bestBefore: 80 }); // a lower score keeps the best
    expect(noteResult("u", "c2", "a4", 10)).toEqual({ fresh: true, bestBefore: null }); // another course
    expect(noteResult("other", "c1", "a5", 99)).toEqual({ fresh: true, bestBefore: null }); // another learner
  });
  it("survives corrupt stored data and a non-finite score", () => {
    localStorage.setItem("cc-referral-result-v1:u", "{not json");
    expect(noteResult("u", "c1", "a1", 40)).toEqual({ fresh: true, bestBefore: null });
    localStorage.setItem("cc-referral-result-v1:u", "[1,2]");
    expect(noteResult("u", "c1", "a2", 40).fresh).toBe(true);
    expect(noteResult("u", "c1", "a3", Number.NaN)).toEqual({ fresh: false, bestBefore: null });
  });
});

describe("canShowMoment / claimMoment", () => {
  it("allows, then rests a week, and asks each streak milestone once", () => {
    expect(canShowMoment("u", "streak_7", NOW)).toBe(true);
    claimMoment("u", "streak_7", NOW);
    expect(canShowMoment("u", "exam_passed", NOW + 1000)).toBe(false);
    expect(canShowMoment("u", "streak_7", NOW + 9 * MOMENT_REST_MS)).toBe(false);
    expect(canShowMoment("u", "exam_passed", NOW + MOMENT_REST_MS)).toBe(true);
  });
  it("shows nothing while the program is marked off for this browser", () => {
    markProgramOff("u", NOW);
    expect(canShowMoment("u", "exam_passed", NOW + 1000)).toBe(false);
    expect(canShowMoment("u", "exam_passed", NOW + 2 * 60 * 60 * 1000)).toBe(true);
  });
  it("shows nothing at all when storage is blocked (the weekly limit could not be kept)", () => {
    stubStorage(true);
    expect(canShowMoment("u", "exam_passed", NOW)).toBe(false);
    expect(noteResult("u", "c1", "a1", 90)).toEqual({ fresh: false, bestBefore: null });
  });
});
