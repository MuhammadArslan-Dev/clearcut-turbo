import { describe, expect, it } from "vitest";
import { matchExamSegment } from "./exam-segment";

// Shape of the live CMS /api/exams list (2026-11-30, subset).
const EXAMS = [
  { exam_id: "teaching_UGCNET", short_name: "UGC" },
  { exam_id: "teaching_UPTGT", short_name: "UP TGT" },
  { exam_id: "teaching_PSTET", short_name: "PSTET" },
  { exam_id: "teaching_BSTET", short_name: "Bihar STET" },
  { exam_id: "teaching_UPTET", short_name: "UPTET" },
  { exam_id: "teaching_CTET", short_name: "CTET" },
  { exam_id: "teaching_HTET", short_name: "HTET" },
];

const id = (segment: string) => matchExamSegment(EXAMS, segment)?.exam_id ?? null;

describe("matchExamSegment", () => {
  it("resolves the URL forms the blog links use", () => {
    expect(id("ctet")).toBe("teaching_CTET");
    expect(id("uptet")).toBe("teaching_UPTET");
    expect(id("up-tet")).toBe("teaching_UPTET");
    expect(id("up-tgt")).toBe("teaching_UPTGT");
    expect(id("bihar-stet")).toBe("teaching_BSTET");
    expect(id("ugc")).toBe("teaching_UGCNET");
    expect(id("ugcnet")).toBe("teaching_UGCNET");
    expect(id("teaching_CTET")).toBe("teaching_CTET");
    expect(id("CTET")).toBe("teaching_CTET");
  });

  it("does not accept a segment that only ends an exam_id", () => {
    expect(id("tet")).toBeNull();
    expect(id("et")).toBeNull();
    expect(id("stet")).toBeNull();
  });

  it("returns null for unknown or empty segments", () => {
    expect(id("foobarxyz")).toBeNull();
    expect(id("")).toBeNull();
    expect(matchExamSegment([], "ctet")).toBeNull();
  });
});
