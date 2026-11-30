"use client";

import { useEffect, useMemo } from "react";
import { SyllabusExam, SyllabusLevel } from "@/lib/api/syllabusApi";
import { levelSlug } from "@/lib/syllabusTrackerUrl";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";
import { OPTION_GRID, OptionRow, PickerLayout, PickerSkeleton } from "./PickerParts";

/** Explicit "which paper" step, shown only for exams whose level tree has a
 * root-level `group: "Paper"` tier (confirmed live against CTET's real data
 * — Paper 1/Paper 2, each with its own subjects). SyllabusTrackerApp already
 * fetched `levels` (to decide whether to show this step at all), so this
 * component takes them as a prop rather than fetching its own copy. */
export default function PaperPickerStep({
  exam,
  levels,
  onSelect,
  onBack,
  autoSelectSlug,
  onInvalidSlug,
  excludePaperIds,
  locale = "en",
}: {
  exam: Pick<SyllabusExam, "id" | "short_name">;
  levels: SyllabusLevel[];
  onSelect: (paper: SyllabusLevel | "full-exam") => void;
  onBack: () => void;
  /** From the URL (e.g. "paper-2") or an Add Paper deep link — when present
   * and it matches a loaded, non-excluded paper, that paper is selected
   * automatically instead of showing the grid. */
  autoSelectSlug?: string;
  /** Called once if autoSelectSlug didn't match any available paper. */
  onInvalidSlug?: () => void;
  /** Papers to hide — the ones this exam already tracks (Add Paper flow). */
  excludePaperIds?: number[];
  locale?: Locale;
}) {
  const t = getSyllabusStrings(locale);

  const papers = useMemo(
    () => levels.filter((l) => l.parent_id === null && l.group === "Paper" && !excludePaperIds?.includes(l.id)),
    [levels, excludePaperIds],
  );

  const showFullExamOption = papers.length > 1;

  useEffect(() => {
    if (!autoSelectSlug) return;
    if (autoSelectSlug === "full-exam") {
      if (showFullExamOption) onSelect("full-exam");
      else onInvalidSlug?.();
      return;
    }
    const match = papers.find((p) => levelSlug(p) === autoSelectSlug);
    if (match) onSelect(match);
    else onInvalidSlug?.();
    // Runs once per (papers, autoSelectSlug) pair — onSelect/onInvalidSlug are
    // stable-enough callbacks from the parent and intentionally excluded so
    // this doesn't refire on every parent re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [papers, autoSelectSlug]);

  const isAutoWalking = Boolean(autoSelectSlug);

  return (
    <PickerLayout
      backLabel={t.backToExams}
      onBack={onBack}
      title={t.pickTitle(t.paperNoun, exam.short_name)}
      hint={t.addLaterHint(t.paperNoun)}
      locale={locale}
    >
      {isAutoWalking ? (
        <PickerSkeleton tall />
      ) : (
        <div className={OPTION_GRID}>
          {papers.map((paper) => (
            <OptionRow
              key={paper.id}
              title={paper.name}
              subtitle={levels.some((l) => l.parent_id === paper.id) ? t.optionNext : t.optionTrack}
              onSelect={() => onSelect(paper)}
            />
          ))}
          {showFullExamOption && (
            <OptionRow
              key="full-exam"
              title={t.allOf(t.paperNoun)}
              subtitle={t.fullSyllabusLine(exam.short_name)}
              isAll
              onSelect={() => onSelect("full-exam")}
            />
          )}
        </div>
      )}
    </PickerLayout>
  );
}
