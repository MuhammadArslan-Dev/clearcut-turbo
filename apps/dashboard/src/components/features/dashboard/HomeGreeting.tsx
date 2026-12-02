"use client";

import { Flame } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/providers/AuthProvider";
import { useLearningStreak } from "@/hooks/course/useLearningStreak";

/**
 * Top-of-Learn greeting + streak pill (Design #11, desktop header). Desktop only - on mobile the course
 * card stays the first thing on the page. The pill is the same `current_streak` the streak card shows
 * (one shared query); it is left out until that data has arrived.
 */
export default function HomeGreeting() {
  const t = useTranslations("DashboardHome");
  const tl = useTranslations("learningStreak");
  const { user } = useAuth();
  const { data: streak } = useLearningStreak();

  const hour = new Date().getHours();
  const key = hour < 12 ? "greetingMorning" : hour < 17 ? "greetingAfternoon" : "greetingEvening";
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || t("defaultName");

  return (
    <div className="hidden items-end justify-between gap-4 md:flex">
      <div className="min-w-0">
        <h1 className="heading-xlarge !font-bold">
          {t(key, { name: firstName })} <span aria-hidden="true">👋</span>
        </h1>
        <p className="body-medium text-surface-gray-subtle">{t("subtitle")}</p>
      </div>
      {streak && (
        <span
          className="body-small inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-3 py-1.5 !font-bold text-amber-600"
          data-testid="streak-pill"
        >
          <Flame size={14} aria-hidden="true" />
          {tl("day", { streak: Math.max(0, streak.current_streak ?? 0) })}
        </span>
      )}
    </div>
  );
}
