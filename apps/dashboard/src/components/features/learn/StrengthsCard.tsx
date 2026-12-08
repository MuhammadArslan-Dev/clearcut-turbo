"use client";

import { useRef } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { useRouter } from "@/i18n/navigation";
import { LEARN_CARD } from "./styles";
import { useLearnCourse } from "./useLearnCourse";
import { useLearnMastery } from "./useLearnMastery";

/**
 * Learn page "Your preparation" card (phase 157): turns the per-chapter mastery the nightly ratings job
 * computes into something the student can act on — which topics are weak (focus here), which are strong.
 *
 * Data: GET /v2/learn/mastery (useLearnMastery), own data only. Renders nothing until there is data (ratings
 * off / no level / not the caller's course all 404 → hidden). When the course HAS a syllabus but the student
 * has too few answers to score any chapter, it shows an encouraging empty state instead of a blank card.
 *
 * Colours/tokens only, built from LEARN_CARD like every other Learn widget. No per-chapter deep link yet —
 * the one CTA opens the preparation (topic practice) page for the course; per-topic links are a later step.
 */

/** Per-label tone (weak → danger, theek → amber, strong → success), same palette the other Learn cards use. */
const TONE: Record<string, { solid: string; soft: string; text: string }> = {
  strong: { solid: "var(--color-success)", soft: "bg-[var(--color-success-bg-soft)]", text: "text-[var(--color-success-strong)]" },
  theek: { solid: "var(--color-warning)", soft: "bg-amber-100", text: "text-amber-600" },
  weak: { solid: "var(--color-danger)", soft: "bg-[var(--color-danger-bg-soft)]", text: "text-[var(--color-danger)]" },
};

export default function StrengthsCard() {
  const t = useTranslations("LearnMastery");
  const router = useRouter();
  const { course } = useLearnCourse();
  const { mastery } = useLearnMastery(course);
  const busy = useRef(false);

  // No data object at all (loading, ratings off, no level, not the caller's course): show nothing.
  if (!mastery) return null;
  const subjects = mastery.subjects ?? [];
  // No sections mapped for this level → nothing to say (the backend already returned an empty answer).
  if (subjects.length === 0) return null;

  const allChapters = subjects.flatMap((s) => s.chapters);
  const known = allChapters.filter((c) => c.mastery !== null);
  const strong = known.filter((c) => c.label === "strong");
  const priorities = mastery.priorities ?? [];

  const go = () => {
    if (busy.current || !course?.group_code) return; // double tap: one navigation
    busy.current = true;
    router.push(`/${course.group_code}/preparation`);
  };

  return (
    <section className={clsx(LEARN_CARD)} data-testid="strengths-card">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="heading-medium !font-bold text-surface-gray-normal">{t("title")}</h2>
          <p className="body-small !font-medium text-surface-gray-muted">{t("subtitle")}</p>
        </div>
        {known.length > 0 && (
          <span className="shrink-0 rounded-full bg-[var(--color-primary-bg-soft)] px-2.5 py-0.5 body-small !font-bold tabular-nums text-[var(--color-brand-dark)]">
            {t("tracked", { n: known.length })}
          </span>
        )}
      </div>

      {known.length === 0 ? (
        /* Course has a syllabus but not enough answers yet to score anything. Encourage, don't show a blank card. */
        <div className="mt-3 rounded-xl bg-[var(--color-background-gray-subtle)] p-4 text-center">
          <p className="body-small !font-medium text-surface-gray-muted">{t("empty")}</p>
        </div>
      ) : (
        <>
          {priorities.length > 0 ? (
            <>
              <p className="mt-3 body-xsmall !font-bold uppercase tracking-wide text-surface-gray-muted">
                {t("focusTitle")}
              </p>
              <ul className="mt-2 flex flex-col gap-2.5">
                {priorities.map((c) => {
                  const tone = TONE[c.label] ?? TONE.weak;
                  const pct = Math.max(0, Math.min(100, Math.round(c.mastery ?? 0)));
                  return (
                    <li key={c.chapter_id} className="rounded-xl border border-[var(--color-border-gray-subtle)] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="min-w-0 truncate heading-small !font-bold text-surface-gray-normal">{c.name}</p>
                        <span className={clsx("shrink-0 rounded-full px-2 py-0.5 body-xsmall !font-bold", tone.soft, tone.text)}>
                          {t(`label.${c.label}`)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate body-xsmall text-surface-gray-muted">{c.section_name}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-background-gray-subtle)]">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: tone.solid }} />
                        </div>
                        <span className="shrink-0 body-xsmall !font-bold tabular-nums text-surface-gray-muted">{pct}%</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            /* Known chapters, but none weak enough to be a priority — reassure instead of an empty list. */
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--color-success-bg-soft)] px-3 py-2.5">
              <p className="body-small !font-semibold text-[var(--color-success-strong)]">{t("allStrong")}</p>
            </div>
          )}

          {strong.length > 0 && (
            <div className="mt-3 border-t border-[var(--color-border-gray-subtle)] pt-3">
              <p className="body-xsmall !font-bold uppercase tracking-wide text-surface-gray-muted">
                {t("strongTitle", { n: strong.length })}
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {strong.slice(0, 4).map((c) => (
                  <span
                    key={c.chapter_id}
                    className="inline-flex max-w-[170px] items-center rounded-full bg-[var(--color-success-bg-soft)] px-2 py-0.5 body-xsmall !font-semibold text-[var(--color-success-strong)]"
                  >
                    <span className="truncate">{c.name}</span>
                  </span>
                ))}
                {strong.length > 4 && (
                  <span className="inline-flex items-center rounded-full bg-[var(--color-background-gray-subtle)] px-2 py-0.5 body-xsmall !font-semibold text-surface-gray-muted">
                    {t("more", { n: strong.length - 4 })}
                  </span>
                )}
              </div>
            </div>
          )}

          {priorities.length > 0 && (
            <div className="mt-3">
              <MainButton
                fullWidth
                size="md"
                text={t("cta")}
                bgColor="var(--color-brand)"
                rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
                onClick={go}
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}
