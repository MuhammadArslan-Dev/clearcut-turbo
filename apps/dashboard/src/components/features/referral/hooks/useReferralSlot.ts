"use client";

import { useDailyTestHistory } from "@/components/features/daily-tests/hooks/useDailyTestHistory";
import { useLearnCourse } from "@/components/features/learn/useLearnCourse";
import { isTodaysTestDone } from "@/lib/dashboard/learnPriority";

export type ReferralSlot = "top" | "after_test";

/**
 * Where the Learn referral banner sits on phones (client 2026-12-13): it follows what the learner did today instead
 * of a fixed row. Today's Free Test finished -> "top" (right under the course card, above the done card); not yet
 * -> "after_test" (right under Today's test). Reads the same cached daily-test history as the Daily Test card, so
 * it costs no extra request. `ready` is false until that history is known, so the banner is held back instead of
 * appearing in one row and jumping to another.
 */
export function useReferralSlot(): { slot: ReferralSlot; testDone: boolean; ready: boolean } {
  const { course, isLoading: courseLoading } = useLearnCourse();
  const courseId = course?.uuid;
  const { history, isLoading: historyLoading } = useDailyTestHistory(courseId ?? "");
  const testDone = isTodaysTestDone(history?.tests);
  const ready = !courseLoading && (!courseId || !historyLoading);
  return { slot: testDone ? "top" : "after_test", testDone, ready };
}
