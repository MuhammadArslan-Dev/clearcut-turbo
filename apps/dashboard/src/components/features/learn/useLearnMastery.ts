"use client";

import { useQuery } from "@tanstack/react-query";
import { getLearnMastery, type LearnMasteryData } from "@/lib/api/learn";

export const LEARN_MASTERY_KEY = (courseId: string) => ["learn-mastery", String(courseId)];

/**
 * Phase 157: this student's per-chapter mastery for the Learn course. Nothing is requested until the
 * learner has a level (`stage_id`), and the endpoint 404s while ratings are off or the course is not
 * theirs — either way `mastery` stays undefined and the Strengths card renders nothing. Same caching
 * approach as the other Learn reads (fresh across a quick round trip, no refetch on focus).
 */
export function useLearnMastery(
  course: { group_code?: string | null; stage_id?: unknown } | null | undefined,
) {
  const courseId = course?.group_code ? String(course.group_code) : "";
  const q = useQuery<LearnMasteryData>({
    queryKey: LEARN_MASTERY_KEY(courseId),
    queryFn: () => getLearnMastery(courseId),
    enabled: !!courseId && !!course?.stage_id,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  return { mastery: q.data, isLoading: q.isLoading, isError: q.isError };
}
