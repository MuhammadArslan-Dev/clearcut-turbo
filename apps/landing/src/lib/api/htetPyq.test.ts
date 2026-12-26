import { describe, expect, it } from "vitest";
import { catalogSubjects, catalogYears, type HtetCatalog } from "./htetPyq";

const files = (question: boolean, sample: boolean, key: boolean) => ({ question, sample, key });

// Shaped like the backend list: only entries that have at least one file are present.
const catalog: HtetCatalog = {
  "level-1-prt": [{ slug: "all-subjects", name: "All subjects (one paper)", years: [{ year: 2024, files: files(true, false, false) }, { year: 2022, files: files(true, false, false) }] }],
  "level-3-pgt": [
    { slug: "political-science", name: "Political Science", years: [{ year: 2026, files: files(true, true, true) }] },
    { slug: "history", name: "History", years: [{ year: 2025, files: files(true, false, true) }] },
  ],
};

describe("HTET catalog helpers", () => {
  it("lists only years that have files, newest first", () => {
    expect(catalogYears(catalog, "level-1-prt")).toEqual([2024, 2022]);
    expect(catalogYears(catalog, "level-3-pgt")).toEqual([2026, 2025]);
  });

  it("returns no years for a level with no data, so the page shows Coming soon", () => {
    expect(catalogYears(catalog, "level-2-tgt")).toEqual([]);
  });

  it("lists only the subjects that have files for the chosen year, with their own files", () => {
    expect(catalogSubjects(catalog, "level-3-pgt", 2026)).toEqual([{ slug: "political-science", name: "Political Science", files: files(true, true, true) }]);
    expect(catalogSubjects(catalog, "level-3-pgt", 2025)).toEqual([{ slug: "history", name: "History", files: files(true, false, true) }]);
    expect(catalogSubjects(catalog, "level-3-pgt", 2024)).toEqual([]);
  });
});
