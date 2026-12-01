// pnpm --filter dashboard test
import { describe, expect, it } from "vitest";
import type { CutoffMeterSummary } from "@/lib/dashboard/cutoffMeter";
import { meterReading } from "@/lib/dashboard/meterReading";
import { daysToExam } from "@/lib/dashboard/courseCardMeta";
import {
  COUNTDOWN_MAX_DAYS,
  countdownDays,
  PAYMENT_DESIGN_CONTROL,
  PAYMENT_DESIGN_FLAG,
  PAYMENT_DESIGN_NEW,
  meterState,
  paymentDesignFromValue,
  shortLevelLabel,
} from "./paymentDesign";

function summary(over: Partial<CutoffMeterSummary> = {}): CutoffMeterSummary {
  return {
    locked: false,
    meter: 64,
    max_marks: 150,
    pass_mark: 90,
    gap: 26,
    colour: "red",
    confidence: "medium",
    counted_answers: 40,
    unlock_answers: 5,
    change: null,
    model_version: "v1",
    computed_at: null,
    zone: "needs_work",
    early: false,
    idle_days: 0,
    last_answer_at: null,
    cooling: { active: false, decay: 0 },
    display_meter: 64,
    display_gap: 26,
    ...over,
  };
}

describe("paymentDesignFromValue (phase 140)", () => {
  it("only the explicit new_design shows the new page", () => {
    expect(paymentDesignFromValue(PAYMENT_DESIGN_NEW)).toBe(PAYMENT_DESIGN_NEW);
    expect(paymentDesignFromValue(PAYMENT_DESIGN_CONTROL)).toBe(PAYMENT_DESIGN_CONTROL);
  });

  it("every failure path is the current page", () => {
    for (const odd of [undefined, null, "", " ", "NEW_DESIGN", "new-design", "new", "1", 1, true, {}, []]) {
      expect(paymentDesignFromValue(odd)).toBe(PAYMENT_DESIGN_CONTROL);
    }
  });

  it("uses the agreed flag name", () => {
    expect(PAYMENT_DESIGN_FLAG).toBe("dash_all_payment_design_202612");
    expect(PAYMENT_DESIGN_FLAG).toMatch(/^[a-z]+_(all|[a-z0-9]+)_[a-z0-9_]+_\d{6}$/);
  });
});

describe("meterReading (shared with MyCourseCard)", () => {
  it("uses the display fields and the card's rounding", () => {
    const r = meterReading(summary({ meter: 70, display_meter: 63.6, gap: 20, display_gap: 26.4, pass_mark: 89.6 }));
    expect(r).toMatchObject({ locked: false, value: 64, gap: 26.4, pass: 90, marksToGo: 27, marksAbove: 0, max: 150 });
  });
  it("falls back to meter / gap when there is no display value", () => {
    const r = meterReading(summary({ display_meter: null, display_gap: null, meter: 95.4, gap: -5.4 }));
    expect(r).toMatchObject({ value: 95, marksToGo: 0, marksAbove: 5 });
  });
  it("locked when the backend says so or there is no score; cooling never while locked", () => {
    expect(meterReading(summary({ locked: true, cooling: { active: true, decay: 3 } }))).toMatchObject({ locked: true, cooling: false });
    expect(meterReading(summary({ meter: null })).locked).toBe(true);
  });
  it("unlock questions default to 5", () => {
    expect(meterReading(summary()).toUnlock).toBe(5);
    expect(meterReading(summary({ unlock_min_test_questions: 10 })).toUnlock).toBe(10);
  });
});

describe("meterState", () => {
  it("off / unknown / locked", () => {
    expect(meterState(false, summary())).toBe("off");
    expect(meterState(true, undefined)).toBe("unknown");
    expect(meterState(undefined, null)).toBe("unknown");
    expect(meterState(true, summary({ locked: true }))).toBe("locked");
  });
  it("below / near / above on a 150-mark paper (near = within 15 marks)", () => {
    expect(meterState(true, summary({ display_gap: 26 }))).toBe("below");
    expect(meterState(true, summary({ display_gap: 15 }))).toBe("near");
    expect(meterState(true, summary({ display_gap: 0.4 }))).toBe("near");
    expect(meterState(true, summary({ display_gap: 0 }))).toBe("above");
    expect(meterState(true, summary({ display_gap: -12 }))).toBe("above");
  });
  it("near scales with the paper total", () => {
    // 300 marks: "almost" is 30 marks wide.
    expect(meterState(true, summary({ max_marks: 300, pass_mark: 180, display_gap: 29 }))).toBe("near");
    expect(meterState(true, summary({ max_marks: 300, pass_mark: 180, display_gap: 31 }))).toBe("below");
  });
});

describe("countdownDays (headline rule: 0-90 days)", () => {
  it("shows 0 (exam day), 89 and 90", () => {
    expect(COUNTDOWN_MAX_DAYS).toBe(90);
    expect(countdownDays(0)).toBe(0);
    expect(countdownDays(89)).toBe(89);
    expect(countdownDays(90)).toBe(90);
  });
  it("hides 91+, past and missing dates (existing headline)", () => {
    expect(countdownDays(91)).toBeNull();
    expect(countdownDays(400)).toBeNull();
    expect(countdownDays(-1)).toBeNull();
    expect(countdownDays(null)).toBeNull();
    expect(countdownDays(undefined)).toBeNull();
    expect(countdownDays(Number.NaN)).toBeNull();
  });
  it("works end to end with daysToExam (IST calendar days)", () => {
    const now = new Date("2026-12-01T06:00:00Z"); // 11:30 IST
    expect(countdownDays(daysToExam('{"exam_date":"01 March 2027"}', now))).toBe(90);
    expect(countdownDays(daysToExam('{"exam_date":"02 March 2027"}', now))).toBeNull();
    expect(countdownDays(daysToExam('{"exam_date":"30 November 2026"}', now))).toBeNull();
    expect(countdownDays(daysToExam('{"exam_date":"Upcoming"}', now))).toBeNull();
    expect(countdownDays(daysToExam(null, now))).toBeNull();
  });
});

describe("shortLevelLabel", () => {
  it("takes the bracketed short name, else the whole name", () => {
    expect(shortLevelLabel("Level 1 (PRT)")).toBe("PRT");
    expect(shortLevelLabel(" Level 3 (PGT) ")).toBe("PGT");
    expect(shortLevelLabel("Paper 1")).toBe("Paper 1");
    expect(shortLevelLabel("HPTGT")).toBe("HPTGT");
  });
});
