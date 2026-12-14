"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Meter, type MeterHandle } from "@clearcut/motion/meters/meter";
import { ZONES, zoneOf } from "@clearcut/motion/meters/zones";
import { Sparkline } from "@clearcut/motion/meters/sparkline";
import { meterPill } from "@/lib/dashboard/meterPill";
import dynamic from "next/dynamic";
import { useModalStore } from "@/store/modal/useModalStore";
import { trackMeterClicked, type MeterCtx } from "@/lib/analytics/cutoffMeter";
import { useMeterTracking } from "@/hooks/course/useMeterTracking";
import { useAuth } from "@/providers/AuthProvider";
import type { ExamEnrollmentWithExam } from "@/lib/dashboard/learning";
import { MY_COURSES_KEY } from "@/hooks/course/useMyActiveCourses";
import { levelName, paperName } from "@/lib/dashboard/courseCardMeta";
import TodayGoalsCard from "./TodayGoalsCard";
import { useCutoffMeterInfoStore } from "@/components/modals/cutoff-meter/useCutoffMeterInfoStore";

const CutoffMeterInfoModal = dynamic(() => import("@/components/modals/cutoff-meter/CutoffMeterInfoModal"), {
  ssr: false,
});
import Skeleton from "@clearcut/ui/skeleton";
import MainButton from "@/components/ui/button/main-button";
import ProgressBar from "@/components/ui/ProgressBar";
import { skipToken, useQuery } from "@tanstack/react-query";
import { useProgressCapabilities } from "@/components/features/preparation/hooks/useProgressCapabilities";
import { useGetCurrentCourse } from "@/hooks/course/useGetCurrentCourse";
import { useCutoffMeter } from "@/hooks/course/useCutoffMeter";
import { isApiError } from "@/lib/api/api-error";
import {
  unlockMinQuestions,
  type CutoffMeterDetail,
} from "@/lib/dashboard/cutoffMeter";

/**
 * Preparation → Target tab (phase 99): Cutoff Meter gauge, today's plan and
 * predicted marks per subject, from ONE `GET /v2/cutoff-meter/{course}`.
 * Gauge + zone colours are the approved Cutoff Meter Studio artwork
 * (`@clearcut/motion/meters`); text is ours (en / hi / mr).
 */

const CARD = "rounded-md border border-[var(--color-border-gray-subtle)] bg-white p-4";

/* ───────────────────────── Meter card ───────────────────────── */

/**
 * The studio's Meter Screen gauge card, 1:1 (reference 2026-11-11): big gauge
 * with "Cutoff N" at the tick, number + "predicted marks / max", the zone pill
 * under it, the gap line, "Range ±N · based on N tests", and a dashed row with
 * the "Last 5 weeks" sparkline (from meter_history).
 */
type TrackCtx = Omit<MeterCtx, "surface" | "userId">;

function MeterCard({ m, track }: { m: CutoffMeterDetail; track: TrackCtx }) {
  const t = useTranslations();
  const tc = useTranslations("myCourses");
  const locale = useLocale();
  const ref = useRef<MeterHandle>(null);
  // Phase 108: Unlocked / Score Updated / Zone Changed.
  useMeterTracking(m, { surface: "target_page", ...track });
  const locked = m.locked || m.meter === null;
  const cooling = !locked && !!m.cooling?.active;
  const value = Math.round(m.display_meter ?? m.meter ?? 0);
  const gap = m.display_gap ?? m.gap ?? 0;
  const pass = Math.round(m.pass_mark);
  // Unlock rule: any test with this many questions (backend config).
  const toUnlock = unlockMinQuestions(m);
  const change = !locked && !cooling && m.change ? Math.round(m.change) : 0;
  const trend = m.trend ?? [];
  const zone = locked ? "locked" : zoneOf(value, { max: m.max_marks, cutoff: pass });
  // Tap the card → "How your Cutoff Meter works" (same page-level modal as the course card).
  const openModal = useModalStore((st) => st.open);
  const setInfoMeter = useCutoffMeterInfoStore((st) => st.setMeter);
  const openInfo = () => {
    trackMeterClicked(m, { surface: "target_page", ...track });
    setInfoMeter(m, "gauge", track);
    openModal("cutoff-meter-info");
  };

  // Score dropped / went up: the studio's delta chip (+ wobble on a drop) once the needle has settled.
  useEffect(() => {
    if (!change) return;
    const id = setTimeout(() => {
      ref.current?.delta(change);
      if (change < 0) ref.current?.wobble();
    }, 1400);
    return () => clearTimeout(id);
  }, [change]);

  return (
    <section
      role="button"
      tabIndex={0}
      onClick={openInfo}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openInfo();
        }
      }}
      className={clsx(CARD, "cursor-pointer px-4 pt-4 pb-3.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]")}
      style={cooling ? { background: "linear-gradient(180deg, var(--color-background-gray-subtle), white)" } : undefined}
      aria-label={t("myCourses.meterInfo.title")}
    >
      {/* Studio gauge, scaled to the card like the reference (≈ 300px). */}
      <div className="mx-auto w-full max-w-[300px]">
        <Meter
          ref={ref}
          fluid
          variant="gauge"
          lang={locale === "hi" ? "hi" : "en"}
          scale={{ max: m.max_marks, cutoff: pass }}
          locked={locked}
          value={locked ? undefined : value}
          band={m.band ?? 0}
          cooling={cooling}
          hideCoolChip
          pill={meterPill(m, (k) => tc(k))}
          caption={t("target.predictedCaption", { max: m.max_marks })}
          cutoffLabel={tc("meterCutoff", { pass })}
        />
      </div>
      <div className="mt-2.5 text-center">
        <p className="text-[17px] leading-6 font-bold text-surface-gray-normal">
          {locked
            ? tc("meterUnlock", { count: toUnlock })
            : cooling
              ? tc("meterCooled", { marks: Math.round(m.cooling.decay) })
              : gap > 0
                ? tc("meterGap", { marks: Math.ceil(gap) })
                : tc("meterAbove", { marks: Math.round(-gap) })}
        </p>
        {!locked && !!m.band && (
          <p className="mt-0.5 text-[14px] leading-5 text-surface-gray-muted">
            {m.tests_count
              ? tc("meterRangeTests", { band: m.band, tests: m.tests_count })
              : tc("meterRange", { band: m.band })}
          </p>
        )}
        {!locked && !cooling && gap > 0 && !!m.gain_plan?.length && (
          <p className="mt-0.5 text-[14px] leading-5 text-surface-gray-muted">
            {tc("meterGain", { sections: m.gain_plan.map((g) => `${g.name} +${g.gain}`).join(", ") })}
          </p>
        )}
        {!locked && !!m.study_plan && (
          <p className="mt-0.5 text-[14px] leading-5 text-surface-gray-muted">
            {tc("meterPlan", { status: m.study_plan.status, days: m.study_plan.days_left, chapters: m.study_plan.chapters_left })}
          </p>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-dashed border-[var(--color-border-gray-subtle)] pt-3 text-[13px] text-surface-gray-muted">
        {trend.length > 1 ? (
          <>
            <span>{t("target.last5Weeks")}</span>
            <span className="flex items-center gap-1.5">
              <Sparkline trend={trend} zone={zone} />
              <b className="tabular-nums text-surface-gray-normal">
                {trend[trend.length - 1] - trend[0] >= 0 ? "+" : "−"}
                {Math.abs(trend[trend.length - 1] - trend[0])}
              </b>
            </span>
          </>
        ) : (
          <>
            <span>{t("target.accuracyTarget")}</span>
            <b className="text-surface-gray-normal">{t("target.accuracyValue")}</b>
          </>
        )}
      </div>
    </section>
  );
}

/* ───────────────────────── Marks breakdown ───────────────────────── */

function MarksBreakdown({ m }: { m: CutoffMeterDetail }) {
  const t = useTranslations();
  const locked = m.locked || m.meter === null;
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    // Studio: subject bars grow in after the needle (≈ 1.1 s).
    const id = setTimeout(() => setGrown(true), 1100);
    return () => clearTimeout(id);
  }, []);

  const rows = useMemo(() => (m.sections ?? []).filter((s) => s.total_marks > 0), [m.sections]);

  return (
    <section className={CARD}>
      <h2 className="heading-medium !font-bold text-surface-gray-normal">{t("target.marksFrom")}</h2>
      {locked || !rows.length ? (
        <p className="mt-2 body-medium text-surface-gray-muted">{t("target.breakdownLocked")}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((s) => {
            const tested = (s.attempted ?? 0) > 0;
            // What the student has actually shown in THIS subject: accuracy × subject marks (client, 2026-11-13).
            // 0 correct → 0, nothing answered → 0, never negative. The Cutoff Meter total above additionally blends
            // the documented starting estimate (spec 1.1) for subjects with few answers — see the note below.
            const rawAccuracy = Math.min(Math.max(s.raw_accuracy ?? (tested ? s.correct / s.attempted : 0), 0), 1);
            const earned = rawAccuracy * s.total_marks;
            const pct = rawAccuracy;
            const c = !tested ? "var(--color-border-gray-subtle)" : pct < 0.5 ? ZONES.need.c : pct < 0.6 ? ZONES.almost.c : ZONES.clear.c;
            return (
              <li key={s.section_id} className="grid grid-cols-[minmax(0,1fr)_44%_3.75rem] items-center gap-3">
                <span className="leading-tight body-medium !font-normal text-surface-gray-normal" title={s.name}>
                  <span className="line-clamp-2">{s.name}</span>
                  <span className="mt-0.5 block body-small !font-normal text-surface-gray-muted">
                    {tested
                      ? t("target.breakdownCorrect", { correct: s.correct, attempted: s.attempted, percent: Math.round(rawAccuracy * 100) })
                      : t("target.breakdownNotTested")}
                  </span>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-[var(--color-background-gray-subtle)]">
                  <i
                    className="block h-full rounded-full motion-safe:transition-[width] motion-safe:duration-[900ms] motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{ width: grown ? `${pct * 100}%` : 0, background: c }}
                  />
                </span>
                <b className={clsx("text-right body-medium !font-bold tabular-nums", tested ? "text-surface-gray-normal" : "text-surface-gray-muted")}>
                  {Math.round(earned)}/{s.total_marks}
                </b>
              </li>
            );
          })}
        </ul>
      )}
      {!locked && rows.some((s) => s.attempted < (m.scoring?.estimate_below ?? 30)) && (
        <p className="mt-3 body-small !font-normal text-surface-gray-muted">
          {t("target.breakdownNote", {
            start: Math.round(((m.scoring?.prior_correct ?? 1.5) / (m.scoring?.prior_attempts ?? 3)) * 100),
            correct: m.scoring?.prior_correct ?? 1.5,
            answers: m.scoring?.prior_attempts ?? 3,
            enough: m.scoring?.estimate_below ?? 30,
          })}
        </p>
      )}
    </section>
  );
}

/* ───────────────────────── Page ───────────────────────── */

function TargetSkeleton() {
  return (
    <div className="space-y-3" aria-hidden="true">
      <Skeleton variant="rectangular" height={150} borderRadius={16} />
      <Skeleton variant="rectangular" height={300} borderRadius={16} />
      <Skeleton variant="rectangular" height={180} borderRadius={16} />
    </div>
  );
}

export default function TargetPage({ courseId }: { courseId: string }) {
  const t = useTranslations();
  const router = useRouter();
  useGetCurrentCourse({ courseId }); // topbar title
  const { caps, ready } = useProgressCapabilities();
  const { data, isLoading, isError, error, refetch, isFetching } = useCutoffMeter(courseId, caps.cutoff_meter);

  // Meter off, or not this user's course → back to the Course tab.
  const notFound = isError && isApiError(error) && error.status === 404;
  useEffect(() => {
    if ((ready && !caps.cutoff_meter) || notFound) router.replace(`/preparation/${courseId}`);
  }, [ready, caps.cutoff_meter, notFound, courseId, router]);

  // The enrolment the Learn card shows for this course (the last-active paper, phase 106) — read from
  // the cached my-courses list, never fetched just for analytics (enabled: false). The current-course
  // store holds an arbitrary row of the course group, so its level / paper can differ from the card.
  const { data: mine } = useQuery<{ active_course?: ExamEnrollmentWithExam | null; courses?: ExamEnrollmentWithExam[] }>({ queryKey: MY_COURSES_KEY, queryFn: skipToken });
  const same = [mine?.active_course, ...(mine?.courses ?? [])].find((c) => c?.group_code === courseId) ?? null;
  const track: TrackCtx = {
    courseId,
    examName: same?.exam?.short_name,
    level: levelName(same?.metadata),
    paper: paperName(same?.metadata),
  };
  const { isOpen, stack } = useModalStore();
  const activeModal = stack[stack.length - 1];

  return (
    <div className="mx-auto w-full max-w-[560px] space-y-3 px-4 py-4">
      {/* Page-level modal, same pattern as LearnPage / the profile page. */}
      {isOpen && activeModal === "cutoff-meter-info" && <CutoffMeterInfoModal />}
      {!data && (isLoading || !ready || notFound) ? (
        <TargetSkeleton />
      ) : isError || !data ? (
        <div className={clsx(CARD, "text-center")}>
          <p className="body-medium text-surface-gray-normal">{t("target.error")}</p>
          <MainButton className="mx-auto mt-3 max-w-[200px]" loading={isFetching} onClick={() => refetch()} text={t("target.retry")} />
        </div>
      ) : (
        <>
          <MeterCard m={data} track={track} />
          <TodayGoalsCard m={data} courseId={courseId} track={track} />
          <MarksBreakdown m={data} />
        </>
      )}
    </div>
  );
}
