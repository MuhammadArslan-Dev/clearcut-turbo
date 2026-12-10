"use client";

import { useState } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { Check, Lock } from "lucide-react";
import { ChevronDownIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { useRouter } from "@/i18n/navigation";
import { preparationHref } from "@/lib/courseLinks";
import type { TopicGoalItem } from "@/lib/api/learn";
import { useMoreTopicGoals, useTopicGoals } from "./useTopicGoals";

/**
 * Phase 158 Part 2b: the "Weak and new topics" row of the Learn page's "Today's goals" card (client: no new widget,
 * improve that one, keep it simple). One row that opens like an accordion into up to 10 chapters — weak ones first, then
 * the ones not tried yet. A chapter turns done by itself once the learner has answered enough of it today (the backend
 * counts the real answers); when every row is done a "Get more goals" button asks for the next batch. Tapping a row
 * opens that exact chapter on the Preparation page (a locked one shows the usual Unlock sheet there, with a lock icon
 * here). Renders nothing while the backend has no list (ratings off, no level, not the caller's course, request failed).
 */
export default function TopicGoalsRow({ courseId }: { courseId: string }) {
  const t = useTranslations("LearnPlan");
  const router = useRouter();
  const { goals } = useTopicGoals(courseId);
  const { more, isPending, isError } = useMoreTopicGoals(courseId);
  const [open, setOpen] = useState(false);

  if (!goals || goals.items.length === 0) return null;

  const go = (item: TopicGoalItem) => {
    router.push(preparationHref(courseId, { section: item.section_id, chapter: item.chapter_id }));
  };

  return (
    <li data-testid="topic-goals-row" data-open={open ? "true" : "false"}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`${t("topics.title")}: ${t("topics.progress", { done: goals.done, total: goals.total })} — ${open ? t("topics.hide") : t("topics.show")}`}
        data-testid="topic-goals-toggle"
        className="flex w-full cursor-pointer items-center gap-3 py-3 text-left"
      >
        <span
          aria-hidden="true"
          className={clsx(
            "grid size-[26px] shrink-0 place-items-center rounded-full border-2 text-white",
            goals.done === goals.total
              ? "border-[var(--color-success)] bg-[var(--color-success)]"
              : "border-[var(--color-border-gray-subtle)]",
          )}
        >
          {goals.done === goals.total && <Check size={13} strokeWidth={3.5} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate heading-small !font-bold leading-6 text-surface-gray-normal">{t("topics.title")}</span>
          <span className="block body-small !font-medium tabular-nums text-surface-gray-muted">
            {t("topics.progress", { done: goals.done, total: goals.total })}
            {goals.done_before > 0 ? ` · ${t("topics.doneBefore", { n: goals.done_before })}` : ""}
          </span>
        </span>
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full border-[1.5px] border-[var(--color-border-gray-subtle)] text-surface-gray-muted"
        >
          <ChevronDownIcon width={15} strokeWidth={2.5} className={clsx("transition-transform", open && "rotate-180")} />
        </span>
      </button>

      {open && (
        <div className="pb-2">
          <ul className="divide-y divide-[var(--color-border-gray-subtle)]" data-testid="topic-goals-list">
            {goals.items.map((item) => (
              <li key={item.chapter_id}>
                <button
                  type="button"
                  onClick={() => go(item)}
                  aria-label={t("topics.open", { name: item.name })}
                  data-chapter={item.chapter_id}
                  data-state={item.done ? "done" : item.locked ? "locked" : "open"}
                  className="flex w-full cursor-pointer items-center gap-2.5 py-2.5 pl-1 text-left"
                >
                  <span
                    aria-hidden="true"
                    className={clsx(
                      "grid size-5 shrink-0 place-items-center rounded-full border-2 text-white",
                      item.done
                        ? "border-[var(--color-success)] bg-[var(--color-success)]"
                        : "border-[var(--color-border-gray-subtle)]",
                    )}
                  >
                    {item.done && <Check size={11} strokeWidth={3.5} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate body-medium !font-semibold text-surface-gray-normal">{item.name}</span>
                  <span
                    className={clsx(
                      "shrink-0 rounded-full px-2 py-0.5 body-xsmall !font-bold",
                      item.kind === "weak"
                        ? "bg-[var(--color-danger-bg-soft)] text-[var(--color-danger)]"
                        : "bg-[var(--color-primary-bg-soft)] text-[var(--color-brand-dark)]",
                    )}
                  >
                    {item.kind === "weak" ? t("topics.weak") : t("topics.new")}
                  </span>
                  {item.locked ? (
                    <Lock size={15} className="shrink-0 text-surface-gray-muted" aria-label={t("topics.locked")} />
                  ) : (
                    <ChevronRightIcon width={14} strokeWidth={2.5} className="shrink-0 text-surface-gray-muted" aria-hidden="true" />
                  )}
                </button>
              </li>
            ))}
          </ul>

          {goals.can_get_more && (
            <div className="mt-2" data-testid="topic-goals-more">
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
      )}
    </li>
  );
}
