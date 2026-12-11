"use client";

import { memo, useMemo } from "react";
import AttemptSummaryStrip from "@/components/features/attempt-ui/AttemptSummaryStrip";
import LiveTimeLeft from "@/components/features/attempt-ui/LiveTimeLeft";
import AttemptProgress from "@/components/features/attempt-ui/AttemptProgress";
import SectionsTab from "@/components/features/exam/components/Tabs/SectionsTab";
import { useExamStore } from "@/components/features/exam/store/useExamStore";

/**
 * Compact attempt header (2026-12-11): the timer is a pill and the progress a thin bar, both shown in
 * `Topbar` through `AttemptTopbar`'s `timer` / `progress` slots (same as the Daily / Practice test pages).
 * The old big "Time Left" strip and the "Stay Focused" tip card are gone; only the subject tabs of a
 * multi-section exam still live in a strip under the header (`TimerStrip` below).
 */
export const ExamTimerPill = memo(function ExamTimerPill() {
  const duration = useExamStore((s) => s.timeLeft);
  return <LiveTimeLeft variant="pill" duration={duration} />;
});

// Recomputed only when the exam object or the current position changes.
export const ExamProgress = memo(function ExamProgress() {
  const exam = useExamStore((s) => s.exam);
  const currentSection = useExamStore((s) => s.currentSection);
  const currentQuestion = useExamStore((s) => s.currentQuestion);

  const { total, answered, position } = useMemo(() => {
    let total = 0;
    let answered = 0;
    let before = 0;
    exam?.sections.forEach((section, si) => {
      if (si < currentSection) before += section.questions.length;
      section.questions.forEach((q) => {
        total++;
        if (q.user_option) answered++;
      });
    });
    return { total, answered, position: before + currentQuestion + 1 };
  }, [exam, currentSection, currentQuestion]);

  const percent = total > 0 ? Math.round((answered / total) * 100) : 0;
  return <AttemptProgress variant="thin" position={position} total={total} percent={percent} />;
});

function TimerStrip() {
  // Multi-section exams keep their subject tabs in a strip under the header; single-section exams
  // have nothing left to show here.
  const hasSections = useExamStore((s) => (s.exam?.sections.length ?? 0) > 1);
  if (!hasSections) return null;

  return (
    <AttemptSummaryStrip
      compact
      // Mobile: full width, flush against the screen edges, square corners. Desktop: the inset rounded card.
      className="mt-3 !w-auto !rounded-none max-lg:!py-1.5 lg:mx-4 lg:!rounded-xl"
      progress={
        // Mobile: edge to edge (cancels the card padding), no radius. Desktop: fluid, capped at 700px,
        // right edge flush with the card's own right edge (cancels its 16px right padding).
        <div className="-mx-4 min-w-0 flex-1 lg:mx-0 lg:mr-[-16px]">
          <SectionsTab wrapperClassName="overflow-hidden lg:rounded-l-full" />
        </div>
      }
    />
  );
}

export default memo(TimerStrip);
