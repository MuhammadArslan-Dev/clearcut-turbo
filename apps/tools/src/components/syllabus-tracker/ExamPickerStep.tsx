"use client";

import { useEffect, useMemo, useState } from "react";
import Text from "@clearcut/ui/text";
import Skeleton from "@clearcut/ui/skeleton";
import Button from "@clearcut/ui/button";
import { fetchSyllabusExams, SyllabusExam } from "@/lib/api/syllabusApi";
import { slugify } from "@/lib/syllabusTrackerUrl";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";
import { ExamLogo } from "./trackerIcons";
import { SOFT_BORDER } from "./styles";

const ChevronIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
    <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// Purely decorative rotation — every value is an existing design-token pair
// (background + matching text colour), not a new hardcoded colour, so the
// per-card tint has no semantic meaning (it isn't tied to exam_type/state).
const TONES = [
  { bg: "var(--color-primary-subtle)", text: "var(--color-primary-strong)" },
  { bg: "var(--color-success-soft)", text: "var(--color-success-strong)" },
  { bg: "var(--color-warning-bg-soft)", text: "var(--color-warning-strong)" },
  { bg: "var(--color-danger-bg-soft)", text: "var(--color-danger-strong)" },
  { bg: "var(--color-gray-bg-soft)", text: "var(--color-gray-strong)" },
];

// Internal sentinel for "no state filter applied" — kept locale-independent
// so it can never collide with a real (translated-for-display) state name;
// see ALL_STATES's translated label (t.allStates) for what the user sees.
const ALL_STATES = "__all__";

export default function ExamPickerStep({
  onSelect,
  autoSelectSlug,
  onInvalidSlug,
  excludeExamIds,
  locale = "en",
}: {
  onSelect: (exam: SyllabusExam) => void;
  /** From the URL (e.g. "htet") — when present and it matches a loaded exam,
   * that exam is selected automatically instead of showing the grid. */
  autoSelectSlug?: string;
  /** Called once if autoSelectSlug didn't match any loaded exam, so the
   * caller can drop the bad slug from the URL and fall back to the picker. */
  onInvalidSlug?: () => void;
  /** Exam ids to hide from the grid — used by the "Add More Exam" flow so
   * exams the user already tracks don't show up as selectable again. */
  excludeExamIds?: number[];
  locale?: Locale;
}) {
  const t = getSyllabusStrings(locale);
  const whatsappUrl = "https://wa.me/917210708599?text=" + encodeURIComponent(t.whatsappRequestMessage);
  const [exams, setExams] = useState<SyllabusExam[] | null>(null);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [stateFilter, setStateFilter] = useState(ALL_STATES);

  useEffect(() => {
    let cancelled = false;
    setError(false);
    fetchSyllabusExams()
      .then((data) => {
        if (!cancelled) setExams(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [retryCount]);

  useEffect(() => {
    if (!exams || !autoSelectSlug) return;
    const match = exams.find((exam) => slugify(exam.short_name) === autoSelectSlug);
    if (match) onSelect(match);
    else onInvalidSlug?.();
    // Runs once per (exams, autoSelectSlug) pair — onSelect/onInvalidSlug are
    // stable-enough callbacks from the parent and intentionally excluded so
    // this doesn't refire on every parent re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exams, autoSelectSlug]);

  const isResolvingSlug = Boolean(autoSelectSlug) && exams !== null;

  const states = useMemo(() => {
    if (!exams) return [];
    // Only states that still have a card to show ("Add More Exam" hides tracked exams).
    const selectable = exams.filter((e) => !excludeExamIds?.includes(e.id));
    return Array.from(new Set(selectable.map((e) => e.state))).sort();
  }, [exams, excludeExamIds]);

  const filtered = useMemo(() => {
    if (!exams) return [];
    return exams.filter(
      (e) => !excludeExamIds?.includes(e.id) && (stateFilter === ALL_STATES || e.state === stateFilter),
    );
  }, [exams, stateFilter, excludeExamIds]);

  return (
    <div className="cc-step-in flex flex-col gap-3">
      <Text as="h2" variant="heading-small" weight="semibold" color="gray-normal">
        {t.chooseExamTitle}
      </Text>

      {exams && exams.length > 0 && !autoSelectSlug && (
        /* One swipeable row on phones, wrapping from sm up. */
        <div role="group" aria-label={t.stateFilterLabel} className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:gap-3 sm:px-0 sm:pb-0">
          {[ALL_STATES, ...states].map((s) => {
            const selected = stateFilter === s;
            return (
              <Button
                key={s}
                type="button"
                variant={selected ? "solid" : "outlined"}
                color={selected ? "primary" : "gray"}
                rounded="50px"
                borderWidth="1px"
                aria-pressed={selected}
                onClick={() => setStateFilter(s)}
                className={`shrink-0 border min-h-[38px] px-4 !font-medium md:min-h-[48px] md:px-6 ${
                  selected ? "border-transparent" : "bg-white border-[var(--color-border-gray-subtle)]/60 text-text-gray-normal shadow-none"
                }`}
              >
                {s === ALL_STATES ? t.allStates : s}
              </Button>
            );
          })}
        </div>
      )}

      {error ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[var(--color-border-gray-subtle)] py-14 text-center">
          <Text as="p" variant="body-medium" weight="medium" color="gray-normal">
            {t.examListError}
          </Text>
          <button
            type="button"
            onClick={() => setRetryCount((n) => n + 1)}
            className="text-sm font-medium text-brand hover:underline"
          >
            {t.tryAgain}
          </button>
        </div>
      ) : !exams || isResolvingSlug ? (
        // A deep link keeps the footer below the fold while it resolves.
        <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0.5 sm:gap-4 md:gap-5 ${autoSelectSlug ? "min-h-screen content-start" : ""}`}>
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-[46px] sm:h-[112px]">
              <Skeleton variant="rectangular" width="100%" height="100%" borderRadius={12} />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-[var(--color-border-gray-subtle)] py-10 text-center">
          <Text as="p" variant="body-medium" weight="medium" color="gray-normal">
            {t.noExamsMatch}
          </Text>
          <Text as="p" variant="body-small" color="gray-muted">
            {t.noExamsMatchHint}
          </Text>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0.5 sm:gap-4 md:gap-5">
          {filtered.map((exam, i) => {
            const tone = TONES[i % TONES.length];
            return (
              <button
                key={exam.id}
                type="button"
                onClick={() => onSelect(exam)}
                style={{ animationDelay: `${i * 30}ms` }}
                className={`cc-step-in group flex min-h-[46px] cursor-pointer items-center gap-4 rounded-lg ${SOFT_BORDER} bg-white px-3 py-1 text-left sm:min-h-[112px] sm:rounded-2xl sm:px-4 sm:py-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-200 hover:border-brand hover:shadow-[0_4px_18px_rgba(0,0,0,0.06)] active:translate-y-0`}
              >
                <ExamLogo logoUrl={exam.logo_url} examType={exam.exam_type} tone={tone} className="h-8 w-8 sm:h-12 sm:w-12" />
                <span className="min-w-0 flex-1">
                  <Text as="span" variant="body-medium" weight="semibold" color="gray-normal" className="block !leading-tight group-hover:text-brand transition-colors">
                    {exam.short_name}
                  </Text>
                  <Text as="span" variant="body-small" color="gray-muted" className="block !leading-tight">
                    {exam.state}
                  </Text>
                </span>
                <span className="shrink-0 text-text-gray-normal">
                  <ChevronIcon />
                </span>
              </button>
            );
          })}
        </div>
      )}

      {exams && !error && !autoSelectSlug && (
        <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="body-medium mx-auto py-1 text-center !font-medium text-brand hover:underline md:py-3">
          {t.cantFindExam} {t.requestExam}
        </a>
      )}
    </div>
  );
}
