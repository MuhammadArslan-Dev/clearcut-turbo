"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useLinkPrefetch } from "@/hooks/useAllowPrefetch";
import { Check, Flame } from "lucide-react";
import { useLearningStreak } from "@/hooks/course/useLearningStreak";
import { TicketEdgeNotches, TicketStubLines } from "@/components/ui/ticket/TicketTear";

/**
 * Learn page "Today's test done" card (phase 155d, user pick 2026-12-04): the ticket shape of Today's Free Test
 * (light success-tint date stub with a green round "✓ DONE" rubber stamp, dashed tear line, body) with the compact progress content:
 * the score as a correct / to-review bar, "View result", and the streak line. Calm on purpose: the priority has moved
 * to Today's goals.
 *
 * Real data only: score / total from the daily test history (best attempt), "to review" = total - score (wrong and
 * skipped together), the streak from `/v2/streak` (already loaded on the Learn page; 0 -> just "New test tomorrow").
 * "View result" opens that day's latest attempt; the rest of the card opens the Daily Tests page as before.
 */
export default function DailyTestDoneCard({
  score,
  stub,
  onOpen,
  openHref,
  resultHref,
}: {
  score: { score: number; total: number } | null;
  stub: { weekday: string; day: string; month: string };
  /** Side effects of opening the Daily Tests page (event) or, with no `openHref`, the whole action (setup sheet). */
  onOpen: () => void;
  /** Phase 169: where the card opens (a link); undefined = the course needs its setup first (onOpen opens the sheet). */
  openHref?: string;
  /** Phase 169: "View result" target (that day's latest attempt); null = no attempt to show. */
  resultHref: string | null;
}) {
  const linkPrefetch = useLinkPrefetch();
  const th = useTranslations("DashboardHome");
  const { data: streak } = useLearningStreak();
  const streakDays = Math.max(0, streak?.current_streak ?? 0);
  const percent = score && score.total > 0 ? Math.round((score.score / score.total) * 100) : null;
  const review = score ? Math.max(0, score.total - score.score) : 0;

  return (
    <section
      className="relative flex items-stretch rounded-2xl border border-[var(--color-border-gray-subtle)] bg-white"
      data-testid="daily-test-done"
      aria-label={th("o12DoneTitle")}
    >
      <OpenTarget
        href={openHref}
        prefetch={linkPrefetch}
        onOpen={onOpen}
        className="flex w-[76px] shrink-0 cursor-pointer flex-col items-center justify-center gap-2 rounded-l-[15px] bg-[var(--color-success-bg-soft)] py-3 text-[var(--color-success-strong)]"
        aria-label={th("o12DoneTitle")}
      >
        <span className="flex flex-col items-center leading-tight">
          <TicketStubLines top={stub.weekday} value={stub.day} bottom={stub.month} valueClassName="heading-large" />
        </span>
        {/* Round rubber stamp: two success-green rings (outer + thin inner), tilted. Calm stub (phase 155d, user): the
            solid green payment ticket stays the only strong green on the Learn page. */}
        <span className="grid size-[54px] -rotate-12 place-items-center rounded-full border-2 border-[var(--color-success)] p-[2px]" data-testid="daily-test-done-stamp">
          <span className="flex size-full flex-col items-center justify-center rounded-full border border-[var(--color-success)]/60">
            <Check size={15} strokeWidth={3.2} aria-hidden="true" />
            <span className="body-xsmall !font-bold uppercase leading-none tracking-wide">{th("o12DoneStamp")}</span>
          </span>
        </span>
      </OpenTarget>

      {/* Ticket cuts where the stub meets the body (same technique as the Free Test ticket and ExamTicket): an 18px
          page-coloured circle with the card's border, centred on the card's outer top / bottom edge over the dashed join,
          clipped to its inner half. No overflow-hidden on the card, so the circle also hides the card border there. */}
      <TicketEdgeNotches positionClassName="left-[68px]" />

      <div className="min-w-0 flex-1 border-l-2 border-dashed border-[var(--color-success)]/30 py-3 pr-3.5 pl-3.5">
        <div className="flex min-w-0 items-center gap-2">
          <OpenTarget
            href={openHref}
            prefetch={linkPrefetch}
            onOpen={onOpen}
            className="min-w-0 flex-1 cursor-pointer truncate text-left heading-small !font-bold text-surface-gray-normal"
          >
            {th("o12DoneTitle")}
          </OpenTarget>
          {resultHref && (
            <Link
              href={resultHref}
              prefetch={linkPrefetch}
              className="inline-flex min-h-9 shrink-0 cursor-pointer items-center whitespace-nowrap body-small !font-bold text-brand"
              data-testid="daily-test-done-result"
            >
              {th("o12DoneResult")} ›
            </Link>
          )}
        </div>

        {score && percent != null && (
          <>
            <div className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              <i className="block h-full bg-[var(--color-success)]" style={{ width: `${percent}%` }} />
              {review > 0 && <i className="block h-full flex-1 bg-[var(--color-border-gray-subtle)]" />}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 body-small !font-semibold text-surface-gray-subtle">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <i className="block size-2 rounded-full bg-[var(--color-success)]" aria-hidden="true" />
                {th("o12DoneScoreOnly", { score: score.score, total: score.total })} · {percent}%
              </span>
              {review > 0 && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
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
      </div>
    </section>
  );
}

/** A link when the target is known (Phase 169), else the plain button (the setup sheet case). */
function OpenTarget({
  href,
  prefetch,
  onOpen,
  className,
  children,
  ...rest
}: {
  href?: string;
  prefetch: false | undefined;
  onOpen: () => void;
  className: string;
  children: React.ReactNode;
  "aria-label"?: string;
}) {
  if (!href) {
    return (
      <button type="button" onClick={onOpen} className={className} {...rest}>
        {children}
      </button>
    );
  }
  return (
    <Link href={href} prefetch={prefetch} onClick={() => onOpen()} className={className} {...rest}>
      {children}
    </Link>
  );
}
