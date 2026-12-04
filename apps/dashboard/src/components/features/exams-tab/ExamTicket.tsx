"use client";

import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import type { Exam } from "@/types/Exam";
import { decodeJson } from "@/lib/dashboard/courseCardMeta";
import type { DatedExam } from "@/lib/dashboard/examsCalendar";
import { TRIAL_DAYS } from "@/lib/status/trialDaysLeft";
import ExamLogo from "./ExamLogo";
import OfficialSiteLink from "./OfficialSiteLink";

export type TicketKind = "soon" | "later" | "tba" | "held";

/** Latin digits in every language (like the rest of the app). */
export const DATE_LOCALE: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };
export function dateFormatter(locale: string, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(`${DATE_LOCALE[locale] ?? "en-GB"}-u-nu-latn`, { ...opts, timeZone: "UTC" });
}

/** Band behind the date: red = this month, brand blue = later, greys = date TBA / held (design: red / slate / grey). */
const BAND: Record<TicketKind, string> = {
  soon: "bg-[linear-gradient(120deg,var(--color-danger-subtle),var(--color-danger))]",
  later: "bg-[linear-gradient(120deg,var(--color-brand),var(--color-brand-dark))]",
  tba: "bg-[linear-gradient(120deg,var(--color-text-gray-muted),var(--color-text-gray-subtle))]",
  held: "bg-[linear-gradient(120deg,var(--color-surface-gray-muted),var(--color-text-gray-muted))]",
};

function typeKey(examType?: string | null): "typeEligibility" | "typeJob" | null {
  const v = (examType ?? "").trim().toLowerCase();
  if (v.startsWith("elig")) return "typeEligibility"; // the backend spells it "Eligiblity"
  if (v.startsWith("job")) return "typeJob";
  return null;
}

/**
 * Boarding-pass ticket (Exams tab, phase 145, Option 11): coloured date band, dashed tear line with two notches,
 * body with logo / name / type, Mode - Duration - Cutoff strip and the trial CTA. Every value is the exam's own
 * data; a missing field hides its cell. `onStart` = the unchanged `useCourseStore.open("single", exam)`.
 */
export default function ExamTicket({
  item,
  kind,
  onStart,
}: {
  item: DatedExam<Exam>;
  kind: TicketKind;
  onStart: (exam: Exam) => void;
}) {
  const t = useTranslations("examType");
  const tAll = useTranslations();
  const locale = useLocale();
  const { exam, date } = item;
  const meta = decodeJson(exam.metadata) ?? {};
  const type = typeKey(exam.exam_type);

  const mode = String(meta.exam_mode ?? "").trim().toLowerCase();
  const modeLabel = mode === "online" ? tAll("examMode.online") : mode === "offline" ? tAll("examMode.offline") : String(meta.exam_mode ?? "").trim();
  const duration = String(meta.duration ?? "").trim();
  // "90+ / 150" -> "90+" (design shows the pass mark only)
  const cutoff = String(meta.cutoff ?? "").split("/")[0].trim();
  const stats = [
    { label: t("mode"), value: modeLabel },
    { label: t("duration"), value: duration },
    { label: t("cutoff"), value: cutoff },
  ].filter((s) => s.value);

  const utc = date ? new Date(Date.UTC(date.year, date.month, date.day)) : null;
  const monthYear = utc ? dateFormatter(locale, { month: "short", year: "numeric" }).format(utc) : "";
  const weekday = utc ? dateFormatter(locale, { weekday: "long" }).format(utc) : "";
  const pill =
    kind === "held" ? t("heldShort") : date && date.days === 0 ? t("today") : date ? t("daysLeft", { days: date.days }) : "";

  return (
    <article
      className="relative h-full rounded-2xl border border-[var(--color-border-gray-subtle)] bg-white"
      data-testid="exam-ticket"
      data-kind={kind}
      data-exam={exam.short_name}
    >
      {/* No overflow-hidden on the card (the notches below must overlap its border), so the band rounds its own top corners. */}
      <div className={clsx("flex items-center gap-3 rounded-t-[15px] px-3.5 py-3 text-white", BAND[kind])}>
        {kind === "tba" || !date ? (
          <div className="min-w-0 flex-1">
            <p className="body-xsmall !font-bold uppercase tracking-wide opacity-85">{t("examDate")}</p>
            <p className="heading-large !font-bold">{t("toBeAnnounced")}</p>
          </div>
        ) : (
          <>
            <span className="heading-2xlarge !font-bold leading-none tabular-nums">{date.day}</span>
            <div className="min-w-0 flex-1">
              <p className="body-small !font-bold uppercase">{monthYear}</p>
              <p className="body-xsmall opacity-85">{weekday}</p>
            </div>
            <span className="body-xsmall shrink-0 rounded-full bg-white/20 px-2.5 py-1 !font-bold uppercase">{pill}</span>
          </>
        )}
      </div>

      {/* Tear line + notches. Each notch is a circle centred on the card's outer edge (page-coloured fill, same border as
          the card) clipped to its INNER half, so the card edge scoops inward and its border follows the curve.
          Inside a coloured SectionBand (phase 154) the fill is the band's tint (`--band-bg`), else the page colour. */}
      <div className="relative border-t-2 border-dashed border-gray-200">
        <i
          aria-hidden="true"
          className="absolute -left-2.5 -top-2.5 block size-[18px] rounded-full border border-[var(--color-border-gray-subtle)] bg-[var(--band-bg,var(--background-gray-subtle))] [clip-path:inset(0_0_0_50%)]"
        />
        <i
          aria-hidden="true"
          className="absolute -right-2.5 -top-2.5 block size-[18px] rounded-full border border-[var(--color-border-gray-subtle)] bg-[var(--band-bg,var(--background-gray-subtle))] [clip-path:inset(0_50%_0_0)]"
        />
      </div>

      <div className="px-3.5 pb-3.5 pt-3">
        <div className="flex items-center gap-2.5">
          <ExamLogo src={exam.logo_url} name={exam.short_name} size={40} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <h3 className="heading-medium !font-bold text-surface-gray-normal">{exam.short_name}</h3>
              {type && (
                <span
                  className={clsx(
                    "body-xsmall rounded-full px-2 py-0.5 !font-bold",
                    type === "typeJob"
                      ? "bg-[var(--color-warning-bg-soft)] text-[var(--color-warning-strong)]"
                      : "bg-[var(--color-primary-bg-soft)] text-brand-dark",
                  )}
                >
                  {t(type)}
                </span>
              )}
            </div>
            {exam.name && <p className="body-xsmall truncate text-surface-gray-subtle">{exam.name}</p>}
            <OfficialSiteLink href={exam.official_domain_link} examName={exam.short_name} />
          </div>
        </div>

        {stats.length > 0 && (
          <div className="mt-3 flex rounded-[10px] bg-[var(--color-background-gray-subtle)] py-1.5">
            {stats.map((s, i) => (
              <div key={s.label} className={clsx("min-w-0 flex-1 px-1 text-center", i > 0 && "border-l border-gray-200")}>
                <p className="body-xsmall truncate !font-bold text-surface-gray-normal">{s.value}</p>
                <p className="body-xsmall !font-normal text-surface-gray-muted">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => onStart(exam)}
          className={clsx(
            "body-medium mt-3 flex w-full cursor-pointer items-center justify-center rounded-full px-4 py-2 !font-bold transition-colors",
            kind === "soon"
              ? "bg-brand text-white hover:bg-[var(--color-brand-hover)]"
              : "bg-[var(--color-primary-bg-soft)] text-brand hover:bg-[var(--color-primary-soft)]",
          )}
        >
          {tAll("examCard.ctaTrial", { days: TRIAL_DAYS })}
        </button>
      </div>
    </article>
  );
}
