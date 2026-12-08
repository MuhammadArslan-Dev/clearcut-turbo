import { apiFetch } from "@/lib/api/client";

/**
 * Phase 157: the Learn page mastery read (`GET /v2/learn/mastery?course=CODE`, own data only).
 * The backend returns 404 while RATINGS_ENABLED is off or the course is not the caller's, so the
 * hook simply has no data and the card hides — see useLearnMastery.
 */
export type MasteryLabel = "strong" | "theek" | "weak" | "abhi_pata_nahi";

export interface MasteryChapter {
  chapter_id: number;
  name: string;
  /** How many of this student's answers fed the rating. */
  answers: number;
  /** 0–100, or null when there are too few answers to score (label is then "abhi_pata_nahi"). */
  mastery: number | null;
  label: MasteryLabel | string;
  /** Marks at stake on this chapter (null when not yet known). */
  priority: number | null;
  gain: number | null;
}

export interface MasterySubject {
  section_id: number;
  name: string;
  marks: number;
  chapters: MasteryChapter[];
}

/** A top "focus here" chapter — the backend already sorts and trims these to the few that matter most. */
export interface MasteryPriority extends MasteryChapter {
  section_id: number;
  section_name: string;
}

export interface LearnMasteryData {
  course: string;
  exam_id: number;
  subjects: MasterySubject[];
  priorities: MasteryPriority[];
}

export async function getLearnMastery(course: string): Promise<LearnMasteryData> {
  const res = await apiFetch<{ data: LearnMasteryData }>(
    `/v2/learn/mastery?course=${encodeURIComponent(course)}`,
  );
  return res.data;
}
