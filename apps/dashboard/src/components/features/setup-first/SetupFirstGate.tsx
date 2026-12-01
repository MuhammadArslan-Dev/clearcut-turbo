"use client";

// Phase 122: mounted once on the Learn page. Decides eligibility (no enrolment has a level yet) and, for an eligible
// learner, opens the Select Paper sheet by itself once per enrolment and brings back a paper kept from an earlier visit.
// Renders nothing.
import { useEffect, useLayoutEffect, useRef } from "react";
import type { ExamEnrollmentWithExam } from "@/lib/dashboard/learning";
import { useCourseStore } from "@/store/course/useCourseStore";
import { needsFirstSetup } from "./setupFirstValue";
import { openSetupSheet, readStoredDraft, useSetupFirstStore } from "./useSetupFirstStore";

const AUTO_OPEN_KEY = "cc-setup-first-auto:";

export function wasAutoOpened(enrolmentUuid: string): boolean {
  try {
    return window.localStorage.getItem(AUTO_OPEN_KEY + enrolmentUuid) === "1";
  } catch {
    return false;
  }
}

function markAutoOpened(enrolmentUuid: string): void {
  try {
    window.localStorage.setItem(AUTO_OPEN_KEY + enrolmentUuid, "1");
  } catch {
    /* private mode: it may open again next visit, which is harmless */
  }
}

export default function SetupFirstGate({
  courses,
  activeCourse,
}: {
  courses: readonly (ExamEnrollmentWithExam | null)[];
  activeCourse: ExamEnrollmentWithExam | null;
}) {
  const setEligibility = useSetupFirstStore((s) => s.setEligibility);
  const reset = useSetupFirstStore((s) => s.reset);
  const autoTried = useRef(false);
  const eligible = !!activeCourse && needsFirstSetup(courses.length ? courses : [activeCourse]);

  // Layout effect: the card, Daily Test and widgets switch before the browser paints, so the normal card never flashes.
  useLayoutEffect(() => {
    setEligibility(eligible, activeCourse?.created_at ?? null);
  }, [eligible, activeCourse?.created_at, setEligibility]);

  // Leaving the Learn page: nothing of this page view carries over.
  useEffect(() => () => reset(), [reset]);

  // Bring back a paper picked on an earlier visit (the card, banner and sheet then continue from it).
  const examId = activeCourse?.exam?.id;
  useEffect(() => {
    if (!eligible || examId == null) return;
    if (useSetupFirstStore.getState().drafts[String(examId)]) return;
    const stored = readStoredDraft(examId);
    if (stored) useSetupFirstStore.setState((s) => ({ drafts: { ...s.drafts, [String(examId)]: stored } }));
  }, [eligible, examId]);

  // Open the sheet by itself, once per enrolment (per browser), never on top of another open sheet.
  useEffect(() => {
    if (!eligible || !activeCourse || autoTried.current) return;
    autoTried.current = true;
    if (!activeCourse.uuid || !activeCourse.exam || wasAutoOpened(activeCourse.uuid)) return;
    if (useCourseStore.getState().isOpen) return;
    markAutoOpened(activeCourse.uuid);
    openSetupSheet(activeCourse.exam, "auto_open");
  }, [eligible, activeCourse]);

  return null;
}
