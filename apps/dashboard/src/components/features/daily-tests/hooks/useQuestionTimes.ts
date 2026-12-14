"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Seconds spent on each question of an attempt (phase 160-3, for the habits block on the result).
 * Refs only, no state: a timer must not re-render the question tree. Time counts while `running`
 * and the tab is visible, and goes to the question on screen; moving to another question, hiding
 * the tab or stopping closes the current stretch. `snapshot()` returns whole seconds per question
 * id, dropping questions that were never on screen.
 */
export function useQuestionTimes(questionId: number | null, running: boolean) {
  const totalsMs = useRef<Record<number, number>>({});
  const openAt = useRef<number | null>(null);
  const openFor = useRef<number | null>(null);

  const close = useCallback(() => {
    if (openAt.current != null && openFor.current != null) {
      totalsMs.current[openFor.current] = (totalsMs.current[openFor.current] ?? 0) + (Date.now() - openAt.current);
    }
    openAt.current = null;
    openFor.current = null;
  }, []);

  const open = useCallback(() => {
    if (questionId == null || document.visibilityState === "hidden") return;
    openAt.current = Date.now();
    openFor.current = questionId;
  }, [questionId]);

  useEffect(() => {
    if (!running) return;
    open();
    const onVisibility = () => (document.visibilityState === "hidden" ? close() : open());
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      close();
    };
  }, [questionId, running, open, close]);

  return useCallback((): Record<number, number> => {
    close();
    open(); // keep counting if the attempt goes on (a failed submit can be retried)
    const out: Record<number, number> = {};
    for (const [id, ms] of Object.entries(totalsMs.current)) out[Number(id)] = Math.round(ms / 1000);
    return out;
  }, [close, open]);
}
