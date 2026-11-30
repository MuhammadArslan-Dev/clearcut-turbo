import { describe, expect, it } from "vitest";
import { ageCalculatorCrossLinksFrom, coursePathFor, courseUrl } from "./examCrossLinks";

const PATHS = { "up-tet": "/exam/uptet-preparation" };

describe("coursePathFor", () => {
  it("returns the configured course path", () => {
    expect(coursePathFor("up-tet", PATHS)).toBe("/exam/uptet-preparation");
    expect(coursePathFor("UP-TET", PATHS)).toBe("/exam/uptet-preparation");
  });
  it("returns undefined for exams without one (template exams keep their sheet link)", () => {
    expect(coursePathFor("htet", PATHS)).toBeUndefined();
  });
  it("the shipped config links UPTET", () => {
    expect(coursePathFor("up-tet")).toBe("/exam/uptet-preparation");
  });
});

describe("courseUrl", () => {
  it("prefixes /hi and /mr, not English", () => {
    expect(courseUrl("/exam/uptet-preparation", "en")).toBe("https://clearcutoff.in/exam/uptet-preparation");
    expect(courseUrl("/exam/uptet-preparation", "hi")).toBe("https://clearcutoff.in/hi/exam/uptet-preparation");
    expect(courseUrl("/exam/uptet-preparation", "mr")).toBe("https://clearcutoff.in/mr/exam/uptet-preparation");
  });
});

describe("ageCalculatorCrossLinksFrom", () => {
  const resizers = ["htet", "up-tet", "up-tgt"];
  it("maps the age calculator's hyphen-less slug to the resizer exam", () => {
    expect(ageCalculatorCrossLinksFrom("uptet", resizers, PATHS)).toEqual({
      resizerSlug: "up-tet",
      coursePath: "/exam/uptet-preparation",
    });
  });
  it("nothing for an exam without a course path, or without a resizer page", () => {
    expect(ageCalculatorCrossLinksFrom("htet", resizers, PATHS)).toBeUndefined();
    expect(ageCalculatorCrossLinksFrom("uptet", ["htet"], PATHS)).toBeUndefined();
  });
});
