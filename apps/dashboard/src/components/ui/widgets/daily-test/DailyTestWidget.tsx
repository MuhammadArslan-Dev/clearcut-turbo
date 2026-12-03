"use client";

import { useCallback, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { Clock, FileText, Lock, Target } from "lucide-react";
import MainButton from "../../button/main-button";
import { useRouter } from "@/i18n/navigation";
import { useDailyTestHistory } from "@/components/features/daily-tests/hooks/useDailyTestHistory";
import { SECONDS_PER_QUESTION } from "@/components/features/daily-tests/constants";
import { trackEvent } from "@/lib/analytics/browser";
import { openSetupSheet, useSetupFirst } from "@/components/features/setup-first/useSetupFirstStore";
import { useLearnCourse } from "@/components/features/learn/useLearnCourse";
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
export default function DailyTestWidget() {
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

  return (
    <section
      className="relative rounded-2xl border border-[var(--color-border-gray-subtle)] bg-white"
      data-testid="daily-test-ticket"
      aria-label={th("ticketTitle")}
    >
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
