"use client";

import React, { memo, useMemo } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Image from "next/image";
import { Check, Flame, Star, X } from "lucide-react";
import { useLearningStreak } from "@/hooks/course/useLearningStreak";
import { LEARN_CARD, LEARN_SOFT } from "@/components/features/learn/styles";
import { calendarWeek } from "./weekOf";

export { STREAK_QUERY_KEY } from "@/hooks/course/useLearningStreak";

/**
 * The flame mascot's mood (ChatGPT "Variation B – Friendly & Motivating", 2026-12-10), one small transparent webp each:
 * no streak yet = sleepy, a streak that ended (best > 0, current 0) = broken, then hopeful (1-2), happy (3-6),
 * excited (7-29) and champion with a crown (30+).
 */
type FlameMood = "sleepy" | "broken" | "hopeful" | "happy" | "excited" | "champion";
const flameMood = (current: number, best: number): FlameMood =>
  current <= 0 ? (best > 0 ? "broken" : "sleepy") : current <= 2 ? "hopeful" : current <= 6 ? "happy" : current <= 29 ? "excited" : "champion";

/**
 * Learn page streak + daily goal (Design #11, "Streak + daily goal"), all from `GET /v2/streak`:
 * the flame tile with the current streak, "Best" (longest streak), today's minutes against the daily
 * goal, and this calendar week (Mon-Sun) with a tick per day that reached the goal.
 *
 * Renders nothing while loading or when the request failed (no error line, no empty card).
 */
const LearningStreak: React.FC<{
  /** Phase 155 (Learn "Option 12", design W7 "Streak (no daily goal)"): hide the "Study 10 minutes today" box. Default false = unchanged. */
  hideDailyGoal?: boolean;
}> = ({ hideDailyGoal = false }) => {
  const t = useTranslations("DashboardHome");
  const tl = useTranslations("learningStreak");
  const { data: streak } = useLearningStreak();

  const week = useMemo(() => (streak ? calendarWeek(streak.week) : null), [streak]);

  if (!streak) return null;

  const current = Math.max(0, streak.current_streak ?? 0);
  const best = Math.max(0, streak.longest_streak ?? 0);
  const required = streak.required_minutes || 10;
  const minutes = Math.max(0, streak.today_minutes ?? 0);
  // Phase 168: a streak day is a day with a finished test (the API says so with `streak_rule: "test"` + `today_done`).
  // An older API still answers with minutes only: keep the minutes goal for it.
  const testRule = streak.streak_rule === "test";
  const goalDone = testRule ? streak.today_done === true : minutes >= required;
  const pct = Math.min(100, Math.round((minutes / required) * 100));
  const todayIdx = week ? week.findIndex((d) => d.day.toLowerCase() === "today") : -1;
  const doneDays = week?.filter((d) => d.completed).length ?? 0;

  const mood = flameMood(current, best);
  const subtitle = best > 0 ? t(current > 0 ? "sgBestActive" : "sgBestZero", { best }) : t("sgStartNow");

  return (
    <section className={LEARN_CARD} data-testid="streak-goal-card" data-mood={mood} aria-label={tl("title")}>
      <div className="flex items-center gap-4">
        <Image
          src={`/images/streak/flame-${mood}.webp`}
          alt=""
          width={96}
          height={96}
          unoptimized
          priority
          className="h-[72px] w-[72px] shrink-0 object-contain"
        />
        <div className="min-w-0 flex-1">
          <p className="heading-large !font-bold text-surface-gray-normal">{tl("day", { streak: current })}</p>
          <p className="body-small !font-normal text-surface-gray-subtle">{subtitle}</p>
        </div>
      </div>

      {!hideDailyGoal && (
      <div className={clsx("mt-3.5 rounded-[14px] p-3", LEARN_SOFT)}>
        <div className="flex items-center gap-3">
          <span className="flex size-[34px] shrink-0 items-center justify-center rounded-xl bg-white text-amber-600">
            <Star size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="body-medium !font-bold text-surface-gray-normal">
              {testRule ? (goalDone ? t("sgTestDone") : t("sgTestTitle")) : goalDone ? t("sgGoalDone") : t("sgGoalTitle", { minutes: required })}
            </p>
            <p className="body-xsmall !font-normal text-surface-gray-muted">{testRule ? t("sgTestSub") : t("sgGoalSub")}</p>
          </div>
          {testRule ? (
            goalDone && (
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]" aria-hidden="true">
                <Check size={14} strokeWidth={3.5} />
              </span>
            )
          ) : (
            <span className="body-medium shrink-0 whitespace-nowrap !font-bold tabular-nums text-surface-gray-normal">
              {Math.min(minutes, required)}
              <span className="!font-normal text-surface-gray-muted">{t("sgMinTotal", { total: required })}</span>
            </span>
          )}
        </div>
        {!testRule && (
          <div className="mt-2.5 h-1.5 overflow-hidden rounded bg-gray-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded bg-amber-600" style={{ width: `${Math.max(pct, minutes > 0 ? 3 : 0)}%` }} />
          </div>
        )}
      </div>
      )}

      {week && (
        <>
          <div className="mt-3.5 mb-2.5 flex items-center">
            <p className="body-medium flex-1 !font-bold text-surface-gray-normal">{t("sgWeek")}</p>
            <span className="body-xsmall text-surface-gray-subtle">{t("sgWeekCount", { done: doneDays, total: 7 })}</span>
          </div>
          {/* Round day markers under their weekday letter: done = light green with a green tick, today = blue ring (flame, or the tick
              once done), missed = light red with a red x, still to come = dashed outline. */}
          <div className="grid grid-cols-7 gap-1">
            {week.map((d, i) => {
              const isToday = d.day.toLowerCase() === "today";
              const [y, m, dd] = d.date.split("-").map(Number);
              const label = t("weekdayShort", { d: String(new Date(Date.UTC(y, m - 1, dd)).getUTCDay()) });
              const future = i > todayIdx;
              return (
                <div key={d.date} className="flex flex-col items-center gap-1.5" aria-label={`${label}${d.completed ? " ✓" : ""}`}>
                  <span className={clsx("body-xsmall !font-bold", isToday ? "text-brand" : "text-surface-gray-muted")}>{label}</span>
                  <span
                    className={clsx(
                      "grid size-9 place-items-center rounded-full border-2",
                      d.completed
                        ? "border-[var(--color-success)] bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]"
                        : isToday
                          ? "border-brand bg-[var(--color-primary-bg-soft)] text-brand"
                          : future
                            ? "border-dashed border-gray-200 bg-white"
                                            : "border-transparent bg-[var(--color-danger-bg-soft)] text-[var(--color-danger)]",
                      isToday && "ring-2 ring-brand/30 ring-offset-2",
                    )}
                    aria-hidden="true"
                  >
                    {d.completed ? (
                      <Check size={16} strokeWidth={3.5} />
                    ) : isToday ? (
                      <Flame size={16} />
                    ) : future ? null : (
                      <X size={12} strokeWidth={3} />
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      {!goalDone && (
        <p className="body-small mt-3 rounded-lg bg-[var(--color-primary-bg-soft)] px-3 py-2.5 text-center !font-semibold text-brand">
          {t("sgNudge")} <span aria-hidden="true">🔥</span>
        </p>
      )}
    </section>
  );
};

export default memo(LearningStreak);
