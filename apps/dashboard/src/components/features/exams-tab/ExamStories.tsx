"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import type { Exam } from "@/types/Exam";
import type { DatedExam } from "@/lib/dashboard/examsCalendar";
import ExamLogo from "./ExamLogo";
import type { TicketKind } from "./ExamTicket";

export type StoryItem = { item: DatedExam<Exam>; kind: TicketKind };

/** Ring around the logo: red = this month, white 55% = date TBA, white 25% = held (design: dark band). */
const RING: Record<TicketKind, string> = {
  soon: "bg-[conic-gradient(var(--color-danger),var(--color-warning-muted),var(--color-danger))]",
  later: "bg-white/70",
  tba: "bg-white/55",
  held: "bg-white/25",
};

/**
 * Story-circle row inside the blue header (Exams tab, phase 145): every exam the learner can still start, one swipe.
 * A tap opens the same trial sheet as the ticket's button (`onStart`).
 */
export default function ExamStories({ stories, onStart }: { stories: StoryItem[]; onStart: (exam: Exam) => void }) {
  const t = useTranslations("examType");
  return (
    <div
      className="flex gap-3 overflow-x-auto overflow-y-hidden px-4 pb-1 pt-1 [scrollbar-width:none] md:gap-4 md:px-9 [&::-webkit-scrollbar]:hidden"
      data-testid="exam-stories"
    >
      {stories.map(({ item, kind }) => {
        const { exam, date } = item;
        const sub = kind === "held" ? t("heldShort") : kind === "tba" || !date ? t("tbaShort") : date.days === 0 ? t("today") : t("inDays", { days: date.days });
        return (
          <button
            key={exam.id}
            type="button"
            onClick={() => onStart(exam)}
            className="flex w-[72px] shrink-0 cursor-pointer flex-col items-center gap-1.5 text-white"
            data-testid="exam-story"
            data-kind={kind}
          >
            <span className={clsx("flex h-16 w-16 items-center justify-center rounded-full p-[3px]", RING[kind])}>
              <span className="rounded-full border-2 border-white">
                <ExamLogo src={exam.logo_url} name={exam.short_name} size={54} />
              </span>
            </span>
            <b className="body-xsmall max-w-[72px] truncate !font-bold">{exam.short_name}</b>
            <span className="body-xsmall max-w-[72px] truncate !font-bold text-white/75">{sub}</span>
          </button>
        );
      })}
    </div>
  );
}
