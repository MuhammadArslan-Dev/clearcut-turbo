"use client";

import { useMemo } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { useRouter } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics/browser";
import { examModeState, type ExamModeStage } from "@/lib/dashboard/examMode";
import { levelName, paperName } from "@/lib/dashboard/courseCardMeta";
import { LEARN_CARD, LEARN_SOFT } from "./styles";
import { useLearnCourse, useLearnCutoff } from "./useLearnCourse";
import { useOpenGoal, type Goal } from "./useOpenGoal";

const STAGES: ExamModeStage[] = ["build", "mock", "revise"];
const ADVICE = { build: "Build", mock: "Mock", revise: "Revise" } as const;

/** Per-stage colours (design: blue -> amber -> red), all from existing tokens / palette. */
const TONE: Record<ExamModeStage, { text: string; soft: string; solid: string }> = {
  build: { text: "text-brand", soft: "bg-[var(--color-primary-bg-soft)]", solid: "var(--color-brand)" },
  mock: { text: "text-amber-600", soft: "bg-amber-100", solid: "var(--color-warning)" },
  revise: { text: "text-[var(--color-danger)]", soft: "bg-[var(--color-danger-bg-soft)]", solid: "var(--color-danger)" },
};

/**
 * Learn page "Exam mode" (Design #11, urgency option U9): the last 29 days before the exam, the stage
 * (Build base / Mock week / Revise only) picked automatically from the days left.
 *
 * Visible only when `examModeState` says so: the course's exam date is real, today (IST) is fewer than 30
 * days before it, or it is the exam day. 30+ days away, passed, missing or "Upcoming" = renders nothing.
 * The day count is the course card's own `daysToExam`, so both always agree.
 *
 * Real data only: the stage bar / advice follow the days; "Today / Needed" come from the Cutoff Meter and
 * show only when it is unlocked; the CTA is the student's real next sectional / full-length goal (or the
 * notes in the last stage). No forecast, no invented day plan (the backend has no such data).
 */
export default function ExamModeCard() {
  const t = useTranslations("DashboardHome");
  const router = useRouter();
  const { course } = useLearnCourse();
  const { detail } = useLearnCutoff(course);
  const state = useMemo(() => examModeState(course?.exam?.metadata), [course?.exam?.metadata]);
  const { open, going } = useOpenGoal(detail, {
    courseId: course?.group_code ? String(course.group_code) : null,
    examName: course?.exam?.short_name,
    level: levelName(course?.metadata),
    paper: paperName(course?.metadata),
  });

  if (!state || !course?.group_code) return null;
  const { days, stageIndex, stage } = state;
  const tone = TONE[stage];
  const adviceKey = ADVICE[stage];

  const goal: Goal | undefined =
    stage === "build" ? detail?.goals?.sectional_test : stage === "mock" ? detail?.goals?.full_length_test : undefined;
  const goalOk = !!goal && goal.status !== "none";
  // Last stage: notes & PYQs (Quick Revision's old destination). Earlier stages need the real next test.
  const canAct = stage === "revise" ? !!course.stage_id : goalOk;
  const ctaLabel = t(`advice${adviceKey}Cta`);

  const act = async () => {
    if (stage === "revise") {
      await trackEvent("Content Started", { source: "quick_revision", exam_name: course.exam?.short_name ?? "" });
      router.push(`/${course.group_code}/content/notes`);
      return;
    }
    if (goal) open(goal, stage === "build" ? 1 : 2, ctaLabel);
  };

  const showMeter = !!detail && !detail.locked && detail.meter !== null;

  return (
    <section className={LEARN_CARD} data-testid="exam-mode-card" aria-label={t("examModeTitle")}>
      <h2 className="heading-medium !font-bold text-surface-gray-normal">{t("examModeTitle")}</h2>

      {/* Stage bar: where the student is now (not tappable - it follows the days left). */}
      <div className="mt-3 grid grid-cols-3 gap-1" aria-hidden="true">
        {STAGES.map((s, i) => (
          <i
            key={s}
            className={clsx("block h-1.5 rounded", i < stageIndex ? "bg-brand/20" : i === stageIndex ? "bg-brand" : "bg-gray-200")}
          />
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-3 gap-1">
        {STAGES.map((s, i) => {
          const name = s === "build" ? "stageBuild" : s === "mock" ? "stageMock" : "stageRevise";
          const range = s === "build" ? "stageBuildRange" : s === "mock" ? "stageMockRange" : "stageReviseRange";
          return (
            <div key={s} className={i === stageIndex ? "text-brand" : "text-surface-gray-muted"}>
              <p className={clsx("body-xsmall", i === stageIndex ? "!font-bold" : "!font-semibold")}>{t(name)}</p>
              <p className="body-xsmall !font-normal text-surface-gray-muted">{t(range)}</p>
            </div>
          );
        })}
      </div>

      <div className={clsx("mt-3 flex items-start gap-3 rounded-xl p-3", tone.soft)}>
        <div className="min-w-0 flex-1">
          <p className={clsx("body-xsmall !font-bold tracking-wide", tone.text)}>{t("examModeDays", { days })}</p>
          <p className="heading-medium !font-bold text-surface-gray-normal">{t(`advice${adviceKey}Title`)}</p>
          <p className="body-small !font-normal text-surface-gray-subtle">{t(`advice${adviceKey}Text`)}</p>
        </div>
        <span className={clsx("shrink-0 heading-2xlarge !font-bold tabular-nums", tone.text)}>
          {t("examModeShort", { days })}
        </span>
      </div>

      {showMeter && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            { label: t("examModeToday"), value: Math.round(detail!.display_meter ?? detail!.meter ?? 0), cls: "text-surface-gray-normal" },
            { label: t("examModeNeeded"), value: Math.round(detail!.pass_mark), cls: "text-[var(--color-success-strong)]" },
          ].map((x) => (
            <div key={x.label} className={clsx("rounded-xl p-2 text-center", LEARN_SOFT)}>
              <p className={clsx("heading-large !font-bold tabular-nums", x.cls)}>{x.value}</p>
              <p className="body-xsmall text-surface-gray-muted">{x.label}</p>
            </div>
          ))}
        </div>
      )}

      {canAct && (
        <div className="mt-3">
          <MainButton
            fullWidth
            size="md"
            text={ctaLabel}
            bgColor={tone.solid}
            loading={going === goal?.key}
            rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
            onClick={act}
          />
        </div>
      )}
    </section>
  );
}
