"use client";

import { useRef, type ComponentType } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import {
  BookOpen,
  CalendarDays,
  Check,
  ClipboardList,
  Clock,
  FileText,
  Flame,
  GraduationCap,
  RotateCcw,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { useRouter } from "@/i18n/navigation";
import { preparationHref, testListHref } from "@/lib/courseLinks";
import type { TodaysPlanTask } from "@/lib/api/learn";
import { LEARN_CARD } from "./styles";
import { meterReading } from "@/lib/dashboard/meterReading";
import { useLearnCourse, useLearnCutoff } from "./useLearnCourse";
import { useCompleteTodaysPlanTask, useTodaysPlan } from "./useTodaysPlan";

/**
 * Learn page "Today's plan" (phase 158 Part 2, "Aaj ka plan"): 3-5 tasks the backend DecisionService picked for today —
 * what, how many minutes and why — with a tick per task. NEW card beside "Today's goals" (PriorityPlanCard), which is
 * untouched; the older tabbed `TodaysPlanCard` is unrelated.
 *
 * Data: GET /v2/learn/todays-plan (useTodaysPlan), own data only. Renders NOTHING while loading, on 404 (backend flag
 * TODAYS_PLAN_ENABLED off / not the caller's course), on error and for an empty plan — like StrengthsCard, so no
 * skeleton flash and no empty gap (the LearnPage wrapper is `empty:hidden`).
 *
 * A row tap opens the task's existing screen (one navigation per tap). The round tick beside it marks the task done
 * (POST /complete, optimistic, rolled back on error, one request per tap). No analytics: there is no established
 * Learn-card event for a plan task yet (see the phase 158 report).
 */

type Icon = ComponentType<{ size?: number; strokeWidth?: number; className?: string; "aria-hidden"?: boolean }>;

/** Icon + soft tile tone per task type (existing tokens / the palette the other Learn cards use). */
const TASK_LOOK: Record<string, { icon: Icon; tile: string }> = {
  daily_test: { icon: FileText, tile: "bg-[var(--color-primary-bg-soft)] text-brand" },
  revision: { icon: RotateCcw, tile: "bg-amber-100 text-amber-600" },
  weak_chapter: { icon: Target, tile: "bg-[var(--color-danger-bg-soft)] text-[var(--color-danger)]" },
  new_chapter: { icon: BookOpen, tile: "bg-[var(--color-primary-bg-soft)] text-brand" },
  mock: { icon: ClipboardList, tile: "bg-[var(--color-primary-bg-soft)] text-brand" },
  review_mistakes: { icon: XCircle, tile: "bg-[var(--color-danger-bg-soft)] text-[var(--color-danger)]" },
  pick_next_exam: { icon: GraduationCap, tile: "bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]" },
  bonus: { icon: Sparkles, tile: "bg-amber-100 text-amber-600" },
};
const FALLBACK_LOOK = { icon: Sparkles, tile: "bg-[var(--color-background-gray-subtle)] text-surface-gray-muted" };

const KNOWN_TASKS = new Set(Object.keys(TASK_LOOK));
const KNOWN_REASONS = new Set([
  "streak_at_risk",
  "daily_test_pending",
  "revision_due",
  "weak_chapter",
  "new_chapter",
  "review_mistakes",
  "mock",
  "pick_next_exam",
  "bonus",
]);

export default function AajKaPlanCard() {
  const t = useTranslations("LearnPlan");
  const router = useRouter();
  const { course } = useLearnCourse();
  const { plan, courseId } = useTodaysPlan(course);
  const { complete, failedKey } = useCompleteTodaysPlanTask(courseId);
  // The same Cutoff Meter query "Today's goals" and the Target tab use (no extra request); nothing while the meter is
  // off, locked (never tested) or still loading, so the cutoff chip simply isn't there then.
  const { detail } = useLearnCutoff(course);
  const reading = detail ? meterReading(detail) : null;
  const busy = useRef(false);

  // Loading, 404 (flag off / not the caller's course), error: nothing at all.
  if (!plan || !courseId) return null;
  // Unknown task types from a newer backend are left out rather than shown as blank rows.
  const tasks = (plan.tasks ?? []).filter((task) => KNOWN_TASKS.has(task.key));
  if (tasks.length === 0) return null;

  const doneCount = tasks.filter((task) => task.done).length;
  const allDone = doneCount === tasks.length;
  const nextIndex = tasks.findIndex((task) => !task.done);
  const pct = Math.round((doneCount / tasks.length) * 100);
  const days = typeof plan.days_to_exam === "number" && plan.days_to_exam >= 0 ? plan.days_to_exam : null;

  // Header facts, all live from the backend (progress) or the meter: time studied today vs the daily budget, the running
  // streak, and how far the score is from the cutoff.
  const minutesToday = plan.progress?.minutes_today ?? null;
  const streakDays = plan.progress?.streak_days ?? 0;
  const cutoffChip =
    reading && !reading.locked
      ? reading.marksToGo > 0
        ? t("toCutoff", { n: reading.marksToGo })
        : reading.marksAbove > 0
          ? t("aboveCutoff", { n: reading.marksAbove })
          : t("atCutoff")
      : null;
  const subtitle =
    minutesToday === null
      ? t("subtitle", { n: plan.budget_minutes })
      : minutesToday >= plan.budget_minutes
        ? t("timeGoalReached", { done: minutesToday })
        : t("timeToday", { done: minutesToday, goal: plan.budget_minutes });

  const titleOf = (task: TodaysPlanTask): string => {
    const meta = task.meta ?? {};
    switch (task.key) {
      case "revision":
        return typeof meta.due_count === "number" ? t("task.revisionCount", { n: meta.due_count }) : t("task.revision");
      case "review_mistakes":
        return typeof meta.wrong_count === "number" ? t("task.mistakesCount", { n: meta.wrong_count }) : t("task.review_mistakes");
      case "weak_chapter":
        return meta.name ? t("task.weakChapterNamed", { name: meta.name }) : t("task.weak_chapter");
      default:
        return t(`task.${task.key}`);
    }
  };
  const reasonOf = (task: TodaysPlanTask): string | null => {
    // A finished row no longer says why it was suggested (it read "test is still waiting" after the test was done).
    if (task.done) return null;
    // A weak chapter shows its real mastery instead of the generic line.
    if (task.key === "weak_chapter" && task.reason_key === "weak_chapter" && typeof task.meta?.mastery === "number") {
      return t("reason.weakChapterMastery", { pct: Math.round(task.meta.mastery) });
    }
    return KNOWN_REASONS.has(task.reason_key) ? t(`reason.${task.reason_key}`) : null;
  };

  const hrefOf = (task: TodaysPlanTask): string => {
    switch (task.key) {
      case "daily_test":
        // Daily tests are addressed by the enrollment uuid (DailyTestWidget); fall back to preparation without it.
        return course?.uuid ? `/daily-tests/${course.uuid}` : preparationHref(courseId);
      case "weak_chapter":
        // The exact chapter: the Preparation page needs the subject (section) too, else it opens the first subject and
        // swaps the chapter for one of that subject. A plan cached before section_id existed has none: chapter only.
        return preparationHref(courseId, { section: task.meta?.section_id ?? null, chapter: task.meta?.chapter_id ?? null });
      case "mock":
        return testListHref(courseId, { testType: "full-length-papers" });
      case "pick_next_exam":
        return "/dashboard/my-courses";
      // revision / review_mistakes / new_chapter / bonus: no dedicated screen yet → the course's preparation page.
      default:
        return preparationHref(courseId);
    }
  };

  const go = (task: TodaysPlanTask) => {
    if (busy.current) return; // double tap: one navigation
    busy.current = true;
    router.push(hrefOf(task));
  };

  return (
    <section className={LEARN_CARD} data-testid="aaj-ka-plan-card" data-all-done={allDone ? "true" : "false"}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="heading-medium !font-bold text-surface-gray-normal">{t("title")}</h2>
          <p className="body-small !font-medium text-surface-gray-muted tabular-nums" data-testid="aaj-ka-plan-time">{subtitle}</p>
        </div>
        <span
          className={clsx(
            "shrink-0 rounded-full px-2.5 py-0.5 body-small !font-bold tabular-nums",
            allDone
              ? "bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]"
              : "bg-[var(--color-primary-bg-soft)] text-[var(--color-brand-dark)]",
          )}
          data-testid="aaj-ka-plan-progress"
        >
          {t("progress", { done: doneCount, total: tasks.length })}
        </span>
      </div>

      {(days !== null || plan.streak_at_risk || streakDays > 0 || cutoffChip) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {days !== null && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-background-gray-subtle)] px-2 py-0.5 body-xsmall !font-semibold text-surface-gray-muted">
              <CalendarDays size={12} aria-hidden={true} />
              {days === 0 ? t("examToday") : t("daysToExam", { n: days })}
            </span>
          )}
          {cutoffChip && (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-bg-soft)] px-2 py-0.5 body-xsmall !font-semibold text-[var(--color-brand-dark)]"
              data-testid="aaj-ka-plan-cutoff"
            >
              <Target size={12} aria-hidden={true} />
              {cutoffChip}
            </span>
          )}
          {plan.streak_at_risk && !allDone ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 body-xsmall !font-bold text-amber-600">
              <Flame size={12} aria-hidden={true} />
              {t("streakAtRisk")}
            </span>
          ) : (
            streakDays > 0 && (
              <span
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 body-xsmall !font-semibold text-amber-600"
                data-testid="aaj-ka-plan-streak"
              >
                <Flame size={12} aria-hidden={true} />
                {t("streakDays", { n: streakDays })}
              </span>
            )
          )}
        </div>
      )}

      <div
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--color-background-gray-subtle)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={tasks.length}
        aria-valuenow={doneCount}
        aria-label={t("progress", { done: doneCount, total: tasks.length })}
      >
        <div
          className={clsx("h-full rounded-full transition-[width] duration-300", allDone ? "bg-[var(--color-success)]" : "bg-brand")}
          style={{ width: `${pct}%` }}
        />
      </div>

      {allDone && (
        <div
          className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--color-success-bg-soft)] px-3 py-2.5"
          data-testid="aaj-ka-plan-all-done"
        >
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--color-success)] text-white" aria-hidden="true">
            <Check size={14} strokeWidth={3} />
          </span>
          <p className="body-small !font-semibold text-[var(--color-success-strong)]">{t("allDone")}</p>
        </div>
      )}

      <ol className="mt-3 flex flex-col gap-2">
        {tasks.map((task, i) => {
          const look = TASK_LOOK[task.key] ?? FALLBACK_LOOK;
          const TaskIcon = look.icon;
          const isNext = i === nextIndex;
          const title = titleOf(task);
          const reason = reasonOf(task);
          return (
            <li
              key={task.id ?? task.key}
              data-task={task.key}
              data-done={task.done ? "true" : "false"}
              className={clsx(
                "rounded-xl border",
                isNext
                  ? "border-[1.5px] border-brand/40 bg-[var(--color-primary-bg-soft)] p-2.5"
                  : "border-transparent px-1 py-1.5",
              )}
            >
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => go(task)}
                  aria-label={[title, reason, task.done ? t("done") : null].filter(Boolean).join(": ")}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                >
                  <span
                    aria-hidden="true"
                    className={clsx(
                      "grid size-[22px] shrink-0 place-items-center rounded-full body-xsmall !font-bold tabular-nums",
                      task.done
                        ? "bg-[var(--color-success)] text-white"
                        : isNext
                          ? "bg-brand text-white"
                          : "bg-[var(--color-background-gray-subtle)] text-surface-gray-muted",
                    )}
                  >
                    {task.done ? <Check size={12} strokeWidth={3.5} /> : i + 1}
                  </span>
                  <span
                    aria-hidden="true"
                    className={clsx("grid size-9 shrink-0 place-items-center rounded-xl", look.tile, task.done && "opacity-60")}
                  >
                    <TaskIcon size={18} strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    {/* The title gets the whole width (a chapter name is the point of the row); minutes sit beside the why-line. */}
                    <span
                      className={clsx(
                        "line-clamp-3 break-words heading-small !font-bold leading-6",
                        task.done ? "text-surface-gray-muted" : "text-surface-gray-normal",
                      )}
                    >
                      {title}
                    </span>
                    <span className="flex items-start gap-2">
                      {reason && (
                        <span className="min-w-0 flex-1 line-clamp-2 body-small !font-medium text-brand">{reason}</span>
                      )}
                      <span
                        className={clsx(
                          "inline-flex shrink-0 items-center gap-0.5 body-xsmall !font-semibold tabular-nums text-surface-gray-muted",
                          reason ? "mt-0.5" : "",
                        )}
                      >
                        <Clock size={11} aria-hidden={true} />
                        {t("minutes", { n: task.minutes })}
                      </span>
                    </span>
                  </span>
                  {!isNext && !task.done && (
                    <ChevronRightIcon width={16} strokeWidth={2.5} className="shrink-0 text-surface-gray-muted" aria-hidden="true" />
                  )}
                </button>

                {task.done ? (
                  <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-[var(--color-success-bg-soft)] px-2 body-xsmall !font-bold text-[var(--color-success-strong)]">
                    {t("done")}
                  </span>
                ) : task.key === "daily_test" ? (
                  // Done by really finishing the test (the backend reads it live): no hand tick, so it can't be faked.
                  <span aria-hidden="true" className="size-11 shrink-0" />
                ) : (
                  <button
                    type="button"
                    onClick={() => complete(task.id ?? task.key)}
                    aria-label={t("markDone", { title })}
                    title={t("markDoneShort")}
                    data-testid="aaj-ka-plan-tick"
                    className="group grid size-11 shrink-0 cursor-pointer place-items-center rounded-full"
                  >
                    <span className="grid size-7 place-items-center rounded-full border-2 border-[var(--color-border-gray-subtle)] bg-white text-surface-gray-muted transition-colors group-hover:border-[var(--color-success)] group-hover:text-[var(--color-success)]">
                      <Check size={14} strokeWidth={3} aria-hidden={true} />
                    </span>
                  </button>
                )}
              </div>

              {isNext && (
                <div className="mt-2">
                  <MainButton
                    fullWidth
                    size="md"
                    text={t("start")}
                    bgColor="var(--color-brand)"
                    rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
                    onClick={() => go(task)}
                  />
                </div>
              )}

              {failedKey === (task.id ?? task.key) && !task.done && (
                <p role="alert" className="mt-1 px-1 body-xsmall !font-semibold text-[var(--color-danger)]">
                  {t("saveFailed")}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
