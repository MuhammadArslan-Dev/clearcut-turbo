"use client";

import Text from "@clearcut/ui/text";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
    <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export type StepperKey = "exam" | "paper" | "level" | "dashboard";

/** Orientation stepper for the wizard: exam -> level -> dashboard for most
 * exams (every chapter is tracked by default, so there's no separate
 * "customize subjects" step), or exam -> paper -> level -> dashboard for an
 * exam with an explicit Paper tier (e.g. CTET's Paper 1/Paper 2 — see
 * PaperPickerStep). Purely presentational — SyllabusTrackerApp owns the
 * actual step state and tells this component which key is active; the
 * `hasPaper` flag only controls whether the "Paper" entry renders at all. */
export default function Stepper({
  activeKey,
  hasPaper = false,
  compact = false,
  locale = "en",
}: {
  activeKey: StepperKey | "loading";
  hasPaper?: boolean;
  /** Circles and labels only (the steps after the exam is chosen). */
  compact?: boolean;
  locale?: Locale;
}) {
  const t = getSyllabusStrings(locale);
  const STEPS = [
    { key: "exam" as const, label: t.stepExamLabel, sub: t.stepExamSub },
    ...(hasPaper ? [{ key: "paper" as const, label: t.stepPaperLabel, sub: t.stepPaperSub }] : []),
    { key: "level" as const, label: t.stepLevelLabel, sub: t.stepLevelSub },
    { key: "dashboard" as const, label: t.stepTrackLabel, sub: t.stepTrackSub },
  ];
  const currentIndex = STEPS.findIndex((s) => s.key === activeKey);
  if (currentIndex === -1) return null;

  // Fixed-width columns with flexible connectors between them: the circles sit
  // inset from the edges like the design, for both 3 and 4 steps.
  const columns =
    STEPS.length > 3 ? "[--col:84px] md:[--col:190px]" : "[--col:100px] md:[--col:256px]";

  return (
    <ol className={`mb-4 flex items-start [--dot:40px] md:mb-6 md:[--dot:52px] ${columns}`} aria-label={t.stepperAriaLabel}>
      {STEPS.map((s, i) => {
        const done = i < currentIndex;
        const active = i === currentIndex;
        const last = i === STEPS.length - 1;

        return (
          <li key={s.key} className={`flex items-start ${last ? "" : "flex-1"}`} aria-current={active ? "step" : undefined}>
            <span className="relative z-10 flex w-[var(--col)] shrink-0 flex-col items-center text-center">
              <span
                className={`flex h-[var(--dot)] w-[var(--dot)] shrink-0 items-center justify-center rounded-full text-sm !font-medium transition-all duration-200 ${
                  done || active ? "bg-brand text-white" : "border-2 border-[var(--color-border-gray-subtle)] bg-white text-text-gray-muted"
                }`}
              >
                {done ? <CheckIcon /> : i + 1}
              </span>
              <Text as="span" variant="body-small" weight="semibold" color="gray-normal" className="mt-2">
                {s.label}
              </Text>
              {!compact && (
                <Text as="span" variant="body-small" color="gray-muted" className="block px-1">
                  {s.sub}
                </Text>
              )}
            </span>
            {!last && (
              <span
                aria-hidden="true"
                className={`mx-[calc(var(--dot)/2+10px-var(--col)/2)] mt-[calc(var(--dot)/2-1px)] h-0.5 flex-1 rounded-full transition-colors duration-300 ${done ? "bg-brand" : "bg-[var(--color-border-gray-subtle)]"}`}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
