// pnpm --filter dashboard test
import { describe, expect, it } from "vitest";
import { needsFirstSetup } from "./setupFirstValue";

describe("needsFirstSetup (phase 122)", () => {
  it("a new learner whose only exam has no level yet is eligible", () => {
    expect(needsFirstSetup([{ stage_id: null }])).toBe(true);
    expect(needsFirstSetup([{}])).toBe(true);
  });

  it("several exams, none with a level yet: still eligible", () => {
    expect(needsFirstSetup([{ stage_id: null }, { stage_id: null }])).toBe(true);
  });

  it("once any enrolment has a level the learner keeps today's flow, also for a later exam without a level", () => {
    expect(needsFirstSetup([{ stage_id: 12 }])).toBe(false);
    expect(needsFirstSetup([{ stage_id: 12 }, { stage_id: null }])).toBe(false);
    expect(needsFirstSetup([{ stage_id: null }, { stage_id: "7" }])).toBe(false);
    expect(needsFirstSetup([{ stage_id: 0 }])).toBe(false);
  });

  it("no data / no enrolment is not eligible", () => {
    expect(needsFirstSetup(undefined)).toBe(false);
    expect(needsFirstSetup(null)).toBe(false);
    expect(needsFirstSetup([])).toBe(false);
    expect(needsFirstSetup([null])).toBe(false);
  });
});
