"use client";

import { useCallback, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { Check, Clock, FileText, Flame, Lock, Target } from "lucide-react";
import clsx from "clsx";
import MainButton from "../../button/main-button";
import { useRouter } from "@/i18n/navigation";
import { useDailyTestHistory } from "@/components/features/daily-tests/hooks/useDailyTestHistory";
import { SECONDS_PER_QUESTION } from "@/components/features/daily-tests/constants";
import { trackEvent } from "@/lib/analytics/browser";
import { openSetupSheet, useSetupFirst } from "@/components/features/setup-first/useSetupFirstStore";
import { useLearnCourse, useLearnCutoff } from "@/components/features/learn/useLearnCourse";
import { todaysDailyTest, todaysScore } from "@/lib/dashboard/learnPriority";
import DailyTestDoneCard, { useDoneCardVariant } from "@/components/features/learn/DailyTestDoneCard";
import { LEARN_SOFT } from "@/components/features/learn/styles";

const LOCALE_TAG: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };

/**
 * "Today's Free Test" - the Learn page's Daily Test, as the Design #11 ticket (phase 143): a date block
 * (today), the title with a FREE pill, and under the dashed tear line the question count / minutes /
 * "your level" chips and the Start button.
 *
 * Daily tests are personalized to whichever course the user is enrolled in (PersonalizedDailyTestService on
 * the backend), so this card just opens that course's daily test history. The question count / duration
 * come from the (cached) history the Daily Tests page itself uses; a chip whose number is not known yet is
 * left out. Behaviour (setup lock, analytics, route) is unchanged from before the redesign.
 */
export default function DailyTestWidget({ priority = false }: {
  /**
   * Phase 155 (Learn "Option 12"): the "1 · Do this first" ribbon, a brand border, one motivation line (real Cutoff
   * Meter data) and, once today's test is finished, the compact "Today's test done" card. Default false = unchanged.
   */
  priority?: boolean;
} = {}) {
  const t = useTranslations("DailyTests");
  const th = useTranslations("DashboardHome");
  const locale = useLocale();
  const { course, isLoading } = useLearnCourse();
  const router = useRouter();

  // Opaque id for the URL: the user's own enrollment uuid (never the exam's numeric id).
  const courseId = course?.uuid;

  // Latest generated test = today's (history is oldest-first).
  const { history } = useDailyTestHistory(courseId ?? "");
  const todays = history?.tests[history.tests.length - 1];
  // Phase 155: "done" only when the latest test is TODAY's (IST) and has a completed attempt.
  const todayItem = priority ? todaysDailyTest(history?.tests) : null;
  const score = todaysScore(todayItem);
  // Same Cutoff Meter query as the course card / Target tab (cached; nothing requested while the capability is off).
  const { detail: meter } = useLearnCutoff(priority ? course : null);
  // Phase 155c (QA only): `?donecard=a|b|c` previews the three done-card designs; null = the normal card below.
  const doneVariant = useDoneCardVariant();
  const restore = meter?.cooling?.active && meter.cooling.decay > 0 ? Math.round(meter.cooling.decay) : 0;
  const questions = todays?.total_questions;
  const minutes = questions != null ? Math.round((questions * SECONDS_PER_QUESTION) / 60) : null;

  // Phase 122: "finish setup" (only for a learner with no level in any enrolment).
  const setupActive = useSetupFirst();
  const setupLocked = setupActive && !course?.stage_id;

  // Today's date for the ticket stub (weekday / day / month in the app language).
  const stub = useMemo(() => {
    const tag = LOCALE_TAG[locale] ?? "en-GB";
    const now = new Date();
    return {
      weekday: new Intl.DateTimeFormat(tag, { weekday: "short" }).format(now),
      day: new Intl.DateTimeFormat(tag, { day: "2-digit" }).format(now),
      month: new Intl.DateTimeFormat(tag, { month: "short" }).format(now),
    };
  }, [locale]);

  const handleOpen = useCallback(async () => {
    if (!courseId) return;

    // No level/paper picked yet: ask for it first, like every other button on this page (the daily test page itself
    // only shows "Failed to load test history" for such an enrollment).
    if (!course?.stage_id && course?.exam) {
      openSetupSheet(course.exam, "daily_test");
      return;
    }

    await trackEvent("Content Started", {
      source: "daily_test_widget",
      exam_name: course?.exam?.short_name ?? "",
    });
    router.push(`/daily-tests/${courseId}`);
  }, [courseId, course, router]);

  // While the course loads, keep the card (the button waits for the id): it used to appear only after
  // load and push the page down (CC-116).
  if (!courseId && !isLoading) return null;

  // Phase 155 / 155b: today's test finished -> a calm "done" ticket of the same shape (date stub + body), no priority
  // ribbon (the priority has moved to Today's goals). Score = the real best attempt; "View result" opens that day's
  // latest attempt (the Daily Tests result route); the rest of the card opens the Daily Tests page as before.
  if (priority && todayItem?.attempted && !setupLocked) {
    const percent = score && score.total > 0 ? Math.round((score.score / score.total) * 100) : null;
    const resultHref = todayItem.attempt_id && courseId ? `/daily-test-attempt/${courseId}/${todayItem.test_id}/${todayItem.attempt_id}` : null;
    if (doneVariant && courseId) {
      return (
        <DailyTestDoneCard
          variant={doneVariant}
          item={todayItem}
          score={score}
          courseId={courseId}
          stub={stub}
          onOpen={handleOpen}
          onResult={resultHref ? () => router.push(resultHref) : null}
        />
      );
    }
    return (
      <section
        className="flex items-stretch overflow-hidden rounded-2xl border border-[var(--color-border-gray-subtle)] bg-white"
        data-testid="daily-test-done"
        aria-label={th("o12DoneTitle")}
      >
        <button type="button" onClick={handleOpen} className="flex min-w-0 flex-1 cursor-pointer items-stretch text-left">
          <span className="flex w-[64px] shrink-0 flex-col items-center justify-center gap-0.5 bg-[var(--color-success-bg-soft)] py-3 text-[var(--color-success-strong)]">
            <span className="grid size-6 place-items-center rounded-full bg-[var(--color-success)] text-white" aria-hidden="true">
              <Check size={14} strokeWidth={3.5} />
            </span>
            <span className="heading-medium !font-bold leading-none">{stub.day}</span>
            <span className="body-xsmall !font-bold uppercase tracking-wider">{stub.month}</span>
          </span>
          <span className="min-w-0 flex-1 py-3 pr-2 pl-3.5">
            <span className="block truncate heading-small !font-bold text-surface-gray-normal">{th("o12DoneTitle")}</span>
            {score && (
              <span className="block truncate body-small !font-bold tabular-nums text-[var(--color-success-strong)]">
                {percent != null
                  ? th("o12DoneScoreLine", { score: score.score, total: score.total, percent })
                  : th("o12DoneScoreOnly", { score: score.score, total: score.total })}
              </span>
            )}
            <span className="block truncate body-xsmall text-surface-gray-muted">{th("o12DoneNext")}</span>
          </span>
        </button>
        {resultHref && (
          <div className="flex shrink-0 items-center pr-3">
            <button
              type="button"
              onClick={() => router.push(resultHref)}
              className="min-h-9 cursor-pointer whitespace-nowrap rounded-full border border-[var(--color-border-gray-subtle)] px-3 body-small !font-bold text-brand"
              data-testid="daily-test-done-result"
            >
              {th("o12DoneResult")}
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      className={clsx(
        "relative rounded-2xl bg-white",
        priority ? "mt-2 border-[1.5px] border-brand/40" : "border border-[var(--color-border-gray-subtle)]",
      )}
      data-testid="daily-test-ticket"
      aria-label={th("ticketTitle")}
    >
      {priority && (
        <span className="absolute -top-3 right-3.5 z-[1] inline-flex items-center gap-1.5 rounded-full border-2 border-white bg-brand py-0.5 pr-2.5 pl-0.5 body-xsmall !font-bold uppercase tracking-wide text-white">
          <span className="grid size-[18px] place-items-center rounded-full bg-white text-brand" aria-hidden="true">1</span>
          {th("o12First")}
        </span>
      )}
      <div className="flex items-stretch">
        <div className="flex w-[70px] shrink-0 flex-col items-center justify-center rounded-tl-[15px] bg-gradient-to-br from-brand to-[var(--color-brand-dark)] py-3 text-white">
          <span className="body-xsmall !font-bold uppercase tracking-wider opacity-85">{stub.weekday}</span>
          <span className="heading-xlarge !font-bold leading-none">{stub.day}</span>
          <span className="body-xsmall !font-bold uppercase tracking-wider opacity-85">{stub.month}</span>
        </div>
        <div className="min-w-0 flex-1 py-3.5 pr-3.5 pl-4">
          <div className="flex items-center gap-1.5">
            <h2 className="heading-medium !font-bold truncate text-surface-gray-normal">{th("ticketTitle")}</h2>
            <span className="body-xsmall shrink-0 rounded-full bg-brand px-2 py-0.5 !font-bold text-white">{th("ticketFree")}</span>
          </div>
          <p className="body-small !font-normal text-surface-gray-subtle">{th("ticketSub")}</p>
        </div>
      </div>

      {/* Tear line with the two notches. Each notch is a circle centred on the card's outer edge (page-coloured fill, same
          border as the card) clipped to its INNER half, so the edge scoops inward and the border follows the curve
          (same as the exam ticket on the Exams tab). */}
      <div className="relative border-t-2 border-dashed border-brand/20 px-4 pt-3 pb-4">
        <i
          aria-hidden="true"
          className="absolute -left-2.5 -top-2.5 block size-[18px] rounded-full border border-[var(--color-border-gray-subtle)] bg-[var(--color-background-gray-subtle)] [clip-path:inset(0_0_0_50%)]"
        />
        <i
          aria-hidden="true"
          className="absolute -right-2.5 -top-2.5 block size-[18px] rounded-full border border-[var(--color-border-gray-subtle)] bg-[var(--color-background-gray-subtle)] [clip-path:inset(0_50%_0_0)]"
        />

        {setupLocked ? (
          <div className="flex items-center justify-center gap-2 rounded-lg bg-white px-3 py-4 text-center" data-testid="daily-test-setup-locked">
            <Lock size={18} className="shrink-0 text-surface-gray-muted" aria-hidden="true" />
            <p className="body-medium text-surface-gray-muted">{t("widget.setupLocked")}</p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {questions != null && (
              <Chip icon={<FileText size={12} />} text={th("ticketQuestions", { count: questions })} />
            )}
            {minutes != null && <Chip icon={<Clock size={12} />} text={t("list.minutesShort", { count: minutes })} />}
            <Chip icon={<Target size={12} />} text={th("ticketLevel")} />
          </div>
        )}

        {/* Only when the course has a Cutoff Meter (capability on, level picked): the line talks about it. */}
        {priority && !setupLocked && meter && (
          <p className="mt-3 flex items-center gap-2 body-small !font-semibold text-[var(--color-success-strong)]" data-testid="daily-test-motivation">
            <Flame size={15} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{restore > 0 ? th("o12TestRestores", { points: restore }) : th("o12TestMotiv")}</span>
          </p>
        )}

        <div className="mt-3">
          <MainButton
            fullWidth
            variant="solid"
            rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
            size="md"
            text={setupLocked ? t("widget.finishSetup") : todays?.attempted ? t("widget.open") : t("widget.startToday")}
            onClick={handleOpen}
          />
        </div>
      </div>
    </section>
  );
}

function Chip({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <span className={`body-xsmall inline-flex items-center gap-1 rounded-lg px-2 py-1 !font-semibold text-surface-gray-subtle ${LEARN_SOFT}`}>
      {icon}
      {text}
    </span>
  );
}
