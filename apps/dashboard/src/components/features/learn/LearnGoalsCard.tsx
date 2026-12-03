"use client";

import TodayGoalsCard from "@/components/features/target/TodayGoalsCard";
import { levelName, paperName } from "@/lib/dashboard/courseCardMeta";
import { useLearnCourse, useLearnCutoff } from "./useLearnCourse";

/**
 * Learn page "Today's goals" (phase 149): the SAME card the Target tab shows (`TodayGoalsCard`: three rows - next
 * topic, sectional test, full-length test - with the done-today tick, progress and the unlock chip), fed by the
 * same backend `goals` of the same Cutoff Meter query, so the two screens can never differ. Only the analytics
 * surface is `learn_page`.
 *
 * Like the tabbed `TodaysPlanCard` it replaces on this page, it renders nothing until the course has those goals
 * (capability off, no level picked yet, request failed) and appears by itself once the query has data.
 * (The tabbed card is kept in `TodaysPlanCard.tsx`; `USE_TARGET_GOALS_ON_LEARN` in LearnPage.tsx switches back.)
 */
export default function LearnGoalsCard() {
  const { course } = useLearnCourse();
  const { detail } = useLearnCutoff(course);
  const courseId = course?.group_code ? String(course.group_code) : null;

  if (!detail?.goals || !courseId) return null;

  return (
    <TodayGoalsCard
      m={detail}
      courseId={courseId}
      surface="learn_page"
      testId="learn-goals-card"
      track={{
        courseId,
        examName: course?.exam?.short_name,
        level: levelName(course?.metadata),
        paper: paperName(course?.metadata),
      }}
    />
  );
}
