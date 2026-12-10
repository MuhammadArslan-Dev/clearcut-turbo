"use client";

import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import type { Exam } from "@/types/Exam";
import type { DatedExam } from "@/lib/dashboard/examsCalendar";
import ExamLogo from "@/components/features/exams-tab/ExamLogo";
import { dateFormatter, type TicketKind } from "@/components/features/exams-tab/ExamTicket";

/** Same colour meaning as the Exams tab ticket band: red = this month, brand blue = later, grey = date TBA / held. */
const PILL: Record<TicketKind, string> = {
  soon: "bg-[var(--color-danger-bg-soft)] text-[var(--color-danger)]",
  later: "bg-[var(--color-primary-bg-soft)] text-brand-dark",
  tba: "bg-[var(--color-background-gray-subtle)] text-surface-gray-muted",
  held: "bg-[var(--color-background-gray-subtle)] text-surface-gray-muted",
};

/**
 * One exam in the onboarding exam step, built from the Exams tab: the same logo disc (`ExamLogo`), the same calendar
 * data (`groupExams` -> date + days left) and the same pill colours, as a selectable card (radio) instead of a ticket
 * with a trial button. Every value is the exam's own data; a missing date shows "Date to be announced".
 */
export default function ExamPickCard({
  item,
  kind,
  selected,
  onSelect,
}: {
  item: DatedExam<Exam>;
  kind: TicketKind;
  selected: boolean;
  onSelect: (exam: Exam) => void;
}) {
  const t = useTranslations("examType");
  const locale = useLocale();
  const { exam, date } = item;
  const utc = date ? new Date(Date.UTC(date.year, date.month, date.day)) : null;
  // Day + month; the year only when it is not this year (keeps the line short enough on a phone).
  const sameYear = date ? date.year === new Date().getUTCFullYear() : true;
  const dateText = utc ? dateFormatter(locale, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" }).format(utc) : "";
  const pill = kind === "held" ? t("heldShort") : !date ? t("toBeAnnounced") : date.days === 0 ? t("today") : t("daysLeft", { days: date.days });

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={() => onSelect(exam)}
      data-exam={exam.short_name}
      data-kind={kind}
      className={clsx(
        "exam-card flex w-full cursor-pointer items-center gap-3 rounded-[8px] px-3 py-2.5 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)]",
        selected
          ? "border-2 border-[var(--color-brand)] bg-[var(--color-primary-bg-soft)] shadow-md"
          : "border border-[var(--surface-border-gray-subtle)] bg-white hover:border-[var(--color-primary-subtle)]",
      )}
    >
      <ExamLogo src={exam.logo_url} name={exam.short_name} size={40} badge={false} />
      <span className="min-w-0 flex-1">
        <span className="block truncate heading-small !font-bold text-surface-gray-normal">{exam.short_name}</span>
        <span className="block truncate body-small text-surface-gray-muted">
          {[exam.state, dateText].filter(Boolean).join(" · ")}
        </span>
        <span className={clsx("mt-1 inline-block rounded-full px-2 py-0.5 body-xsmall !font-bold", PILL[kind])}>{pill}</span>
      </span>
      <span
        aria-hidden="true"
        className={clsx(
          "grid size-5 shrink-0 place-items-center rounded-full border-2",
          selected ? "border-[var(--color-brand)] bg-[var(--color-brand)] text-white" : "border-[var(--surface-border-gray-subtle)]",
        )}
      >
        {selected && <Check size={13} strokeWidth={3.5} />}
      </span>
    </button>
  );
}
