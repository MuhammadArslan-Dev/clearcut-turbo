"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import { Check, Star } from "lucide-react";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { goalTexts } from "@/components/features/target/TodayGoalsCard";
import { levelName, paperName } from "@/lib/dashboard/courseCardMeta";
import { GOAL_ORDER, nextGoalIndex } from "@/lib/dashboard/learnPriority";
import { LEARN_CARD } from "./styles";
import TopicGoalsRow from "./TopicGoalsRow";
import { useLearnCourse, useLearnCutoff, useTodaysDailyTest } from "./useLearnCourse";
import { useOpenGoal, type Goal } from "./useOpenGoal";
import GoalRowShell from "./GoalRowShell";

const NUDGE: Record<Goal["key"], "o12NudgeTopic" | "o12NudgeSectional" | "o12NudgeFull"> = {
  next_topic: "o12NudgeTopic",
  sectional_test: "o12NudgeSectional",
  full_length_test: "o12NudgeFull",
};

/**
 * Learn page "Today's goals" in the client's Option 12 layout (phase 155): "2 · Then, after the test" until today's
 * Free Test is finished, then "2 · Now, keep going" with the next open goal highlighted (solid button + one nudge).
 *
 * Data = the Target tab's goals (same Cutoff Meter query, same words via `goalTexts`, same click via `useOpenGoal`:
 * destination `goalHref`, `Cutoff Meter Action Clicked` with surface `learn_page`). Rows always open their page;
 * the order is a recommendation, not a lock. Renders nothing until the course has goals (capability off, no level,
 * request failed), exactly like LearnGoalsCard.
 */
export default function PriorityPlanCard() {
  const t = useTranslations("DashboardHome");
  const tt = useTranslations("target");
  const { course } = useLearnCourse();
  const { detail } = useLearnCutoff(course);
  const { done: testDone } = useTodaysDailyTest(course);
  const courseId = course?.group_code ? String(course.group_code) : null;
  const { hrefFor, track, going } = useOpenGoal(detail, {
    courseId,
    examName: course?.exam?.short_name,
    level: levelName(course?.metadata),
    paper: paperName(course?.metadata),
  });

  const goals = detail?.goals;
  if (!goals || !courseId) return null;

  const list: Goal[] = GOAL_ORDER.map((k) => goals[k]);
  const doneToday = list.filter((g) => g.completed_today).length;
  const next = testDone ? nextGoalIndex(goals) : -1;
  const texts = (g: Goal) => goalTexts(tt as unknown as Parameters<typeof goalTexts>[0], g);

  return (
    <section
      className={clsx(LEARN_CARD, "relative", testDone && "mt-2 !border-[1.5px] !border-brand/40")}
      data-testid="priority-plan-card"
      data-state={testDone ? "now" : "then"}
    >
      {testDone ? (
        /* Phase 155b: today's test is done -> the priority moves here, with the same ribbon the test card wears before
           the test ("1 · Do this first"), so the step label inside the card is not repeated. */
        <span
          className="absolute -top-3 right-3.5 z-[1] inline-flex items-center gap-1.5 rounded-full border-2 border-white bg-brand py-0.5 pr-2.5 pl-0.5 body-xsmall !font-bold uppercase tracking-wide text-white"
          data-testid="priority-plan-ribbon"
        >
          <span className="grid size-[18px] place-items-center rounded-full bg-white text-brand" aria-hidden="true">2</span>
          {t("o12NextRibbon")}
        </span>
      ) : (
        <p className="flex items-center gap-1.5 body-xsmall !font-bold uppercase tracking-wide text-surface-gray-muted">
          <span aria-hidden="true" className="grid size-[18px] place-items-center rounded-full bg-[var(--color-background-gray-subtle)] text-surface-gray-muted">
            2
          </span>
          {t("o12Then")}
        </p>
      )}

      <div className={clsx("flex items-start justify-between gap-2", !testDone && "mt-2")}>
        <div className="min-w-0">
          <h2 className="heading-medium !font-bold text-surface-gray-normal">{tt("goals.title")}</h2>
          <p className="body-small !font-medium text-surface-gray-muted">{tt("goals.sub")}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[var(--color-primary-bg-soft)] px-2.5 py-0.5 body-small !font-bold tabular-nums text-[var(--color-brand-dark)]">
          {doneToday}/{list.length}
        </span>
      </div>

      <ul className="mt-1 divide-y divide-[var(--color-border-gray-subtle)]">
        {list.map((g, i) => {
          const none = g.status === "none";
          const isNext = i === next;
          const { title, detail: line, progress } = texts(g);
          return (
            <li key={g.key} className={clsx(isNext && "!border-t-0")}>
              <GoalRowShell
                href={hrefFor(g)}
                busy={!!going}
                onOpen={(samePage) => track(g, i, title, samePage)}
                label={`${title}: ${line}`}
                goalKey={g.key}
                className={clsx(
                  "flex w-full items-center gap-3 py-3 text-left",
                  none ? "cursor-default" : "cursor-pointer disabled:cursor-default",
                  isNext && "-mx-2 my-1 w-[calc(100%+1rem)] rounded-xl bg-[var(--color-primary-bg-soft)] px-2",
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "grid size-[26px] shrink-0 place-items-center rounded-full border-2 text-white",
                    g.completed_today
                      ? "border-[var(--color-success)] bg-[var(--color-success)]"
                      : isNext
                        ? "border-brand"
                        : "border-[var(--color-border-gray-subtle)]",
                  )}
                >
                  {g.completed_today && <Check size={13} strokeWidth={3.5} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate heading-small !font-bold leading-6 text-surface-gray-normal">{title}</span>
                  <span className="block truncate body-small !font-medium text-brand">{line}</span>
                  <span className="block body-small !font-medium tabular-nums text-surface-gray-muted">{progress}</span>
                  {isNext && (
                    <span className="mt-1.5 flex items-center gap-1.5 body-small !font-semibold text-amber-600">
                      <Star size={14} className="shrink-0" aria-hidden="true" />
                      {t(NUDGE[g.key])}
                    </span>
                  )}
                </span>
                {g.locked ? (
                  <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[var(--color-primary-bg-soft)] px-2 body-small !font-bold text-[var(--color-brand-dark)]">
                    {tt("goals.unlock")}
                  </span>
                ) : g.completed_today ? (
                  <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[var(--color-success-bg-soft)] px-2 body-small !font-bold text-[var(--color-success-strong)]">
                    {tt("goals.doneToday")}
                  </span>
                ) : none ? null : (
                  <span
                    aria-hidden="true"
                    className={clsx(
                      "grid size-8 shrink-0 place-items-center rounded-full",
                      isNext ? "bg-brand text-white" : "border-[1.5px] border-[var(--color-border-gray-subtle)] text-surface-gray-muted",
                    )}
                  >
                    <ChevronRightIcon width={15} strokeWidth={2.5} />
                  </span>
                )}
              </GoalRowShell>
            </li>
          );
        })}
      </ul>

      {/* Phase 158 Part 2b: the "Weak topics" section (client: improve this card, no new widget, keep it clean). */}
      <TopicGoalsRow courseId={courseId} />

      {(!testDone || doneToday === list.length) && (
        <p className="mt-1 flex items-center gap-2 border-t border-[var(--color-border-gray-subtle)] pt-2.5 body-small !font-semibold text-amber-600">
          <Star size={15} className="shrink-0" aria-hidden="true" />
          {doneToday === list.length ? t("o12AllDone") : t("o12Tip")}
        </p>
      )}
    </section>
  );
}
