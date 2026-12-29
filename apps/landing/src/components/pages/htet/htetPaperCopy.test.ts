import { describe, expect, it } from "vitest";
import { HTET_LEVELS } from "@/lib/data/htetPapers";
import { htetListMeta } from "./htetPaperCopy";

describe("htetListMeta", () => {
  const levels = HTET_LEVELS;
  const byKey = (key: string) => HTET_LEVELS.find((level) => level.key === key)!;
  const years = [2022, 2023, 2024, 2026];

  it("gives every level and year its own title and description, in both languages", () => {
    for (const l of ["en", "hi"] as const) {
      const metas = levels.flatMap((level) => years.map((year) => htetListMeta(l, level.short, year)));
      expect(new Set(metas.map((m) => m.title)).size).toBe(metas.length);
      expect(new Set(metas.map((m) => m.description)).size).toBe(metas.length);
    }
  });

  it("puts the level and year first and stays short enough not to be cut", () => {
    const m = htetListMeta("en", byKey("level-1-prt").short, 2024);
    expect(m.title).toBe("HTET Level 1 PRT 2024 previous year papers");
    expect(m.description).toContain("Level 1 PRT 2024");
    for (const level of levels) for (const year of years) {
      expect(htetListMeta("en", level.short, year).title.length + " | Clear Cutoff".length).toBeLessThanOrEqual(65);
    }
  });

  it("without a year, names only the level and leaves no placeholder behind", () => {
    for (const l of ["en", "hi"] as const) {
      const m = htetListMeta(l, byKey("level-2-tgt").short, null);
      expect(m.title + m.description).not.toMatch(/[{}]/);
      expect(m.title).not.toMatch(/ {2}/);
    }
  });
});
