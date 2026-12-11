import React, { useCallback } from "react";
import { useCourseHome } from "@/hooks/course/useCourseHome";
import { Button } from "@clearcut/ui/button";
import clsx from "clsx";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { useQuery } from "@tanstack/react-query";
import { getTodayGoals, TodayGoalsResponse } from "@/lib/dashboard/todayGoals";
import { useTranslations } from "next-intl";
import { Exam } from "@/types/Exam";
import { trackEvent } from "@/lib/analytics/browser";
import { useMyActiveCourses } from "@/hooks/course/useMyActiveCourses";
import { useCourseStore } from "@/store/course/useCourseStore";
import { Check, FileText, PlayCircle, Target, Timer } from "lucide-react";
import MainButton from "../../button/main-button";
import { useSwiperCourseStore } from "@/store/dashboard/useSwiperCourseStore";

interface TodayGoalsProps {
  bgColor?: string;
  rounded?: string;
  exam?: Exam;
}

export const QUERY_KEY = ["today-goals"];

const GOALS_CONFIG = [
  {
    key: "video_watched",
    label: "todayGoals.watchVideos",
    videoCount: 2,
    Icon: PlayCircle,
  },
  {
    key: "notes_taken",
    label: "todayGoals.studyNotes",
    videoCount: 2,
    Icon: FileText,
  },
  {
    key: "mini_quiz_taken",
    label: "todayGoals.attemptTests",
    videoCount: 2,
    Icon: Timer,
  },
] as const;

const TodayGoals: React.FC<TodayGoalsProps> = ({
  bgColor = "bg-white",
  rounded = "rounded-md",
  exam,
}) => {
  const t = useTranslations();
  const { activeCourse } = useMyActiveCourses();
  const focusedCourse = useSwiperCourseStore((s) => s.focusedCourse);
  const open = useCourseStore((s) => s.open);
  const courseHome = useCourseHome();

  // focusedCourse is set by the Swiper when the user swipes to a different course.
  // Falls back to the API active course when null (default state or back on first slide).
  const course = focusedCourse ?? activeCourse;

  const { data, isLoading, isError } = useQuery<TodayGoalsResponse>({
    queryKey: QUERY_KEY,
    queryFn: getTodayGoals,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  /* ---------------------------------- CTA handler ---------------------------------- */
  // Phase 169: with a subject picked the CTA is a link (MainButton href); without one it opens the setup sheet.
  const startHref = course?.stage_id ? courseHome(course.group_code) : undefined;
  const handleStart = useCallback(() => {
    if (!course) return;

    if (course.stage_id) {
      trackEvent("Content Started", {
        source: "today_goals",
        exam_name: course.exam?.short_name!,
      });
    } else {
      open("single", course.exam!);
    }
  }, [course, open]);

  if (isError)
    return (
      <div className={clsx("p-4 md:p-5", bgColor, rounded)}>
        <div className="body-medium text-surface-gray-muted">{t("todayGoals.loadFailed")}</div>
      </div>
    );
  if (isLoading)
    return <TodayGoalsSkeleton bgColor={bgColor} rounded={rounded} />;

  const goals = data?.goals;
  // Real numbers only: every goal's `total` comes from the backend (its daily target).
  const goalList = GOALS_CONFIG.map(({ key }) => goals?.[key]).filter(Boolean);
  const doneCount = goalList.filter((g) => g!.done).length;

  return (
    <div className={clsx("flex h-full flex-col gap-4 p-4 md:p-5", bgColor, rounded)}>
      {/* Header */}
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand/9 text-brand">
          <Target size={24} />
        </span>
        <div>
          <h6 className="heading-medium !font-semibold">
            {t("todayGoals.title")}
          </h6>
          <div className="body-small !font-normal text-surface-gray-muted">
            {t("todayGoals.doneToday", { done: doneCount, total: goalList.length })}
          </div>
        </div>
      </div>

      {/* Goals List */}
      <div className="divide-y divide-gray-100">
        {GOALS_CONFIG.map(({ key, label, Icon }) => {
          const goal = goals?.[key];
          if (!goal) return null; // never render "undefined / undefined"

          return (
            <div key={key} className="flex items-center justify-between py-2.5">
              <div className="flex items-center gap-3">
                {goal.done ? (
                  <Check size={20} strokeWidth={3} className="shrink-0 text-[var(--color-success)]" />
                ) : (
                  <Icon size={20} className="shrink-0 text-brand" />
                )}
                <p
                  className={clsx(
                    "body-medium !font-normal",
                    goal.done ? "text-surface-gray-muted line-through" : "text-surface-gray-normal",
                  )}
                >
                  {t(label, { count: goal.total })}
                </p>
              </div>
              <div className="body-medium !font-normal text-surface-gray-muted tabular-nums">
                <span className="text-surface-gray-normal">{goal.completed}</span> / {goal.total}
              </div>
            </div>
          );
        })}
      </div>

      {/* CTA */}
      <div className="mt-auto flex w-full flex-col items-center justify-center gap-1 text-center">
        <div className="w-full">
          <MainButton
            onClick={handleStart}
            href={startHref}
            fullWidth
            variant="outlined"
            rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
            size="md"
            text={t("todayGoals.start")}
          />
        </div>
        <div className="body-small text-[#8d9097]">
          {t("todayGoals.basedOnPattern")}
        </div>
      </div>
    </div>
  );
};

export default TodayGoals;

/* ---------------------------------- Skeleton ---------------------------------- */

const TodayGoalsSkeleton = ({
  bgColor = "bg-white",
  rounded = "rounded-md",
}: {
  bgColor?: string;
  rounded?: string;
}) => {
  return (
    <div className={clsx("flex p-4 flex-col gap-5", bgColor, rounded)}>
      <div className="space-y-2">
        <div className="h-5 w-40 rounded bg-gray-200 animate-pulse" />
        <div className="h-4 w-56 rounded bg-gray-200 animate-pulse" />
      </div>

      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="flex justify-between items-center">
            <div className="flex gap-2 items-center">
              <div className="w-5 h-5 rounded-full bg-gray-200 animate-pulse" />
              <div className="h-4 w-40 rounded bg-gray-200 animate-pulse" />
            </div>
            <div className="h-4 w-10 rounded bg-gray-200 animate-pulse" />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 w-full items-center">
        <div className="max-w-[320px] w-full">
          <div className="h-10 w-full rounded-full bg-gray-200 animate-pulse" />
        </div>
        <div className="h-3 w-44 rounded bg-gray-200 animate-pulse" />
      </div>
    </div>
  );
};
