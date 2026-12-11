"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { CheckIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { trackEvent } from "@/lib/analytics/browser";
import { examModeState, type ExamModeStage } from "@/lib/dashboard/examMode";
import {
  buildDayStrip,
  buildMeterChart,
  checklistKey,
  parseChecklist,
  stripStartOffset,
} from "@/lib/dashboard/examModeSwitcher";
import { levelName, paperName } from "@/lib/dashboard/courseCardMeta";
import { LEARN_CARD, LEARN_SOFT } from "./styles";
import { useLearnCourse, useLearnCutoff } from "./useLearnCourse";
import { useOpenGoal, type Goal } from "./useOpenGoal";

const STAGES: ExamModeStage[] = ["build", "mock", "revise"];
const ADVICE = { build: "Build", mock: "Mock", revise: "Revise" } as const;
const RANGE = { build: "stageBuildRange", mock: "stageMockRange", revise: "stageReviseRange" } as const;
const CHECK_KEYS = ["examModeCheck1", "examModeCheck2", "examModeCheck3", "examModeCheck4"] as const;

/** Per-stage colours (design: blue -> amber -> red), same tokens / palette as the original ExamModeCard. */
const TONE: Record<ExamModeStage, { text: string; soft: string; solid: string }> = {
  build: { text: "text-brand", soft: "bg-[var(--color-primary-bg-soft)]", solid: "var(--color-brand)" },
  mock: { text: "text-amber-600", soft: "bg-amber-100", solid: "var(--color-warning)" },
  revise: { text: "text-[var(--color-danger)]", soft: "bg-[var(--color-danger-bg-soft)]", solid: "var(--color-danger)" },
};

const CHART_BOX = { width: 300, height: 100, padX: 8, top: 24, bottom: 30 };

export interface ExamModeMeter {
  /** Today's meter (display value). */
  today: number;
  /** Pass mark ("Needed"). */
  needed: number;
  /** Real weekly meter history, oldest first (may be empty). */
  trend?: number[];
}

export interface ExamModeCta {
  label: string;
  loading?: boolean;
  onClick: () => void;
  /** Phase 169: where the CTA goes; makes it a real link (onClick then only runs the side effects). */
  href?: string;
}

/** Real Cutoff Meter data only: the weekly history as a line with the "Needed" line, else the Today / Needed tiles. */
function MeterChart({ meter }: { meter: ExamModeMeter }) {
  const t = useTranslations("DashboardHome");
  const tr = useTranslations();
  const today = Math.round(meter.today);
  const needed = Math.round(meter.needed);
  const chart = useMemo(
    () => buildMeterChart(meter.trend, meter.today, meter.needed, CHART_BOX),
    [meter.trend, meter.today, meter.needed],
  );

  if (!chart) {
    return (
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[
          { label: t("examModeToday"), value: today, cls: "text-surface-gray-normal" },
          { label: t("examModeNeeded"), value: needed, cls: "text-[var(--color-success-strong)]" },
        ].map((x) => (
          <div key={x.label} className={clsx("rounded-xl p-2 text-center", LEARN_SOFT)}>
            <p className={clsx("heading-large !font-bold tabular-nums", x.cls)}>{x.value}</p>
            <p className="body-xsmall text-surface-gray-muted">{x.label}</p>
          </div>
        ))}
      </div>
    );
  }

  const { width, height, padX } = CHART_BOX;
  const line = chart.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const labelBelow = chart.last.y < height - 40;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={t("examModeChartLabel", { today, needed })}
      className="mt-3 block"
      data-testid="exam-mode-chart"
    >
      <line
        x1={padX}
        x2={width - padX}
        y1={chart.passY}
        y2={chart.passY}
        stroke="var(--color-success-strong)"
        strokeDasharray="4 4"
        strokeWidth="1.4"
      />
      <text
        x={width - padX}
        y={chart.passY - 6}
        textAnchor="end"
        fontSize="10"
        fontWeight="700"
        style={{ fill: "var(--color-success-strong)" }}
      >
        {t("examModeNeeded")} {needed}
      </text>
      <polyline
        points={line}
        fill="none"
        stroke="var(--color-brand)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={chart.last.x} cy={chart.last.y} r="5.5" fill="white" stroke="var(--color-brand)" strokeWidth="3" />
      <text
        x={chart.last.x}
        y={labelBelow ? chart.last.y + 18 : chart.last.y - 10}
        textAnchor="end"
        fontSize="10"
        fontWeight="800"
        style={{ fill: "var(--color-surface-gray-normal)" }}
      >
        {t("examModeToday")} {today}
      </text>
      <text x={padX} y={height - 4} fontSize="9.5" style={{ fill: "var(--color-surface-gray-muted)" }}>
        {tr("target.last5Weeks")}
      </text>
    </svg>
  );
}

/** Seven real calendar days (IST), today filled, the exam day marked. The label is the stage word only. */
function DayStrip({ days, start, now }: { days: number; start: number; now?: Date }) {
  const t = useTranslations("DashboardHome");
  const strip = useMemo(() => buildDayStrip(days, start, now), [days, start, now]);
  return (
    <div className="mt-3 grid auto-cols-fr grid-flow-col gap-1" data-testid="exam-mode-strip">
      {strip.map((d) => (
        <div
          key={d.offset}
          className={clsx(
            "min-w-0 rounded-xl py-1.5 text-center",
            d.isToday ? "bg-brand text-white" : LEARN_SOFT,
          )}
        >
          <p className={clsx("body-xsmall !font-normal", d.isToday ? "text-white/80" : "text-surface-gray-muted")}>
            {t("weekdayShort", { d: String(d.weekday) })}
          </p>
          <p className="heading-small !font-bold tabular-nums leading-tight">{String(d.date).padStart(2, "0")}</p>
          <p
            className={clsx(
              "body-xsmall truncate !font-bold",
              d.isToday ? "text-white" : d.isExam ? "text-[var(--color-danger)]" : "text-amber-600",
            )}
          >
            {d.isExam ? t("examModeExamDay") : t("examModeMockDay")}
          </p>
        </div>
      ))}
    </div>
  );
}

/** Generic advice, not user data. Ticks are device-local (localStorage per course); the card works without storage. */
function Checklist({ courseKey }: { courseKey: string }) {
  const t = useTranslations("DashboardHome");
  const [checks, setChecks] = useState<boolean[]>(() => CHECK_KEYS.map(() => false));

  useEffect(() => {
    try {
      setChecks(parseChecklist(window.localStorage.getItem(checklistKey(courseKey)), CHECK_KEYS.length));
    } catch {
      /* storage unavailable: start unticked */
    }
  }, [courseKey]);

  const toggle = (i: number) => {
    setChecks((prev) => {
      const next = prev.map((v, j) => (j === i ? !v : v));
      try {
        window.localStorage.setItem(checklistKey(courseKey), JSON.stringify(next));
      } catch {
        /* storage unavailable: the tick still shows for this visit */
      }
      return next;
    });
  };

  return (
    <div
      className={clsx("mt-3 rounded-xl px-3 py-1", TONE.revise.soft)}
      role="group"
      aria-label={t("examModeChecklist")}
      data-testid="exam-mode-checklist"
    >
      {CHECK_KEYS.map((k, i) => (
        <button
          key={k}
          type="button"
          role="checkbox"
          aria-checked={checks[i]}
          onClick={() => toggle(i)}
          className={clsx(
            "flex min-h-11 w-full items-center gap-2.5 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]",
            i > 0 && "border-t border-[var(--color-border-gray-subtle)]",
          )}
        >
          <span
            aria-hidden="true"
            className={clsx(
              "flex size-[18px] shrink-0 items-center justify-center rounded-md border-2",
              checks[i] ? "border-[var(--color-danger)] bg-[var(--color-danger)] text-white" : "border-[var(--color-border-gray-subtle)] bg-white",
            )}
          >
            {checks[i] && <CheckIcon width={12} strokeWidth={3.5} />}
          </span>
          <span className={clsx("body-small !font-semibold text-surface-gray-normal", checks[i] && "opacity-60 line-through")}>
            {t(k)}
          </span>
        </button>
      ))}
    </div>
  );
}

export interface ExamModeSwitcherViewProps {
  /** Whole days to the exam (0 = exam day). */
  days: number;
  /** The stage the days put the student in. Its tab is selected first and only it has the CTA + countdown. */
  stage: ExamModeStage;
  /** null = meter locked / missing: no chart, no tiles. */
  meter: ExamModeMeter | null;
  /** null = nothing to act on (like the old card, the button is hidden). */
  cta: ExamModeCta | null;
  /** Course key for the device-local checklist. */
  courseKey: string;
  /** Test hook: fixed "now" for the day strip. */
  now?: Date;
  /** Layout preview only: start on this tab (the real card never sets it). */
  initialTab?: ExamModeStage;
}

/** Presentational part of the Exam mode switcher (Design #11 / U9): no data fetching, so every state can be previewed. */
export function ExamModeSwitcherView({ days, stage, meter, cta, courseKey, now, initialTab }: ExamModeSwitcherViewProps) {
  const t = useTranslations("DashboardHome");
  const uid = useId();
  const [picked, setPicked] = useState<ExamModeStage | null>(initialTab ?? null);
  const shown = picked ?? stage;
  const isCurrent = shown === stage;
  const tone = TONE[shown];
  const adviceKey = ADVICE[shown];
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    let n = -1;
    if (e.key === "ArrowRight") n = (i + 1) % 3;
    else if (e.key === "ArrowLeft") n = (i + 2) % 3;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = 2;
    if (n < 0) return;
    e.preventDefault();
    setPicked(STAGES[n]);
    tabRefs.current[STAGES[n]]?.focus();
  };

  return (
    <section className={LEARN_CARD} data-testid="exam-mode-card" aria-label={t("examModeTitle")}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="heading-medium !font-bold text-surface-gray-normal">{t("examModeTitle")}</h2>
        <span className="body-xsmall text-surface-gray-muted">{t("examModeHint")}</span>
      </div>

      <div
        role="tablist"
        aria-label={t("examModeTitle")}
        className={clsx("mt-3 grid grid-cols-3 gap-1 rounded-xl p-1", LEARN_SOFT)}
      >
        {STAGES.map((s, i) => {
          const on = s === shown;
          return (
            <button
              key={s}
              ref={(el) => {
                tabRefs.current[s] = el;
              }}
              id={`${uid}-tab-${s}`}
              type="button"
              role="tab"
              aria-selected={on}
              aria-controls={`${uid}-panel`}
              tabIndex={on ? 0 : -1}
              data-testid={`exam-mode-tab-${s}`}
              onClick={() => setPicked(s)}
              onKeyDown={(e) => onTabKey(e, i)}
              className={clsx(
                "body-xsmall flex min-h-11 min-w-0 items-center justify-center rounded-[9px] px-1 text-center !font-bold outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]",
                on ? "bg-white text-brand shadow-sm" : "text-surface-gray-muted",
              )}
            >
              {t("examModeTab", { range: t(RANGE[s]) })}
            </button>
          );
        })}
      </div>

      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${shown}`} data-testid={`exam-mode-panel-${shown}`}>
        <div className="mt-3.5 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className={clsx("body-xsmall !font-bold tracking-wide uppercase", tone.text)}>
              {isCurrent ? t("examModeDays", { days }) : t(RANGE[shown])}
            </p>
            <p className="heading-medium !font-bold text-surface-gray-normal">{t(`advice${adviceKey}Title`)}</p>
            <p className="body-small !font-normal text-surface-gray-subtle">{t(`advice${adviceKey}Text`)}</p>
          </div>
          {isCurrent ? (
            <span className={clsx("shrink-0 heading-2xlarge !font-bold tabular-nums", tone.text)}>
              {t("examModeShort", { days })}
            </span>
          ) : (
            <span
              data-testid="exam-mode-preview-cue"
              className={clsx("shrink-0 rounded-full px-2 py-0.5 body-xsmall !font-bold", tone.soft, tone.text)}
            >
              {t("examModePreview")}
            </span>
          )}
        </div>

        {shown === "build" && meter && <MeterChart meter={meter} />}
        {shown === "mock" && <DayStrip days={days} start={stripStartOffset(days)} now={now} />}
        {shown === "revise" && <Checklist courseKey={courseKey} />}

        {isCurrent && cta && (
          <div className="mt-3">
            <MainButton
              fullWidth
              size="md"
              text={cta.label}
              bgColor={tone.solid}
              loading={cta.loading}
              rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
              onClick={cta.onClick}
              href={cta.href}
            />
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Learn page "Exam mode" as Design #11's stage switcher (phase 149): a 3-tab switcher with a different panel per
 * stage. Replaces `ExamModeCard` behind `USE_EXAM_MODE_SWITCHER` in LearnPage (the old card is kept).
 *
 * Visibility is unchanged (`examModeState`: real exam date, fewer than 30 days before it, or the exam day). The tab
 * of the current stage is selected first; the other tabs only PREVIEW their panel (stage range instead of a day
 * count, a "Preview" cue, no CTA).
 *
 * Real data only - the backend has no forecast / pace / day plan, so none is drawn:
 *  - Build: the Cutoff Meter's real weekly history as a line + the pass mark + today (Today / Needed tiles when
 *    there are fewer than 2 points; nothing when the meter is locked).
 *  - Mock: the real next 7 calendar days (IST), today filled, the exam day marked; the label is only "Mock".
 *  - Revise: generic advice checklist, ticks kept on this device.
 *  - CTA (current stage only): exactly the old card's - next sectional goal / next full-length goal via
 *    `useOpenGoal`, notes + PYQs (with "Content Started" source quick_revision) in the last stage.
 */
export default function ExamModeSwitcherCard() {
  const t = useTranslations("DashboardHome");
  const { course } = useLearnCourse();
  const { detail } = useLearnCutoff(course);
  const state = useMemo(() => examModeState(course?.exam?.metadata), [course?.exam?.metadata]);
  const { hrefFor, track, going } = useOpenGoal(detail, {
    courseId: course?.group_code ? String(course.group_code) : null,
    examName: course?.exam?.short_name,
    level: levelName(course?.metadata),
    paper: paperName(course?.metadata),
  });
  const busy = useRef(false);

  if (!state || !course?.group_code) return null;
  const { days, stage } = state;
  const goal: Goal | undefined =
    stage === "build" ? detail?.goals?.sectional_test : stage === "mock" ? detail?.goals?.full_length_test : undefined;
  const goalOk = !!goal && goal.status !== "none";
  const canAct = stage === "revise" ? !!course.stage_id : goalOk;
  const ctaLabel = t(`advice${ADVICE[stage]}Cta`);

  // Phase 169: the CTA is a link (MainButton href); this keeps only the synchronous side effects, run before it
  // navigates (trackEvent is synchronous, so the old await was a no-op).
  const href = stage === "revise" ? `/${course.group_code}/content/notes` : goal ? (hrefFor(goal) ?? undefined) : undefined;
  const act = () => {
    if (stage === "revise") {
      if (busy.current) return; // double tap: one event
      busy.current = true;
      trackEvent("Content Started", { source: "quick_revision", exam_name: course.exam?.short_name ?? "" });
      return;
    }
    if (goal) track(goal, stage === "build" ? 1 : 2, ctaLabel);
  };

  const showMeter = !!detail && !detail.locked && detail.meter !== null;
  return (
    <ExamModeSwitcherView
      days={days}
      stage={stage}
      courseKey={String(course.group_code)}
      meter={
        showMeter
          ? {
              today: detail!.display_meter ?? detail!.meter ?? 0,
              needed: detail!.pass_mark,
              trend: detail!.trend,
            }
          : null
      }
      cta={canAct ? { label: ctaLabel, loading: going === goal?.key, onClick: act, href } : null}
    />
  );
}
