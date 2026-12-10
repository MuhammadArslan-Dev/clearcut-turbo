"use client";

import { useCallback, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getMoreTopicGoals, getTopicGoals, type TopicGoals } from "@/lib/api/learn";
import { isApiError } from "@/lib/api/api-error";

export const TOPIC_GOALS_KEY = (courseId: string) => ["learn-topic-goals", String(courseId)];

/**
 * Phase 158 Part 2b: the "Weak and new topics" list for Today's goals (`GET /v2/learn/topic-goals`). The endpoint 404s
 * while ratings are off or the course is not the caller's: `goals` then stays undefined and the row renders nothing. A
 * 4xx is never retried; a network blip or 5xx once. Short staleTime + refetch on mount: coming back from practising a
 * chapter must show it done (the backend counts today's answers live), and it never polls.
 */
export function useTopicGoals(courseId: string) {
  const q = useQuery<TopicGoals>({
    queryKey: TOPIC_GOALS_KEY(courseId),
    queryFn: () => getTopicGoals(courseId),
    enabled: !!courseId,
    staleTime: 30 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: (count, err) => count < 1 && !(isApiError(err) && err.status >= 400 && err.status < 500),
    refetchOnWindowFocus: false,
  });
  return { goals: q.data, isLoading: q.isLoading, isError: q.isError };
}

/**
 * "Get more goals": asks for the next batch and swaps it into the cache. A second tap while the first request is in
 * flight is dropped synchronously (a ref, not `isPending`, which only changes on the next render).
 */
export function useMoreTopicGoals(courseId: string) {
  const qc = useQueryClient();
  const inFlight = useRef(false);
  const m = useMutation<TopicGoals>({
    mutationFn: () => getMoreTopicGoals(courseId),
    onSuccess: (goals) => {
      if (goals && Array.isArray(goals.items)) qc.setQueryData(TOPIC_GOALS_KEY(courseId), goals);
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });
  const more = useCallback(() => {
    if (inFlight.current) return;
    inFlight.current = true;
    m.mutate();
  }, [m]);
  return { more, isPending: m.isPending, isError: m.isError };
}
