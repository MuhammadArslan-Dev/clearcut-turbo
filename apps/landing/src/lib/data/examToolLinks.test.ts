import { describe, expect, it } from "vitest";
import { examToolLinks } from "./examToolLinks";

describe("examToolLinks", () => {
  it("links UPTET's resizer and age calculator, locale-prefixed like the Tools URLs", () => {
    expect(examToolLinks("uptet", "en")).toEqual([
      { kind: "resizer", href: "https://clearcutoff.in/tools/resizer/up-tet" },
      { kind: "ageCalculator", href: "https://clearcutoff.in/tools/age-eligibility-calculator/uptet" },
    ]);
    expect(examToolLinks("uptet", "hi").map((l) => l.href)).toEqual([
      "https://clearcutoff.in/hi/tools/resizer/up-tet",
      "https://clearcutoff.in/hi/tools/age-eligibility-calculator/uptet",
    ]);
    expect(examToolLinks("UPTET", "mr")[0].href).toBe("https://clearcutoff.in/mr/tools/resizer/up-tet");
  });

  it("returns nothing for an exam without configured links", () => {
    expect(examToolLinks("htet", "en")).toEqual([]);
    expect(examToolLinks("", "en")).toEqual([]);
  });
});
