// pnpm --filter dashboard test
import { describe, expect, it } from "vitest";
import { detectHabits, type HabitQuestion } from "./testHabits";

const q = (user_option: number | null, is_correct: 0 | 1, time_spent: number): HabitQuestion => ({ user_option, is_correct, time_spent });
const right = (t = 40) => q(1, 1, t);
const wrong = (t = 40, option = 2) => q(option, 0, t);
const blank = () => q(null, 0, 0);

describe("detectHabits", () => {
  it("finds nothing in an empty or clean test", () => {
    expect(detectHabits([])).toEqual([]);
    expect(detectHabits(Array.from({ length: 20 }, () => right()))).toEqual([]);
  });

  it("flags wrong answers given in under 10 seconds, only from 3 of them", () => {
    const two = [...Array.from({ length: 10 }, () => right()), wrong(4), wrong(5)];
    expect(detectHabits(two)).toEqual([]);
    const three = [...two, wrong(9, 3)];
    expect(detectHabits(three)).toEqual([{ key: "rushed_wrong", count: 3, sec: 10 }]);
  });

  it("does not call a wrong answer with no recorded time a rush", () => {
    const rows = [...Array.from({ length: 10 }, () => right()), wrong(0), wrong(0), wrong(0, 3)];
    expect(detectHabits(rows).map((h) => h.key)).not.toContain("rushed_wrong");
  });

  it("flags wrong answers that took very long, against the learner's own pace", () => {
    const rows = [...Array.from({ length: 10 }, () => right(30)), wrong(130, 1), wrong(150, 3), wrong(200, 4)];
    // usual 30 s -> 2 x = 60, below the 90 s floor, so the limit is 90 s
    expect(detectHabits(rows)).toEqual([{ key: "slow_wrong", count: 3, sec: 90 }]);
    // a slow solver (usual 80 s) needs more than 160 s
    const slowSolver = [...Array.from({ length: 10 }, () => right(80)), wrong(130, 1), wrong(150, 3), wrong(170, 4)];
    expect(detectHabits(slowSolver).map((h) => h.key)).not.toContain("slow_wrong");
  });

  it("flags blanks in the last 20 % of the paper", () => {
    const rows = [...Array.from({ length: 16 }, () => right()), right(), blank(), blank(), blank()];
    expect(detectHabits(rows)).toEqual([{ key: "late_skips", count: 3, total: 4 }]);
    // blanks early in the paper are not this habit
    const early = [blank(), blank(), blank(), ...Array.from({ length: 17 }, () => right())];
    expect(detectHabits(early)).toEqual([]);
  });

  it("flags one option behind half of the wrong answers", () => {
    const rows = [...Array.from({ length: 10 }, () => right()), wrong(30, 3), wrong(30, 3), wrong(30, 3), wrong(30, 1)];
    expect(detectHabits(rows)).toEqual([{ key: "same_wrong_option", count: 3, wrong: 4, option: 3 }]);
    const spread = [...Array.from({ length: 10 }, () => right()), wrong(30, 3), wrong(30, 3), wrong(30, 1), wrong(30, 2), wrong(30, 4)];
    expect(detectHabits(spread)).toEqual([]);
  });

  it("returns at most 3 habits, the biggest first", () => {
    const rows = [
      ...Array.from({ length: 6 }, () => right(30)),
      wrong(3, 2), wrong(4, 2), wrong(5, 2), wrong(6, 2), wrong(7, 2), // rushed (5) and same option (5 of 8)
      wrong(120, 1), wrong(130, 3), wrong(140, 4), // slow (3)
      blank(), blank(), blank(), // late skips (3)
    ];
    const habits = detectHabits(rows);
    expect(habits).toHaveLength(3);
    expect(habits[0].count).toBe(5);
  });
});
