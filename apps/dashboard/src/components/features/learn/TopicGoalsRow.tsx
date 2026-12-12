"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Lock } from "lucide-react";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { Link } from "@/i18n/navigation";
import { useLinkPrefetch } from "@/hooks/useAllowPrefetch";
import { preparationHref } from "@/lib/courseLinks";
import type { TopicGoalItem } from "@/lib/api/learn";
import { useMoreTopicGoals, useTopicGoals } from "./useTopicGoals";

/** Rows shown before "See all": the client wants it clean and readable at a glance. */
const VISIBLE = 5;

/**
 * Phase 158 Part 2b: the "Weak topics" section of the Learn page's "Today's goals" card (client: no new widget, keep it
 * clean, easy to understand at a glance; design = ChatGPT variation A "thin dividers", picked 2026-12-10).
 *
 * A separate section under the three goals: a title with a "3/10" chip, then up to 10 chapters (weak first, then the
 * ones not tried yet), five shown and the rest behind "See all". A row is only the chapter name and ONE value on the
 * right: its mastery in a red pill (weak), a grey "New" pill (not tried), a green check (done today: the backend counts
 * the learner's real answers) or a lock (a free learner's locked chapter). Tapping a row opens that exact chapter on the
 * Preparation page (a locked one shows the usual Unlock sheet there). When every row is done the section reads
 * "All done" with a "Get more goals" button that asks for the next batch. Renders nothing while the backend has no list
 * (ratings off, no level, not the caller's course, request failed).
 */
export default function TopicGoalsRow({ courseId }: { courseId: string }) {
  const t = useTranslations("LearnPlan");
  const linkPrefetch = useLinkPrefetch();
  const { goals } = useTopicGoals(courseId);
  const { more, isPending, isError } = useMoreTopicGoals(courseId);
  const [all, setAll] = useState(false);

  if (!goals || goals.items.length === 0) return null;

  const allDone = goals.done === goals.total;
  const items = all ? goals.items : goals.items.slice(0, VISIBLE);
  // Phase 169: a row is a real link (prefetched, new tab works) that opens the TOPIC directly, like "Next topic" (the
  // backend sends the chapter's first unfinished topic; without one the chapter opens). A locked chapter still opens
  // (its Unlock sheet is on the target page).
  const hrefOf = (item: TopicGoalItem) =>
    preparationHref(courseId, { section: item.section_id, chapter: item.chapter_id, topic: item.topic_id ?? undefined });

  return (
    <section
      className="mt-1 border-t border-[var(--color-border-gray-subtle)] pt-3"
      data-testid="topic-goals-row"
      data-state={allDone ? "done" : "open"}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="heading-small !font-bold text-surface-gray-normal">{t("topics.title")}</h3>
        <span
          className="shrink-0 rounded-full bg-[var(--color-primary-bg-soft)] px-2.5 py-0.5 body-small !font-bold tabular-nums text-[var(--color-brand-dark)]"
          data-testid="topic-goals-count"
        >
          {goals.done}/{goals.total}
        </span>
      </div>

      {allDone ? (
        <div className="flex flex-col items-center gap-2 py-4 text-center" data-testid="topic-goals-all-done">
          <span className="grid size-10 place-items-center rounded-full bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]">
            <Check size={22} strokeWidth={3} aria-hidden="true" />
          </span>
          <p className="heading-small !font-bold text-surface-gray-normal">{t("topics.allDone")}</p>
          {goals.can_get_more && (
            <div className="w-full" data-testid="topic-goals-more">
              <MainButton
                fullWidth
                size="md"
                text={t("topics.getMore")}
                bgColor="var(--color-brand)"
                rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
                loading={isPending}
                onClick={more}
              />
              {isError && <p className="mt-1 body-small !font-medium text-[var(--color-danger)]">{t("topics.moreFailed")}</p>}
            </div>
          )}
        </div>
      ) : (
        <>
          <ul className="mt-1 divide-y divide-[var(--color-border-gray-subtle)]" data-testid="topic-goals-list">
            {items.map((item) => (
              <li key={item.chapter_id}>
                <Link
                  href={hrefOf(item)}
                  prefetch={linkPrefetch}
                  aria-label={t("topics.open", { name: item.name })}
                  data-chapter={item.chapter_id}
                  data-state={item.done ? "done" : item.locked ? "locked" : "open"}
                  className="flex min-h-14 w-full cursor-pointer items-center gap-3 text-left"
                >
                  <span
                    aria-hidden="true"
                    className="size-[22px] shrink-0 rounded-full border-2 border-[var(--color-border-gray-subtle)]"
                  />
                  <span className="min-w-0 flex-1 truncate body-medium !font-semibold text-surface-gray-normal">{item.name}</span>
                  {item.done ? (
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]">
                      <Check size={14} strokeWidth={3.5} aria-label={t("topics.done")} />
                    </span>
                  ) : item.locked ? (
                    <Lock size={16} className="shrink-0 text-surface-gray-muted" aria-label={t("topics.locked")} />
                  ) : item.kind === "weak" && item.mastery !== null ? (
                    <span className="shrink-0 rounded-full bg-[var(--color-danger-bg-soft)] px-2.5 py-0.5 body-small !font-bold tabular-nums text-[var(--color-danger)]">
                      {Math.round(item.mastery)}%
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-[var(--color-background-gray-subtle)] px-2.5 py-0.5 body-small !font-bold text-surface-gray-muted">
                      {t("topics.new")}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          {goals.items.length > VISIBLE && (
            <button
              type="button"
              onClick={() => setAll((v) => !v)}
              aria-expanded={all}
              data-testid="topic-goals-toggle"
              className="mt-1 cursor-pointer py-2 body-small !font-semibold text-brand"
            >
              {all ? t("topics.seeLess") : t("topics.seeAll", { n: goals.items.length })}
            </button>
          )}
        </>
      )}
    </section>
  );
}
