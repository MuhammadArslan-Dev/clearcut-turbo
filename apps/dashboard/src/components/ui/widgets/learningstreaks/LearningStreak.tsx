"use client";

import React, { memo, useMemo } from "react";
import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import { Check, Flame, Star, X } from "lucide-react";
import { useLearningStreak } from "@/hooks/course/useLearningStreak";
import { LEARN_CARD, LEARN_SOFT } from "@/components/features/learn/styles";
import { calendarWeek } from "./weekOf";

export { STREAK_QUERY_KEY } from "@/hooks/course/useLearningStreak";

const LOCALE_TAG: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };

/**
 * Learn page streak + daily goal (Design #11, "Streak + daily goal"), all from `GET /v2/streak`:
 * the flame tile with the current streak, "Best" (longest streak), today's minutes against the daily
 * goal, and this calendar week (Mon-Sun) with a tick per day that reached the goal.
 *
 * Renders nothing while loading or when the request failed (no error line, no empty card).
 */
const LearningStreak: React.FC = () => {
  const t = useTranslations("DashboardHome");
  const tl = useTranslations("learningStreak");
  const locale = useLocale();
  const { data: streak } = useLearningStreak();

  const week = useMemo(() => (streak ? calendarWeek(streak.week) : null), [streak]);
  const weekdayFmt = useMemo(
    () => new Intl.DateTimeFormat(LOCALE_TAG[locale] ?? "en-GB", { weekday: "short", timeZone: "UTC" }),
    [locale],
  );

  if (!streak) return null;

  const current = Math.max(0, streak.current_streak ?? 0);
  const best = Math.max(0, streak.longest_streak ?? 0);
  const required = streak.required_minutes || 10;
  const minutes = Math.max(0, streak.today_minutes ?? 0);
  const goalDone = minutes >= required;
  const pct = Math.min(100, Math.round((minutes / required) * 100));
  const todayIdx = week ? week.findIndex((d) => d.day.toLowerCase() === "today") : -1;
  const doneDays = week?.filter((d) => d.completed).length ?? 0;

  const subtitle = best > 0 ? t(current > 0 ? "sgBestActive" : "sgBestZero", { best }) : t("sgStartNow");

  return (
    <section className={LEARN_CARD} data-testid="streak-goal-card" aria-label={tl("title")}>
      <div className="flex items-center gap-3">
        <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-[14px] bg-amber-100 text-amber-600">
          <Flame size={20} aria-hidden="true" />
          <span className="body-xsmall !font-bold leading-none tabular-nums">{current}</span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="heading-medium !font-bold text-surface-gray-normal">{tl("day", { streak: current })}</p>
          <p className="body-small !font-normal text-surface-gray-subtle">{subtitle}</p>
        </div>
      </div>

      <div className={clsx("mt-3.5 rounded-[14px] p-3", LEARN_SOFT)}>
        <div className="flex items-center gap-3">
          <span className="flex size-[34px] shrink-0 items-center justify-center rounded-xl bg-white text-amber-600">
            <Star size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="body-medium !font-bold text-surface-gray-normal">
              {goalDone ? t("sgGoalDone") : t("sgGoalTitle", { minutes: required })}
            </p>
            <p className="body-xsmall !font-normal text-surface-gray-muted">{t("sgGoalSub")}</p>
          </div>
          <span className="body-medium shrink-0 whitespace-nowrap !font-bold tabular-nums text-surface-gray-normal">
            {Math.min(minutes, required)}
            <span className="!font-normal text-surface-gray-muted">{t("sgMinTotal", { total: required })}</span>
          </span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded bg-gray-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded bg-amber-600" style={{ width: `${Math.max(pct, minutes > 0 ? 3 : 0)}%` }} />
        </div>
      </div>

      {week && (
        <>
          <div className="mt-3.5 mb-2.5 flex items-center">
            <p className="body-medium flex-1 !font-bold text-surface-gray-normal">{t("sgWeek")}</p>
            <span className="body-xsmall text-surface-gray-subtle">{t("sgWeekCount", { done: doneDays, total: 7 })}</span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {week.map((d, i) => {
              const isToday = d.day.toLowerCase() === "today";
              const [y, m, dd] = d.date.split("-").map(Number);
              const label = weekdayFmt.format(new Date(Date.UTC(y, m - 1, dd)));
              const future = i > todayIdx;
              return (
                <div
                  key={d.date}
                  className={clsx(
                    "flex h-[46px] flex-col items-center justify-center gap-px rounded-[9px] border-[1.5px] body-xsmall !font-bold",
                    d.completed
                      ? "border-[var(--color-success)] bg-[var(--color-success)] text-white"
                      : isToday
                        ? "border-brand bg-[var(--color-primary-bg-soft)] text-brand"
                        : future
                          ? "border-gray-200 bg-white text-surface-gray-muted"
                          : "border-gray-200 bg-white text-surface-gray-subtle",
                  )}
                  aria-label={`${label}${d.completed ? " ✓" : ""}`}
                >
                  <span>{label}</span>
                  {d.completed ? (
                    <Check size={12} strokeWidth={3} aria-hidden="true" />
                  ) : isToday ? (
                    <Flame size={12} aria-hidden="true" />
                  ) : future ? (
                    <i className="block h-2.5" />
                  ) : (
                    <X size={10} strokeWidth={3} className="text-gray-300" aria-hidden="true" />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {!goalDone && (
        <p className="body-small mt-2.5 text-center !font-semibold text-amber-600">
          {t("sgNudge")} <span aria-hidden="true">🔥</span>
        </p>
      )}
    </section>
  );
};

export default memo(LearningStreak);
