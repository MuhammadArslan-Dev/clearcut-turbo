// pnpm --filter dashboard test
import { describe, expect, it } from "vitest";
import { groupExams, istYearMonth } from "./examsCalendar";
import { daysToExam, examCalendarDate } from "./courseCardMeta";

// 2026-12-02 10:00 IST = 04:30 UTC
const NOW = new Date("2026-12-02T04:30:00Z");
const ex = (name: string, date?: string) => ({ name, metadata: date === undefined ? {} : { exam_date: date } });
const names = (l: { exam: { name: string } }[]) => l.map((x) => x.exam.name);

describe("examCalendarDate", () => {
  it("returns the calendar parts, weekday and signed days", () => {
    expect(examCalendarDate({ exam_date: "20 December 2026" }, NOW)).toEqual({
      year: 2026, month: 11, day: 20, weekday: 0, days: 18, // Sunday
    });
    expect(examCalendarDate({ exam_date: "29 September 2026" }, NOW)?.days).toBe(-64);
  });
  it("is null for missing / Upcoming / garbage", () => {
    expect(examCalendarDate({}, NOW)).toBeNull();
    expect(examCalendarDate({ exam_date: "Upcoming" }, NOW)).toBeNull();
    expect(examCalendarDate({ exam_date: "soon-ish" }, NOW)).toBeNull();
    expect(examCalendarDate(null, NOW)).toBeNull();
  });
  it("reads double-encoded metadata", () => {
    expect(examCalendarDate(JSON.stringify(JSON.stringify({ exam_date: "12 December 2026" })), NOW)?.days).toBe(10);
  });
  it("daysToExam stays null for the past and 0 on the day (behaviour kept)", () => {
    expect(daysToExam({ exam_date: "2 December 2026" }, NOW)).toBe(0);
    expect(daysToExam({ exam_date: "1 December 2026" }, NOW)).toBeNull();
  });
});

describe("groupExams", () => {
  it("splits into this month / later months / TBA / held", () => {
    const g = groupExams(
      [
        ex("rrb", "20 December 2026"),
        ex("ctet", "12 December 2026"),
        ex("jan", "15 January 2027"),
        ex("jan2", "3 January 2027"),
        ex("feb", "1 February 2027"),
        ex("reet", "Upcoming"),
        ex("nodate"),
        ex("uptet", "2 July 2026"),
        ex("utet", "29 September 2026"),
      ],
      NOW,
    );
    expect(names(g.thisMonth)).toEqual(["ctet", "rrb"]); // soonest first
    expect(g.later.map((m) => m.key)).toEqual(["2027-01", "2027-02"]);
    expect(names(g.later[0].items)).toEqual(["jan2", "jan"]);
    expect(names(g.tba)).toEqual(["reet", "nodate"]);
    expect(names(g.held)).toEqual(["utet", "uptet"]); // most recent first
  });
  it("exam day is in This month; yesterday is Held", () => {
    const g = groupExams([ex("today", "2 December 2026"), ex("yday", "1 December 2026")], NOW);
    expect(names(g.thisMonth)).toEqual(["today"]);
    expect(names(g.held)).toEqual(["yday"]);
  });
  it("an exam earlier this month that already passed is Held", () => {
    const g = groupExams([ex("early", "1 December 2026")], new Date("2026-12-20T04:30:00Z"));
    expect(g.thisMonth).toHaveLength(0);
    expect(names(g.held)).toEqual(["early"]);
  });
  it("uses the IST month: 31 Dec 20:00 UTC is already January in IST", () => {
    const now = new Date("2026-12-31T20:00:00Z"); // 1 Jan 2027 01:30 IST
    expect(istYearMonth(now)).toEqual({ year: 2027, month: 0 });
    const g = groupExams([ex("jan5", "5 January 2027"), ex("dec31", "31 December 2026")], now);
    expect(names(g.thisMonth)).toEqual(["jan5"]);
    expect(names(g.held)).toEqual(["dec31"]);
  });
  it("year change: December into next January groups", () => {
    const g = groupExams([ex("a", "10 January 2027")], NOW);
    expect(g.later[0]).toMatchObject({ key: "2027-01", year: 2027, month: 0 });
  });
  it("empty list gives empty groups", () => {
    expect(groupExams([], NOW)).toEqual({ thisMonth: [], later: [], tba: [], held: [] });
  });
});
