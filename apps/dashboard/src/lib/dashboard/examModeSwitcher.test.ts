// pnpm --filter dashboard test
import { describe, expect, it } from "vitest";
import { buildDayStrip, buildMeterChart, parseChecklist, stripStartOffset } from "./examModeSwitcher";

// 2026-12-02 (Wednesday) 10:00 IST = 04:30 UTC
const NOW = new Date("2026-12-02T04:30:00Z");
const BOX = { width: 300, height: 100, padX: 8, top: 22, bottom: 30 };

describe("buildDayStrip", () => {
  it("lists the next 7 real days from today, today first", () => {
    const s = buildDayStrip(20, 0, NOW);
    expect(s).toHaveLength(7);
    expect(s[0]).toMatchObject({ date: 2, weekday: 3, isToday: true, isExam: false });
    expect(s[6]).toMatchObject({ date: 8, weekday: 2, isToday: false });
  });
  it("crosses the month boundary", () => {
    const s = buildDayStrip(20, 29, new Date("2026-12-30T04:30:00Z"));
    expect(s.map((d) => d.date)).toEqual([]); // offset 29 > days 20: nothing
    expect(buildDayStrip(20, 0, new Date("2026-12-29T04:30:00Z")).map((d) => d.date)).toEqual([29, 30, 31, 1, 2, 3, 4]);
  });
  it("marks the exam day and stops there", () => {
    const s = buildDayStrip(3, 0, NOW);
    expect(s).toHaveLength(4);
    expect(s[3]).toMatchObject({ date: 5, isExam: true });
    expect(s.filter((d) => d.isExam)).toHaveLength(1);
  });
  it("exam day itself = one cell, today and exam", () => {
    expect(buildDayStrip(0, 0, NOW)).toEqual([{ offset: 0, weekday: 3, date: 2, isToday: true, isExam: true }]);
  });
  it("exactly 7 days left: exam day is outside the strip", () => {
    const s = buildDayStrip(7, 0, NOW);
    expect(s).toHaveLength(7);
    expect(s.some((d) => d.isExam)).toBe(false);
  });
  it("uses the IST calendar day, not UTC (23:00 UTC is already tomorrow in IST)", () => {
    expect(buildDayStrip(5, 0, new Date("2026-12-02T23:00:00Z"))[0].date).toBe(3);
  });
});

describe("stripStartOffset", () => {
  it("starts today inside the mock week, the week before the exam when previewing", () => {
    expect(stripStartOffset(7)).toBe(0);
    expect(stripStartOffset(3)).toBe(0);
    expect(stripStartOffset(20)).toBe(13);
    const s = buildDayStrip(20, stripStartOffset(20), NOW);
    expect(s).toHaveLength(7);
    expect(s.some((d) => d.isExam || d.isToday)).toBe(false);
    expect(s[6].offset).toBe(19);
  });
});

describe("buildMeterChart", () => {
  it("needs 2+ real points", () => {
    expect(buildMeterChart(undefined, 40, 90, BOX)).toBeNull();
    expect(buildMeterChart([], 40, 90, BOX)).toBeNull();
    expect(buildMeterChart([40], 40, 90, BOX)).toBeNull();
  });
  it("draws the trend, higher marks higher up, and the pass line", () => {
    const c = buildMeterChart([30, 40, 50], 50, 90, BOX)!;
    expect(c.points).toHaveLength(3);
    expect(c.points[0].x).toBe(8);
    expect(c.points[2].x).toBe(292);
    expect(c.points[2].y).toBeLessThan(c.points[0].y);
    expect(c.passY).toBeLessThan(c.points[2].y);
    expect(c.passY).toBe(22);
    expect(c.lastValue).toBe(50);
  });
  it("appends today's meter when it differs from the last saved week", () => {
    const c = buildMeterChart([30, 40], 55, 90, BOX)!;
    expect(c.points).toHaveLength(3);
    expect(c.lastValue).toBe(55);
  });
  it("handles a flat series and a meter above the pass mark", () => {
    const flat = buildMeterChart([50, 50], 50, 50, BOX)!;
    expect(flat.points.every((p) => Number.isFinite(p.y))).toBe(true);
    const above = buildMeterChart([60, 70], 70, 50, BOX)!;
    expect(above.passY).toBeGreaterThan(above.last.y);
  });
  it("drops non-numbers", () => {
    expect(buildMeterChart([NaN, "x", 40], 40, 90, BOX)).toBeNull();
  });
});

describe("parseChecklist", () => {
  it("is all unchecked for missing / broken storage", () => {
    expect(parseChecklist(null, 4)).toEqual([false, false, false, false]);
    expect(parseChecklist("{oops", 4)).toEqual([false, false, false, false]);
    expect(parseChecklist('"x"', 2)).toEqual([false, false]);
  });
  it("restores ticks and ignores junk", () => {
    expect(parseChecklist("[true,1,true]", 4)).toEqual([true, false, true, false]);
  });
});
