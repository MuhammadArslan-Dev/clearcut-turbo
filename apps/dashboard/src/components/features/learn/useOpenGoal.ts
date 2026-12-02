"use client";

import { useCallback, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/providers/AuthProvider";
import { trackMeterActionClicked } from "@/lib/analytics/cutoffMeter";
import { goalHref } from "@/components/features/target/TodayGoalsCard";
import type { CutoffMeterActionType, CutoffMeterDetail, FullLengthGoal, NextTopicGoal, SectionalGoal } from "@/lib/dashboard/cutoffMeter";

export type Goal = NextTopicGoal | SectionalGoal | FullLengthGoal;

const ACTION_TYPE: Record<Goal["key"], CutoffMeterActionType> = {
  next_topic: "LEARN",
  sectional_test: "SECTIONAL_TEST",
  full_length_test: "FULL_LENGTH_TEST",
};

/**
 * Open a backend "today's goal" from the Learn page: same destination (`goalHref`, a locked goal leads to
 * the unlock page) and the same analytics (`Cutoff Meter Action Clicked`) as the Target tab's goal rows,
 * with `surface: "learn_page"`. A second tap while the navigation is starting is ignored.
 */
export function useOpenGoal(
  m: CutoffMeterDetail | undefined,
  ctx: { courseId?: string | null; examName?: string | null; level?: string | null; paper?: string | null },
) {
  const router = useRouter();
  const { user } = useAuth() as { user?: { uuid?: string } | null };
  const [going, setGoing] = useState<string | null>(null);

  const open = useCallback(
    (g: Goal, index: number, title: string) => {
      if (going || !ctx.courseId || g.status === "none") return;
      setGoing(g.key);
      if (m) {
        trackMeterActionClicked(
          m,
          { surface: "learn_page", ...ctx, userId: user?.uuid ?? null },
          {
            id: `goal:${g.key}`,
            rank: index + 1,
            action_type: ACTION_TYPE[g.key],
            section_id: g.section_id ?? null,
            topic_id: g.key === "next_topic" ? (g.topic_id ?? null) : null,
            test_id: g.key === "next_topic" ? null : (g.test_id ?? null),
            locked: g.locked,
            title,
            reason_key: "todays_goal",
            params: {},
            clicked: false,
            completed: g.completed_today,
          },
          index + 1,
        );
      }
      router.push(goalHref(g, ctx.courseId, ctx.examName));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [going, m, ctx.courseId, ctx.examName, ctx.level, ctx.paper, router, user?.uuid],
  );
  return { open, going };
}
