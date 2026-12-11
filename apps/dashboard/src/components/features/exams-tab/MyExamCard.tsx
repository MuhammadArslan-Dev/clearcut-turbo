"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import Skeleton from "@clearcut/ui/skeleton";
import type { ExamEnrollmentWithExam } from "@/lib/dashboard/learning";
import type { CutoffMeterSummary } from "@/lib/dashboard/cutoffMeter";
import type { CourseProgressSummary } from "@/lib/dashboard/userInteractions";
import { daysToExam, levelName, paperName } from "@/lib/dashboard/courseCardMeta";
import { getCourseStatus } from "@/lib/status/getCourseStatus";
import type { CourseStatus } from "@/lib/status/courseStatus";
import { trialDaysLeft } from "@/lib/status/trialDaysLeft";
import ExamLogo from "./ExamLogo";
import { Link } from "@/i18n/navigation";
import { useLinkPrefetch } from "@/hooks/useAllowPrefetch";
import OfficialSiteLink from "./OfficialSiteLink";

const STATUS_TEXT: Partial<Record<CourseStatus, string>> = {
  trial: "text-[var(--color-warning)]",
  active: "text-[var(--color-success)]",
  trial_end: "text-[var(--color-danger)]",
  expired: "text-[var(--color-danger)]",
};
const METER_FILL = {
  red: "bg-[var(--color-danger)]",
  yellow: "bg-[var(--color-warning-muted)]",
  green: "bg-[var(--color-success)]",
} as const;

/**
 * "My exams" card (Exams tab, phase 145, Option 11): logo, "{exam} {level}", plan status, score / progress bar, Continue.
 * Same sources as the Learn card: enrolment status + trialDaysLeft, the batched Cutoff Meter (only when it is on and
 * unlocked), else the chapters progress; Continue is the Learn card's own handler (`onContinue`).
 */
export default function MyExamCard({
  enrollment,
  meter,
  meterLoading,
  progress,
  onContinue,
  continueHref,
}: {
  enrollment: ExamEnrollmentWithExam;
  meter?: CutoffMeterSummary;
  meterLoading?: boolean;
  progress?: CourseProgressSummary;
  onContinue: () => void;
  /** Phase 169: where Continue goes (link); `onContinue` then only runs the side effects. Undefined = it opens the setup sheet. */
  continueHref?: string;
}) {
  const t = useTranslations();
  const linkPrefetch = useLinkPrefetch();
  const exam = enrollment.exam;
  const status = enrollment.status as CourseStatus;
  const { label } = getCourseStatus(status, t, { trialDaysLeft: trialDaysLeft(enrollment.created_at) });
  const statusLabel = status === "active" ? `✓ ${t("myCourses.planFull")}` : label;
  const level = levelName(enrollment.metadata) ?? paperName(enrollment.metadata);
  const days = daysToExam(exam?.metadata);

  const showScore = !!meter && !meter.locked && (meter.display_meter ?? meter.meter) != null && meter.max_marks > 0;
  const score = showScore ? Math.round((meter!.display_meter ?? meter!.meter) as number) : 0;
  const total = progress?.chapters_total ?? 0;
  const done = progress?.chapters_completed ?? 0;
  const showChapters = !showScore && !meterLoading && total > 0;
  const pct = showScore ? Math.min(100, Math.max(0, (score / meter!.max_marks) * 100)) : showChapters ? Math.min(100, (done / total) * 100) : 0;
  const fill = showScore ? METER_FILL[meter!.colour ?? "red"] ?? "bg-brand" : "bg-brand";

  const continueClass =
    "body-medium mt-auto flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-brand px-4 py-2.5 !font-bold text-white hover:bg-[var(--color-brand-hover)]";
  const continueLabel = (
    <>
      {status === "active" ? t("myCourses.continueLearningActive") : t("myCourses.continueLearning")}
      <ChevronRight size={15} aria-hidden="true" />
    </>
  );

  return (
    <article
      className="flex h-full flex-col rounded-2xl border border-[var(--color-border-gray-subtle)] bg-white p-3.5 md:p-[18px]"
      data-testid="my-exam-card"
      data-exam={exam?.short_name}
    >
      <div className="flex items-center gap-3">
        <ExamLogo src={exam?.logo_url} name={exam?.short_name} size={44} mdSize={50} />
        <div className="min-w-0 flex-1">
          <h3 className="heading-medium !font-bold truncate text-surface-gray-normal">
            {exam?.short_name} {level}
          </h3>
          <p className={clsx("body-xsmall !font-bold", STATUS_TEXT[status] ?? "text-surface-gray-muted")}>
            {statusLabel}
            {days != null && <span className="text-surface-gray-muted"> · {t("myCourses.daysToExam", { days })}</span>}
          </p>
          <OfficialSiteLink href={exam?.official_domain_link} examName={exam?.short_name} />
        </div>
      </div>

      {meterLoading ? (
        <Skeleton variant="rectangular" width="100%" height={7} borderRadius={4} className="mt-3 block" />
      ) : showScore || showChapters ? (
        <div className="mt-3 flex items-center gap-2">
          <div className="h-[7px] flex-1 overflow-hidden rounded bg-[var(--color-background-gray-subtle)]">
            <div className={clsx("h-full rounded", fill)} style={{ width: `${pct}%` }} />
          </div>
          <span className="body-xsmall whitespace-nowrap !font-bold text-surface-gray-normal">
            {showScore ? score : done}
            <span className="!font-normal text-surface-gray-muted">
              {" "}/ {showScore ? meter!.max_marks : total}
              {showChapters && ` ${t("myCourses.chaptersLabel")}`}
            </span>
          </span>
        </div>
      ) : null}

      {/* Phase 169: with a subject picked Continue is a real link (prefetched, new tab works); without one it is the
          setup-sheet button. */}
      {continueHref ? (
        <Link href={continueHref} prefetch={linkPrefetch} onClick={() => onContinue()} className={continueClass} style={{ marginTop: 12 }}>
          {continueLabel}
        </Link>
      ) : (
        <button type="button" onClick={onContinue} className={continueClass} style={{ marginTop: 12 }}>
          {continueLabel}
        </button>
      )}
    </article>
  );
}
