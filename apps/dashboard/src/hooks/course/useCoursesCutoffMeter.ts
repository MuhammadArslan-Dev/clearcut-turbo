"use client";

import { useMemo } from "react";
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { getCoursesCutoffMeter, type CutoffMeterSummary } from "@/lib/dashboard/cutoffMeter";

export const COURSES_CUTOFF_METER_KEY = (courseIds: string[]) => ["courses-cutoff-meter", courseIds];

/**
 * One course's meter from ANY cached `courses-cutoff-meter` entry (e.g. the Learn page's batch of every
 * card), newest first. Reads the cache only: never sends a request (phase 140 payment page).
 */
export function cachedCourseMeter(
  queryClient: QueryClient,
  courseId: string | number | null | undefined,
): { meter: CutoffMeterSummary; updatedAt: number } | undefined {
  if (!courseId) return undefined;
  const id = String(courseId);
  let best: { meter: CutoffMeterSummary; updatedAt: number } | undefined;
  for (const query of queryClient.getQueryCache().findAll({ queryKey: ["courses-cutoff-meter"] })) {
    const meter = (query.state.data as Record<string, CutoffMeterSummary> | undefined)?.[id];
    if (meter && (!best || query.state.dataUpdatedAt > best.updatedAt)) {
      best = { meter, updatedAt: query.state.dataUpdatedAt };
    }
  }
  return best;
}

/**
 * One request for every My Courses card's Cutoff Meter (phase 98).
 * `enabled` comes from the backend capability (`cutoff_meter`): while the
 * meter is off nothing is requested and the cards keep their legacy bars.
 */
export function useCoursesCutoffMeter(
  courseIds: (string | number | undefined | null)[],
  enabled: boolean,
) {
  // Sorted + de-duplicated, like useCoursesProgressSummary, so the same set in
  // a different order shares one cache entry.
  const ids = useMemo(
    () => Array.from(new Set(courseIds.filter((id): id is string | number => !!id).map(String))).sort(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courseIds.map((id) => id ?? "").join(",")],
  );

  return useQuery<Record<string, CutoffMeterSummary>>({
    queryKey: COURSES_CUTOFF_METER_KEY(ids),
    queryFn: () => getCoursesCutoffMeter(ids),
    enabled: enabled && ids.length > 0,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
