"use client";

import { useQuery } from "@tanstack/react-query";
import { getNextExams } from "@/lib/api/nextExams";

export const NEXT_EXAMS_KEY = ["next-exams"] as const;

/**
 * "Aapke liye agla exam" (phase 159-2). One request per visit window: the list only changes when the nightly
 * ratings run does, so it is kept for 10 minutes and never retried (a 404 means the feature is off: show nothing).
 */
export function useNextExams(enabled: boolean) {
  return useQuery({
    queryKey: NEXT_EXAMS_KEY,
    queryFn: async () => {
      try {
        return await getNextExams();
      } catch {
        return []; // off (404), offline or any error: the band simply does not show
      }
    },
    enabled,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
