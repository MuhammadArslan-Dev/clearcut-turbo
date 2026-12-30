"use client";

import { memo } from "react";
import { CircleCheck, CircleDashed, CircleMinus, CircleX, Clock, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { NibMascot } from "@clearcut/motion/nibbu";
import type { ResultData } from "@clearcut/motion/test/flow";
import Text from "@clearcut/ui/text";

/**
 * Summary tab of the Performance Report (client-approved redesign 2026-12-11, docs/exam-page-design):
 * score ring + cutoff status, four stat tiles (correct / incorrect / skipped / time), one stacked
 * answer-distribution bar and, for a multi-section paper, the marks per section. Everything fits without
 * scrolling on a laptop; on a phone the tiles go 2 x 2.
 */
type Props = {
  /** `notAttempted` (CC-210) is set only for an exam with the 5th option; then `skipped` is shown as "Blank". */
  data: ResultData & { notAttempted?: number };
  /** Test-type badge text ("Sectional test"). */
  label: string;
  /** Whole test duration in minutes, for "24 min of 30 min". */
  totalMinutes?: number | null;
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));

function ReportSummary({ data, label, totalMinutes }: Props) {
  const t = useTranslations("modals.performanceReport");

  const hasCutoff = data.cutoff != null;
  const cutoff = data.cutoff ?? 0;
  const passed = hasCutoff && data.score >= cutoff;
  const gap = Math.max(0, cutoff - data.score);
  const scorePct = data.maxScore > 0 ? Math.min(100, Math.max(0, (data.score / data.maxScore) * 100)) : 0;
  const cutoffPct = data.maxScore > 0 ? Math.min(100, (cutoff / data.maxScore) * 100) : 0;
  // cutoff tick on the ring (12 o'clock = 0)
  const angle = (cutoffPct / 100) * 2 * Math.PI - Math.PI / 2;
  const tick = {
    x1: 100 + 76 * Math.cos(angle),
    y1: 100 + 76 * Math.sin(angle),
    x2: 100 + 92 * Math.cos(angle),
    y2: 100 + 92 * Math.sin(angle),
  };

  const hasNotAttempted = data.notAttempted !== undefined;
  const notAttempted = data.notAttempted ?? 0;
  const blankLabel = hasNotAttempted ? t("legend.blank") : t("legend.skipped");
  const totalQ = data.correct + data.wrong + data.skipped + notAttempted;
  const pct = (n: number) => (totalQ > 0 ? Math.round((n / totalQ) * 100) : 0);
  const minutes = data.timeTakenSec !== undefined ? Math.max(0, Math.round(data.timeTakenSec / 60)) : null;

  return (
    <div className="flex flex-col gap-4 px-4 pb-4 pt-2 md:px-6" data-testid="report-summary">
      {/* Result */}
      <div className="flex flex-col items-center gap-2">
        <span className="rounded-full bg-[var(--color-gray-bg-soft)] px-3 py-1 body-xsmall !font-bold uppercase tracking-wide text-surface-gray-normal">
          {label}
        </span>

        <div className="relative size-[150px] md:size-[168px]" role="img" aria-label={`${fmt(data.score)} / ${fmt(data.maxScore)}`}>
          <svg viewBox="0 0 200 200" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="100" cy="100" r="84" fill="none" strokeWidth="14" className="stroke-[var(--color-primary-bg-soft)]" />
            <circle
              cx="100"
              cy="100"
              r="84"
              fill="none"
              strokeWidth="14"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray={100}
              strokeDashoffset={100 - scorePct}
              className="stroke-[var(--color-brand)] transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
            />
            {hasCutoff && <line {...tick} strokeWidth="4" strokeLinecap="round" className="stroke-[var(--color-surface-gray-normal)]" />}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="heading-large !text-[40px] !font-bold leading-none tabular-nums text-surface-gray-normal">{fmt(data.score)}</span>
            <span className="body-medium text-surface-gray-muted">/ {fmt(data.maxScore)}</span>
            {hasCutoff && (
              <span className="mt-1.5 rounded-full bg-[var(--color-gray-bg-soft)] px-2 py-0.5 body-xsmall !font-semibold text-surface-gray-normal">
                {t("summary.cutoff", { value: fmt(cutoff) })}
              </span>
            )}
          </div>
          <div className="absolute -bottom-1 -right-3 w-11" aria-hidden="true">
            <NibMascot mood={passed ? "happy" : "determined"} accessory={passed ? "cap" : "headband"} />
          </div>
        </div>

        {hasCutoff && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 body-small !font-semibold ${
              passed
                ? "bg-[var(--color-success-bg-soft)] text-[var(--icon-positive-normal)]"
                : "bg-[color-mix(in_srgb,var(--icon-notice-subtle)_12%,white)] text-[var(--icon-notice-normal)]"
            }`}
            data-testid="cutoff-status"
          >
            {passed ? <CircleCheck size={16} aria-hidden="true" /> : <TriangleAlert size={16} aria-hidden="true" />}
            {passed ? t("summary.aboveCutoff") : t("summary.belowCutoff", { gap: fmt(gap) })}
          </span>
        )}
      </div>

      {/* Stat tiles */}
      <div className={`grid grid-cols-2 gap-2 md:gap-3 ${hasNotAttempted ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
        <Tile tone="success" icon={<CircleCheck size={18} aria-hidden="true" />} value={String(data.correct)} label={t("legend.correct")} />
        <Tile tone="danger" icon={<CircleX size={18} aria-hidden="true" />} value={String(data.wrong)} label={t("legend.incorrect")} />
        <Tile tone="gray" icon={<CircleMinus size={18} aria-hidden="true" />} value={String(data.skipped)} label={blankLabel} />
        {hasNotAttempted && (
          <Tile tone="warning" icon={<CircleDashed size={18} aria-hidden="true" />} value={String(notAttempted)} label={t("legend.notAttempted")} />
        )}
        {minutes !== null && (
          <Tile
            tone="blue"
            icon={<Clock size={18} aria-hidden="true" />}
            value={t("stats.minutes", { time: minutes })}
            label={totalMinutes ? t("summary.takenOf", { total: Math.round(totalMinutes) }) : t("summary.timeTaken")}
          />
        )}
      </div>

      {/* Answer distribution */}
      {totalQ > 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <Text as="h3" variant="body-large" weight="semibold" color="gray-normal">
            {t("distribution.title")}
          </Text>
          <div className="mt-3 flex h-6 w-full overflow-hidden rounded-full bg-[var(--color-gray-bg-soft)]" role="img" aria-label={t("distribution.title")}>
            <Seg n={data.correct} total={totalQ} color="bg-[var(--icon-positive-subtle)]" text={`${pct(data.correct)}%`} />
            <Seg n={data.wrong} total={totalQ} color="bg-[var(--icon-negative-normal)]" text={`${pct(data.wrong)}%`} />
            <Seg n={data.skipped} total={totalQ} color="bg-[var(--icon-gray-disabled)]" text={`${pct(data.skipped)}%`} />
            <Seg n={notAttempted} total={totalQ} color="bg-[var(--icon-notice-subtle)]" text={`${pct(notAttempted)}%`} />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            <Legend color="bg-[var(--icon-positive-subtle)]" text={`${t("legend.correct")}: ${pct(data.correct)}% (${data.correct})`} />
            <Legend color="bg-[var(--icon-negative-normal)]" text={`${t("legend.incorrect")}: ${pct(data.wrong)}% (${data.wrong})`} />
            <Legend color="bg-[var(--icon-gray-disabled)]" text={`${blankLabel}: ${pct(data.skipped)}% (${data.skipped})`} />
            {hasNotAttempted && (
              <Legend color="bg-[var(--icon-notice-subtle)]" text={`${t("legend.notAttempted")}: ${pct(notAttempted)}% (${notAttempted})`} />
            )}
          </div>
        </div>
      )}

      {/* Marks per section (multi-section papers) */}
      {data.sections && data.sections.length > 1 && (
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <Text as="h3" variant="body-large" weight="semibold" color="gray-normal">
            {t("summary.sections")}
          </Text>
          <div className="mt-3 flex flex-col gap-3">
            {data.sections.map((s, i) => {
              const share = s.max > 0 ? Math.min(100, (s.score / s.max) * 100) : 0;
              return (
                <div key={`${s.name}-${i}`}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="body-small min-w-0 truncate text-surface-gray-normal">{s.name}</span>
                    <span className="body-small !font-semibold tabular-nums text-surface-gray-normal">
                      {fmt(s.score)} / {fmt(s.max)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--color-gray-bg-soft)]">
                    <div className="h-full rounded-full bg-[var(--color-brand)]" style={{ width: `${share}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

type Tone = "success" | "danger" | "gray" | "blue" | "warning";
const TONE: Record<Tone, { box: string; fg: string }> = {
  success: { box: "bg-[var(--color-success-bg-soft)]", fg: "text-[var(--icon-positive-normal)]" },
  danger: { box: "bg-[var(--color-danger-bg-soft)]", fg: "text-[var(--icon-negative-normal)]" },
  gray: { box: "bg-[var(--color-gray-bg-soft)]", fg: "text-surface-gray-normal" },
  blue: { box: "bg-[var(--color-primary-bg-soft)]", fg: "text-brand" },
  warning: { box: "bg-[color-mix(in_srgb,var(--icon-notice-subtle)_12%,white)]", fg: "text-[var(--icon-notice-normal)]" },
};

const Tile = ({ tone, icon, value, label }: { tone: Tone; icon: React.ReactNode; value: string; label: string }) => (
  <div className={`flex min-h-[52px] flex-col items-center justify-center rounded-lg px-2 py-1.5 text-center max-md:min-h-[68px] max-md:py-2.5 ${TONE[tone].box}`}>
    <span className={`inline-flex items-center gap-1.5 ${TONE[tone].fg}`}>
      {icon}
      <span className="body-medium !font-bold leading-tight tabular-nums">{value}</span>
    </span>
    <span className={`body-xsmall !font-medium leading-tight ${TONE[tone].fg}`}>{label}</span>
  </div>
);

const Seg = ({ n, total, color, text }: { n: number; total: number; color: string; text: string }) =>
  n > 0 ? (
    <div className={`flex items-center justify-center overflow-hidden body-xsmall !font-bold text-white ${color}`} style={{ width: `${(n / total) * 100}%` }}>
      {n / total >= 0.1 ? text : null}
    </div>
  ) : null;

const Legend = ({ color, text }: { color: string; text: string }) => (
  <span className="inline-flex items-center gap-1.5 body-xsmall text-surface-gray-muted">
    <span className={`size-2.5 rounded-full ${color}`} aria-hidden="true" />
    {text}
  </span>
);

export default memo(ReportSummary);
