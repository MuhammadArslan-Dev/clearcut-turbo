"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import GoalRowShell from "@/components/features/learn/GoalRowShell";
import { useAuth } from "@/providers/AuthProvider";
import { trackMeterActionClicked, type MeterCtx } from "@/lib/analytics/cutoffMeter";
import { preparationHref, testListHref } from "@/lib/courseLinks";
import type { CutoffMeterSurface } from "@/lib/analytics/events/cutoff_meter";
import type {
  CutoffMeterActionType,
  CutoffMeterDetail,
  FullLengthGoal,
  NextTopicGoal,
  SectionalGoal,
} from "@/lib/dashboard/cutoffMeter";

type TrackCtx = Omit<MeterCtx, "surface" | "userId">;
type Goal = NextTopicGoal | SectionalGoal | FullLengthGoal;

const CARD = "rounded-[20px] border border-[var(--color-border-gray-subtle)] bg-white p-4";

/** Same analytics vocabulary as the old plan rows (Cutoff Meter Action Clicked). */
const ACTION_TYPE: Record<Goal["key"], CutoffMeterActionType> = {
  next_topic: "LEARN",
  sectional_test: "SECTIONAL_TEST",
  full_length_test: "FULL_LENGTH_TEST",
};

/**
 * Where a goal leads. Every id comes from the backend goal (TodayGoalsService): course (group_code in the
 * route), paper (stage), section, chapter, topic / test — nothing is guessed on the client.
 *  - Next topic      → the exact topic in Learn (section → chapter → topic).
 *  - Sectional / full → the test list of that paper, which opens that test's start sheet (?startTest=).
 *  - A locked goal    → the unlock (payment) page, never the content: the server refuses it anyway.
 */
export function goalHref(g: Goal, courseId: string, examName?: string | null): string {
  if (g.locked) {
    const q = new URLSearchParams({ exam_id: courseId, source: "my_courses_card_clicked" });
    if (examName) q.set("course_name", examName);
    return `/payment/initiated?${q.toString()}`;
  }
  // Same builders as the backend's push deep links (lib/courseLinks.ts).
  if (g.key === "next_topic") {
    return preparationHref(courseId, { section: g.section_id || null, chapter: g.chapter_id || null, topic: g.topic_id || null });
  }
  return testListHref(courseId, {
    testType: g.key === "sectional_test" ? "sectional-tests" : "full-length-papers",
    paper: g.paper_id || null,
    section: g.key === "sectional_test" ? g.section_id || null : null,
    startTest: g.test_id || null,
  });
}

/**
 * The words of one goal row (title, detail line, progress line), shared with the Learn page's priority plan card
 * (phase 155) so both screens describe a goal the same way. `t` = `useTranslations("target")`.
 */
export function goalTexts(t: (key: string, values?: Record<string, string | number>) => string, g: Goal) {
  const title = g.key === "next_topic" ? t("goals.nextTopic") : g.key === "sectional_test" ? t("goals.sectional") : t("goals.fullLength");
  let detail: string;
  if (g.status === "none") detail = g.key === "next_topic" ? t("goals.allTopicsDone") : t("goals.allTestsDone");
  else if (g.key === "next_topic") detail = [g.topic, g.chapter].filter(Boolean).join(" · ");
  else if (g.key === "sectional_test") detail = t("goals.sectionalMeta", { section: g.section ?? "", number: g.test_number ?? 0, questions: g.questions ?? 0 });
  else detail = t("goals.fullMeta", { number: g.test_number ?? 0 });
  const progress =
    g.key === "next_topic"
      ? t("goals.topicsProgress", { done: g.progress.done, total: g.progress.total })
      : t("goals.testsProgress", { done: g.progress.done, total: g.progress.total });
  return { title, detail, progress };
}

/**
 * Target tab "Today's goals" (phase 111): Next topic, Sectional test, Full-length test. Titles, progress and
 * the done-today tick are the student's real data (backend `goals`); a locked goal says so and leads to the
 * unlock page.
 */
export default function TodayGoalsCard({
  m,
  courseId,
  track,
  surface = "target_page",
  testId,
}: {
  m: CutoffMeterDetail;
  courseId: string;
  track: TrackCtx;
  /** Where the card is shown, for the click analytics. The Learn page (phase 149) shows this same card. */
  surface?: CutoffMeterSurface;
  testId?: string;
}) {
  const t = useTranslations("target");
  const { user } = useAuth() as { user?: { uuid?: string } | null };
  const [going, setGoing] = useState<string | null>(null);
  // A new-tab click (or a navigation that never happens) must not leave the goals disabled on this page.
  useEffect(() => {
    if (!going) return;
    const id = setTimeout(() => setGoing(null), 8000);
    return () => clearTimeout(id);
  }, [going]);
  const goals = m.goals;

  if (!goals) {
    return (
      <section className={CARD}>
        <h2 className="heading-medium !font-bold text-surface-gray-normal">{t("goals.title")}</h2>
        <p className="mt-1 body-medium !font-medium text-surface-gray-muted">{t("goals.unavailable")}</p>
      </section>
    );
  }

  const list: Goal[] = [goals.next_topic, goals.sectional_test, goals.full_length_test];
  const doneToday = list.filter((g) => g.completed_today).length;

  const title = (g: Goal): string => goalTexts(t, g).title;
  const detail = (g: Goal): string => goalTexts(t, g).detail;
  const progress = (g: Goal): string => goalTexts(t, g).progress;

  // Phase 169: a goal is a real link now (GoalRowShell); this keeps only its side effects (pending state + event).
  const go = (g: Goal, index: number, samePage = true) => {
    if (going || g.status === "none") return; // double tap / nothing to open
    if (samePage) setGoing(g.key);
    trackMeterActionClicked(
      m,
      { surface, ...track, userId: user?.uuid ?? null },
      {
        id: `goal:${g.key}`,
        rank: index + 1,
        action_type: ACTION_TYPE[g.key],
        section_id: g.section_id ?? null,
        topic_id: g.key === "next_topic" ? (g.topic_id ?? null) : null,
        test_id: g.key === "next_topic" ? null : (g.test_id ?? null),
        locked: g.locked,
        title: title(g),
        reason_key: "todays_goal",
        params: {},
        clicked: false,
        completed: g.completed_today,
      },
      index + 1,
    );
  };

  return (
    <section className={CARD} data-testid={testId}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="heading-medium !font-bold text-surface-gray-normal">{t("goals.title")}</h2>
          <p className="body-small !font-medium text-surface-gray-muted">{t("goals.sub")}</p>
        </div>
        <span className="shrink-0 rounded-full px-2.5 py-0.5 body-small !font-bold tabular-nums bg-[var(--color-primary-bg-soft)] text-[var(--color-brand-dark)]">
          {doneToday}/{list.length}
        </span>
      </div>

      <ul className="mt-1 divide-y divide-[var(--color-border-gray-subtle)]">
        {list.map((g, i) => {
          const none = g.status === "none";
          return (
            <li key={g.key}>
              <GoalRowShell
                href={none ? null : goalHref(g, courseId, track.examName)}
                busy={!!going}
                onOpen={(samePage) => go(g, i, samePage)}
                label={`${title(g)}: ${detail(g)}`}
                className={clsx(
                  "flex w-full items-center gap-3 py-3 text-left",
                  none ? "cursor-default" : "cursor-pointer disabled:cursor-default",
                )}
              >
                <span
                  aria-hidden="true"
                  className={clsx(
                    "grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full border-2 text-white body-small !font-bold",
                    g.completed_today
                      ? "border-[var(--color-success)] bg-[var(--color-success)]"
                      : "border-[var(--color-border-gray-subtle)]",
                  )}
                >
                  {g.completed_today ? "✓" : ""}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate heading-small !font-bold leading-6 text-surface-gray-normal">{title(g)}</span>
                  <span className="block truncate body-small !font-medium text-surface-gray-muted">{detail(g)}</span>
                  <span className="block body-small !font-medium text-surface-gray-muted tabular-nums">{progress(g)}</span>
                </span>
                {g.locked ? (
                  <span className="inline-flex h-6 shrink-0 items-center rounded-full px-2 body-small !font-bold bg-[var(--color-primary-bg-soft)] text-[var(--color-brand-dark)]">
                    {t("goals.unlock")}
                  </span>
                ) : g.completed_today ? (
                  <span className="inline-flex h-6 shrink-0 items-center rounded-full px-2 body-small !font-bold bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]">
                    {t("goals.doneToday")}
                  </span>
                ) : null}
              </GoalRowShell>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
