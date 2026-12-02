// pnpm --filter dashboard test
import { describe, expect, it } from "vitest";
import { EXAM_MODE_MAX_DAYS, examModeStage, examModeState } from "./examMode";

// 2026-12-02 10:00 IST = 04:30 UTC
const NOW = new Date("2026-12-02T04:30:00Z");
const meta = (date: string) => ({ exam_date: date });
// exam date N calendar days after NOW (IST day 2 Dec 2026)
const inDays = (n: number) => {
  const d = new Date(Date.UTC(2026, 11, 2 + n));
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });
};

describe("examModeState (Exam Date widget visibility)", () => {
  it("is hidden at exactly 30 days", () => {
    expect(examModeState(meta(inDays(30)), NOW)).toBeNull();
  });
  it("is shown at 29 days", () => {
    expect(examModeState(meta(inDays(29)), NOW)).toMatchObject({ days: 29, stage: "build" });
  });
  it("is shown on the exam day (0 days)", () => {
    expect(examModeState(meta(inDays(0)), NOW)).toMatchObject({ days: 0, stage: "revise" });
  });
  it("is hidden the day after the exam", () => {
    expect(examModeState(meta(inDays(-1)), NOW)).toBeNull();
  });
  it("is hidden for a missing, Upcoming or unreadable date", () => {
    expect(examModeState({}, NOW)).toBeNull();
    expect(examModeState(null, NOW)).toBeNull();
    expect(examModeState(meta("Upcoming"), NOW)).toBeNull();
    expect(examModeState(meta("sometime"), NOW)).toBeNull();
  });
  it("accepts double-encoded metadata (synced JSON columns)", () => {
    expect(examModeState(JSON.stringify(meta(inDays(12))), NOW)).toMatchObject({ days: 12 });
  });
  it("uses the IST calendar day: 23:50 IST the day before is 1 day left, not 0", () => {
    const lateNight = new Date("2026-12-03T18:20:00Z"); // 3 Dec 23:50 IST
    expect(examModeState(meta("4 December 2026"), lateNight)).toMatchObject({ days: 1 });
    const justAfter = new Date("2026-12-03T18:40:00Z"); // 4 Dec 00:10 IST
    expect(examModeState(meta("4 December 2026"), justAfter)).toMatchObject({ days: 0 });
  });
  it("max is 30", () => expect(EXAM_MODE_MAX_DAYS).toBe(30));
});

describe("examModeStage", () => {
  it.each([
    [29, 0],
    [8, 0],
    [7, 1],
    [3, 1],
    [2, 2],
    [0, 2],
  ])("%i days -> stage %i", (days, idx) => expect(examModeStage(days).stageIndex).toBe(idx));
});
