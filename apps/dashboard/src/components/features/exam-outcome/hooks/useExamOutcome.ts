"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { askExamOutcome, submitExamOutcome } from "@/lib/api/examOutcome";

/**
 * The exam to ask "how did it go?" about (phase 159-1), or null. The ask is counted on the server, so it runs
 * once per app session: no refetch on focus or mount, and no retry. A 404 (feature off) just leaves it null.
 */
export function useExamOutcomeAsk(enabled: boolean) {
  return useQuery({
    queryKey: ["exam-outcome", "ask"],
    queryFn: askExamOutcome,
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    retryOnMount: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useSubmitExamOutcome() {
  return useMutation({ mutationFn: submitExamOutcome });
}
