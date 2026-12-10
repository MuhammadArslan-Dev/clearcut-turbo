"use client";

import { useCallback, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { completeTodaysPlanTask, getTodaysPlan, type TodaysPlan } from "@/lib/api/learn";
import { isApiError } from "@/lib/api/api-error";

export const TODAYS_PLAN_KEY = (courseId: string) => ["learn-todays-plan", String(courseId)];

/**
 * Phase 158: today's plan for the Learn course (`GET /v2/learn/todays-plan`). The endpoint 404s while the backend
 * flag TODAYS_PLAN_ENABLED is off or the course is not the caller's: `plan` then stays undefined and the card renders
 * nothing. A 4xx is never retried (a flag-off production answers 404 for everyone, one request is enough); a network
 * blip or 5xx is retried once. Same caching as the other Learn reads (useLearnMastery).
 */
export function useTodaysPlan(course: { group_code?: string | null } | null | undefined) {
  const courseId = course?.group_code ? String(course.group_code) : "";
  const q = useQuery<TodaysPlan>({
    queryKey: TODAYS_PLAN_KEY(courseId),
    queryFn: () => getTodaysPlan(courseId),
    enabled: !!courseId,
    // Short: coming back from the daily test / a chapter must show it done (the backend reads it live) and the
    // plan is one cached lookup there. Refetches on mount only (not on focus), so it never polls.
    staleTime: 30 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: (count, err) => count < 1 && !(isApiError(err) && err.status >= 400 && err.status < 500),
    refetchOnWindowFocus: false,
  });
  return { plan: q.data, courseId, isLoading: q.isLoading, isError: q.isError };
}

/**
 * Tick one task: the cached plan is updated at once (optimistic), the server's refreshed plan replaces it on success,
 * and the previous plan comes back on error. One request per task per tap: a second tap on the same task while its
 * request is in flight is dropped synchronously (a ref, not react-query's `isPending`, which only changes on the next
 * render — phase 163's double-POST lesson).
 */
export function useCompleteTodaysPlanTask(courseId: string) {
  const qc = useQueryClient();
  const inFlight = useRef(new Set<string>());
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const m = useMutation<TodaysPlan, unknown, string, { prev?: TodaysPlan }>({
    mutationFn: (task) => completeTodaysPlanTask(courseId, task),
    onMutate: async (task) => {
      const key = TODAYS_PLAN_KEY(courseId);
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<TodaysPlan>(key);
      if (prev) {
        const tasks = prev.tasks.map((t) => ((t.id ?? t.key) === task ? { ...t, done: true } : t));
        qc.setQueryData<TodaysPlan>(key, { ...prev, tasks, all_done: tasks.every((t) => t.done) });
      }
      return { prev };
    },
    onSuccess: (plan) => {
      if (plan && Array.isArray(plan.tasks)) qc.setQueryData(TODAYS_PLAN_KEY(courseId), plan);
    },
    onError: (_err, task, ctx) => {
      if (ctx?.prev) qc.setQueryData(TODAYS_PLAN_KEY(courseId), ctx.prev);
      setFailedKey(task);
    },
    onSettled: (_d, _e, task) => {
      inFlight.current.delete(task);
    },
  });

  const complete = useCallback(
    (task: string) => {
      if (!courseId || inFlight.current.has(task)) return;
      inFlight.current.add(task);
      setFailedKey(null);
      m.mutate(task);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [courseId, m.mutate],
  );

  return { complete, failedKey };
}
