"use client";

import { useDailyTestHistory } from "@/components/features/daily-tests/hooks/useDailyTestHistory";
import { useLearnCourse } from "@/components/features/learn/useLearnCourse";
import { isTodaysTestDone } from "@/lib/dashboard/learnPriority";

export type ReferralSlot = "top" | "after_test";

/**
 * Where the Learn referral banner sits on phones (client 2026-12-13): it follows what the learner did today instead
 * of a fixed row. Today's Free Test finished -> "top" (right under the course card, above the done card); not yet
 * -> "after_test" (right under Today's test). Reads the same cached daily-test history as the Daily Test card, so
 * it costs no extra request. Returns null until that history is known; the banner waits instead of appearing in one
 * row and jumping to another.
 */
export function useReferralSlot(): ReferralSlot | null {
  const { course, isLoading: courseLoading } = useLearnCourse();
  const courseId = course?.uuid;
  const { history, isLoading: historyLoading } = useDailyTestHistory(courseId ?? "");
  if (courseLoading || (courseId && historyLoading)) return null;
  return isTodaysTestDone(history?.tests) ? "top" : "after_test";
}
