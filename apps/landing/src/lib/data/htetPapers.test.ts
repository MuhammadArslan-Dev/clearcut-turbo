import { describe, expect, it } from "vitest";
import { HTET_PYQ_BASE, htetPyqPaths } from "./htetPapers";

describe("HTET PYQ URL helpers", () => {
  it("uses the client-specified spelling exactly", () => {
    expect(HTET_PYQ_BASE).toBe("/teaching/htet/Pyq-answer_key");
  });

  it("builds the answer key, list and paper paths under it", () => {
    expect(htetPyqPaths.answerKey).toBe("/teaching/htet/Pyq-answer_key");
    expect(htetPyqPaths.list("level-3-pgt", 2024)).toBe("/teaching/htet/Pyq-answer_key/level-3-pgt/2024");
    expect(htetPyqPaths.paper("level-3-pgt", "history", 2024)).toBe("/teaching/htet/Pyq-answer_key/level-3-pgt/history/2024");
  });
});
