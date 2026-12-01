"use client";

// Phase 122: shared state of the "finish setup" Learn page (the winning arm of the retired A/B test
// `dash_all_setup_first_202611`, now shown to every learner with no level in any enrolment). Written by <SetupFirstGate>
// (eligibility) and by the Select Paper sheet (closed / kept choice); read by the card, Daily Test, banner, ResumeBar and
// the sheet. Persisted: only the "auto-opened once" mark (see SetupFirstGate) and the kept paper (below).
import { create } from "zustand";
import type { Exam } from "@/types/Exam";
import { useCourseStore } from "@/store/course/useCourseStore";

/** Where the Select Paper sheet was opened from. Sent on the setup events. */
export type SetupSource =
  | "auto_open"
  | "course_card"
  | "daily_test"
  | "banner"
  | "resume_bar"
  | "other";

/** A paper (and the subjects under it) picked in the sheet but not saved yet; kept per exam id. */
export type SetupDraft = { paperId: number | string; paperName: string; pathIds: Array<number | string>; paperHasSubjects: boolean };

type SetupFirstState = {
  /** No enrolment of this learner has a level yet (needsFirstSetup): the "finish setup" UI is on. */
  eligible: boolean;
  /** The learner closed the sheet ("Do it later" / X / backdrop) at least once on this page view. */
  dismissed: boolean;
  /** created_at of the course the sheet is for, for time_since_enrolment_s. */
  enrolledAt: string | number | null;
  /** Source of the current/last sheet open. */
  source: SetupSource | null;
  drafts: Record<string, SetupDraft>;
  setEligibility: (eligible: boolean, enrolledAt?: string | number | null) => void;
  setDismissed: (dismissed: boolean) => void;
  setDraft: (examId: number | string, draft: SetupDraft | null) => void;
  reset: () => void;
};

const DRAFT_KEY = "cc-setup-first-draft:";

/** A kept paper choice survives a reload (per browser; best effort, a blocked storage just forgets it). */
export function readStoredDraft(examId: number | string): SetupDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY + examId);
    const d = raw ? (JSON.parse(raw) as SetupDraft) : null;
    return d && d.paperId != null && Array.isArray(d.pathIds) ? d : null;
  } catch {
    return null;
  }
}

function writeStoredDraft(examId: number | string, draft: SetupDraft | null): void {
  try {
    if (draft) window.localStorage.setItem(DRAFT_KEY + examId, JSON.stringify(draft));
    else window.localStorage.removeItem(DRAFT_KEY + examId);
  } catch {
    /* ignore */
  }
}

const initial = { eligible: false, dismissed: false, enrolledAt: null, source: null, drafts: {} };

export const useSetupFirstStore = create<SetupFirstState>((set) => ({
  ...initial,
  setEligibility: (eligible, enrolledAt = null) => set({ eligible, enrolledAt }),
  setDismissed: (dismissed) => set({ dismissed }),
  setDraft: (examId, draft) =>
    set((s) => {
      writeStoredDraft(examId, draft);
      const drafts = { ...s.drafts };
      if (draft) drafts[String(examId)] = draft;
      else delete drafts[String(examId)];
      return { drafts };
    }),
  reset: () => set(initial),
}));

/** true while the "finish setup" UI is on (the learner has no level in any enrolment; Learn page only). */
export function useSetupFirst(): boolean {
  return useSetupFirstStore((s) => s.eligible);
}

/** Open the Select Paper sheet for `exam`, remembering where it was opened from. */
export function openSetupSheet(exam: Exam, source: SetupSource): void {
  useSetupFirstStore.setState({ source });
  useCourseStore.getState().open("single", exam);
}
