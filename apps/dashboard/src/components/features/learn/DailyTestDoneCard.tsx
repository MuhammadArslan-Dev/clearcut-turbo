"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Flame } from "lucide-react";
import type { DailyTestHistoryItem } from "@/lib/api/dailyTests";
import { useDailyTestAttempts } from "@/components/features/daily-tests/hooks/useDailyTestAttempts";
import { useLearningStreak } from "@/hooks/course/useLearningStreak";
import {
  DONE_CARD_STORAGE_KEY,
  durationParts,
  parseDoneCardVariant,
  type DoneCardVariant,
} from "@/lib/dashboard/learnPriority";

/**
 * Phase 155c (QA): `?donecard=a|b|c` on any page sets the "Today's test done" design for this tab (sessionStorage),
 * `?donecard=default` clears it. Read after mount (no hydration mismatch); storage errors = the normal card.
 */
export function useDoneCardVariant(): DoneCardVariant | null {
  const [variant, setVariant] = useState<DoneCardVariant | null>(null);
  useEffect(() => {
    try {
      const param = new URLSearchParams(window.location.search).get("donecard");
      if (param != null) {
        const v = parseDoneCardVariant(param);
        if (v) window.sessionStorage.setItem(DONE_CARD_STORAGE_KEY, v);
        else window.sessionStorage.removeItem(DONE_CARD_STORAGE_KEY);
        setVariant(v);
        return;
      }
      setVariant(parseDoneCardVariant(window.sessionStorage.getItem(DONE_CARD_STORAGE_KEY)));
    } catch {
      setVariant(null);
    }
  }, []);
  return variant;
}

const CARD = "rounded-2xl border border-[var(--color-border-gray-subtle)] bg-white";
const RESULT_BTN =
  "min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-[var(--color-border-gray-subtle)] bg-white px-3 body-small !font-bold text-brand";

/** Score ring (conic gradient on tokens only). */
function Ring({ percent, size, inner, children }: { percent: number; size: number; inner: number; children: React.ReactNode }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(var(--color-success) ${percent}%, var(--color-background-gray-subtle) 0)`,
      }}
      aria-hidden="true"
    >
      <span className="flex flex-col items-center justify-center rounded-full bg-white" style={{ width: inner, height: inner }}>
        {children}
      </span>
    </span>
  );
}

/**
 * The three "Today's test done" designs of `.playwright-mcp/donecard-options-all.png` (phase 155c), only shown with
 * the QA parameter. Real data only: score / total / attempt from the daily test history; topic from its `topic_meta`;
 * B's time taken from the attempts endpoint (one cached request, only for B, only in the done state; attempt count
 * when the time is missing); C's streak from `/v2/streak` (already loaded on the Learn page).
 */
export default function DailyTestDoneCard({
  variant,
  item,
  score,
  courseId,
  stub,
  onOpen,
  onResult,
}: {
  variant: DoneCardVariant;
  item: DailyTestHistoryItem;
  score: { score: number; total: number } | null;
  courseId: string;
  stub: { weekday: string; day: string; month: string };
  onOpen: () => void;
  onResult: (() => void) | null;
}) {
  const th = useTranslations("DashboardHome");
  const percent = score && score.total > 0 ? Math.round((score.score / score.total) * 100) : null;
  const topic = item.topic_meta?.section_name || item.topic_meta?.chapter_name || null;
  const correct = score ? th("o12DoneScoreOnly", { score: score.score, total: score.total }) : null;

  // B only: time taken of the attempt the card's result button opens (newest-first list, cached 5 min).
  const { data: attempts } = useDailyTestAttempts(variant === "b" ? courseId : "", item.test_id);
  const attempt = attempts?.attempts.find((a) => a.attempt_id === item.attempt_id) ?? attempts?.attempts[0];
  const time = durationParts(attempt?.time_taken_seconds);
  const { data: streak } = useLearningStreak();
  const streakDays = Math.max(0, streak?.current_streak ?? 0);

  const resultBtn = onResult ? (
    <button type="button" onClick={onResult} className={RESULT_BTN} data-testid="daily-test-done-result">
      {th("o12DoneResult")}
    </button>
  ) : null;

  if (variant === "a") {
    return (
      <section className={`${CARD} flex items-stretch overflow-hidden`} data-testid="daily-test-done" data-variant="a" aria-label={th("o12DoneTitle")}>
        <button
          type="button"
          onClick={onOpen}
          className="relative flex w-[76px] shrink-0 cursor-pointer flex-col items-center justify-center bg-gradient-to-br from-[var(--color-success)] to-[var(--color-success-strong)] pt-3 pb-8 text-white"
          aria-label={th("o12DoneTitle")}
        >
          <span className="body-xsmall !font-bold uppercase tracking-wider opacity-85">{stub.weekday}</span>
          <span className="heading-xlarge !font-bold leading-none">{stub.day}</span>
          <span className="body-xsmall !font-bold uppercase tracking-wider opacity-85">{stub.month}</span>
          <span className="absolute bottom-2.5 -rotate-12 rounded-[5px] border-[1.5px] border-white/85 px-1.5 body-xsmall !font-bold uppercase tracking-widest">
            {th("o12DoneStamp")}
          </span>
        </button>
        <div className="min-w-0 flex-1 border-l-2 border-dashed border-[var(--color-success)]/30 py-3 pr-3 pl-3.5">
          <button type="button" onClick={onOpen} className="flex w-full min-w-0 cursor-pointer items-center gap-2.5 text-left">
            {percent != null && (
              <Ring percent={percent} size={46} inner={36}>
                <span className="body-xsmall !font-bold tabular-nums text-[var(--color-success-strong)]">{percent}%</span>
              </Ring>
            )}
            <span className="min-w-0">
              <span className="block truncate heading-small !font-bold text-surface-gray-normal">{th("o12DoneTitle")}</span>
              {correct && <span className="block truncate body-small !font-bold text-[var(--color-success-strong)]">{correct}</span>}
              {topic && <span className="block truncate body-xsmall text-surface-gray-muted">{topic}</span>}
            </span>
          </button>
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--color-border-gray-subtle)] pt-2.5">
            <span className="min-w-0 truncate body-small text-surface-gray-muted">{th("o12DoneNext")}</span>
            {resultBtn}
          </div>
        </div>
      </section>
    );
  }

  if (variant === "b") {
    return (
      <section className={`${CARD} px-4 py-3.5`} data-testid="daily-test-done" data-variant="b" aria-label={th("o12DoneTitle")}>
        <button type="button" onClick={onOpen} className="flex w-full min-w-0 cursor-pointer items-center gap-2 text-left">
          <span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-[var(--color-success)] text-white" aria-hidden="true">
            <Check size={13} strokeWidth={3.5} />
          </span>
          <span className="min-w-0 truncate heading-small !font-bold text-surface-gray-normal">{th("o12DoneTitle")}</span>
          <span className="ml-auto shrink-0 body-xsmall text-surface-gray-muted">{th("o12DoneNext")}</span>
        </button>
        <div className="mt-3 flex items-center gap-3.5">
          {percent != null && (
            <Ring percent={percent} size={84} inner={68}>
              <span className="heading-large !font-bold leading-none tabular-nums text-[var(--color-success-strong)]">{percent}%</span>
              <span className="body-xsmall text-surface-gray-muted">{th("o12ScoreLabel")}</span>
            </Ring>
          )}
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
            {score && (
              <div className="min-w-0 rounded-xl bg-[var(--color-background-gray-subtle)] px-2.5 py-2">
                <span className="block heading-small !font-bold tabular-nums text-surface-gray-normal">
                  {score.score}/{score.total}
                </span>
                <span className="block truncate body-xsmall text-surface-gray-muted">{th("o12CorrectLabel")}</span>
              </div>
            )}
            <div className="min-w-0 rounded-xl bg-[var(--color-background-gray-subtle)] px-2.5 py-2">
              <span className="block heading-small !font-bold tabular-nums text-surface-gray-normal">
                {time ? th("o12Time", { m: time.m, s: time.s }) : (item.attempts_count ?? 1)}
              </span>
              <span className="block truncate body-xsmall text-surface-gray-muted">{time ? th("o12TimeLabel") : th("o12AttemptsLabel")}</span>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate body-small text-surface-gray-muted">{topic ?? ""}</span>
          {resultBtn}
        </div>
      </section>
    );
  }

  // C: compact progress
  const review = score ? Math.max(0, score.total - score.score) : null;
  return (
    <section className={`${CARD} px-3.5 py-3`} data-testid="daily-test-done" data-variant="c" aria-label={th("o12DoneTitle")}>
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left">
          <span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-[var(--color-success)] text-white" aria-hidden="true">
            <Check size={13} strokeWidth={3.5} />
          </span>
          <span className="min-w-0 truncate heading-small !font-bold text-surface-gray-normal">{th("o12DoneTitle")}</span>
        </button>
        {onResult && (
          <button
            type="button"
            onClick={onResult}
            className="min-h-9 shrink-0 cursor-pointer whitespace-nowrap body-small !font-bold text-brand"
            data-testid="daily-test-done-result"
          >
            {th("o12DoneResult")} ›
          </button>
        )}
      </div>
      {percent != null && score && (
        <>
          <div className="mt-2 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
            <i className="block h-full bg-[var(--color-success)]" style={{ width: `${percent}%` }} />
            <i className="block h-full flex-1 bg-[var(--color-border-gray-subtle)]" />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 body-small !font-semibold text-surface-gray-subtle">
            <span className="inline-flex items-center gap-1.5">
              <i className="block size-2 rounded-full bg-[var(--color-success)]" aria-hidden="true" />
              {correct} · {percent}%
            </span>
            {review != null && review > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <i className="block size-2 rounded-full bg-[var(--color-border-gray-subtle)]" aria-hidden="true" />
                {th("o12ToReview", { count: review })}
              </span>
            )}
          </div>
        </>
      )}
      <p className="mt-2.5 flex items-center gap-1.5 border-t border-[var(--color-border-gray-subtle)] pt-2 body-small !font-semibold text-amber-600">
        <Flame size={14} className="shrink-0" aria-hidden="true" />
        <span className="truncate">{streakDays > 0 ? th("o12StreakNext", { count: streakDays }) : th("o12DoneNext")}</span>
      </p>
    </section>
  );
}
