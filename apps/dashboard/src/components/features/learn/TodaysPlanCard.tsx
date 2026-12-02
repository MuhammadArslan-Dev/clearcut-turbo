"use client";

import { useState } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { BookOpen, FileText, Flag, Lock } from "lucide-react";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { levelName, paperName } from "@/lib/dashboard/courseCardMeta";
import { LEARN_CARD, LEARN_SOFT } from "./styles";
import { useLearnCourse, useLearnCutoff } from "./useLearnCourse";
import { useOpenGoal, type Goal } from "./useOpenGoal";

const TABS = [
  { key: "next_topic", tab: "planTabTopic", Icon: BookOpen, tile: "bg-[var(--color-primary-bg-soft)] text-brand", bar: "bg-brand" },
  { key: "sectional_test", tab: "planTabSectional", Icon: FileText, tile: "bg-amber-100 text-amber-600", bar: "bg-amber-600" },
  { key: "full_length_test", tab: "planTabFull", Icon: Flag, tile: "bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]", bar: "bg-[var(--color-success)]" },
] as const;

/**
 * Learn page "Today's Plan" (Design #11, tabs): next topic / sectional test / full-length test of the
 * student's current paper - the backend's `goals` (TodayGoalsService, the same data as the Target tab),
 * so titles, progress, "done today" and the locked state are all real.
 *
 * Renders nothing until the course has those goals (Cutoff Meter capability off, no level picked yet,
 * request failed): it appears by itself once the query has data and refreshes with the meter after a test.
 */
export default function TodaysPlanCard() {
  const t = useTranslations("DashboardHome");
  const tg = useTranslations("target");
  const { course } = useLearnCourse();
  const { detail } = useLearnCutoff(course);
  const goals = detail?.goals;
  const [picked, setPicked] = useState<Goal["key"] | null>(null);
  const { open, going } = useOpenGoal(detail, {
    courseId: course?.group_code ? String(course.group_code) : null,
    examName: course?.exam?.short_name,
    level: levelName(course?.metadata),
    paper: paperName(course?.metadata),
  });

  if (!goals) return null;
  const list: Goal[] = [goals.next_topic, goals.sectional_test, goals.full_length_test];
  const doneToday = list.filter((g) => g.completed_today).length;
  // Default tab: the first goal still to do; otherwise the first.
  const firstOpen = list.findIndex((g) => g.status !== "none" && !g.completed_today);
  const index = picked ? Math.max(0, list.findIndex((g) => g.key === picked)) : Math.max(0, firstOpen);
  const g = list[index];
  const meta = TABS[index];

  const title = (x: Goal) =>
    x.key === "next_topic" ? tg("goals.nextTopic") : x.key === "sectional_test" ? tg("goals.sectional") : tg("goals.fullLength");
  const detailText = (x: Goal): string => {
    if (x.status === "none") return x.key === "next_topic" ? tg("goals.allTopicsDone") : tg("goals.allTestsDone");
    if (x.key === "next_topic") return x.topic || title(x);
    if (x.key === "sectional_test") {
      return tg("goals.sectionalMeta", { section: x.section ?? "", number: x.test_number ?? 0, questions: x.questions ?? 0 });
    }
    return tg("goals.fullMeta", { number: x.test_number ?? 0 });
  };
  const subText = (x: Goal): string | null => {
    if (x.status === "none") return null;
    if (x.key === "next_topic") return [x.chapter, x.section].filter(Boolean).join(" · ") || null;
    return null;
  };
  const progressText = (x: Goal) =>
    x.key === "next_topic"
      ? tg("goals.topicsProgress", { done: x.progress.done, total: x.progress.total })
      : tg("goals.testsProgress", { done: x.progress.done, total: x.progress.total });
  const pct = g.progress.total > 0 ? Math.min(100, Math.round((g.progress.done / g.progress.total) * 100)) : 0;
  const cta = g.locked ? t("planCtaUnlock") : g.key === "next_topic" ? t("planCtaTopic") : t("planCtaTest");
  const sub = subText(g);

  return (
    <section className={LEARN_CARD} data-testid="todays-plan-card" aria-label={t("planTitle")}>
      <div className="flex items-center gap-2">
        <h2 className="heading-medium !font-bold min-w-0 flex-1 text-surface-gray-normal">{t("planTitle")}</h2>
        <span className="body-xsmall shrink-0 rounded-full bg-[var(--color-primary-bg-soft)] px-2.5 py-0.5 !font-bold tabular-nums text-brand">
          {doneToday}/{list.length}
        </span>
      </div>

      <div role="tablist" className={clsx("mt-3 grid grid-cols-3 rounded-xl p-1", LEARN_SOFT)}>
        {TABS.map((x, i) => {
          const on = i === index;
          return (
            <button
              key={x.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setPicked(x.key)}
              className={clsx(
                "body-small cursor-pointer rounded-lg px-1 py-2 !font-bold",
                on ? "bg-white text-brand shadow-sm" : "text-surface-gray-subtle",
              )}
            >
              {i + 1}. {t(x.tab)}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="mt-3">
        <div className="flex items-center gap-3">
          <span className={clsx("flex size-11 shrink-0 items-center justify-center rounded-xl", meta.tile)}>
            {g.locked ? <Lock size={20} /> : <meta.Icon size={20} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="heading-medium !font-bold text-surface-gray-normal">{detailText(g)}</p>
            {sub && <p className="body-small !font-normal truncate text-surface-gray-muted">{sub}</p>}
          </div>
          {g.completed_today && (
            <span className="body-xsmall shrink-0 rounded-full bg-[var(--color-success-bg-soft)] px-2 py-0.5 !font-bold text-[var(--color-success-strong)]">
              {tg("goals.doneToday")}
            </span>
          )}
        </div>

        {g.progress.total > 0 && (
          <div className="mt-3 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-gray-200" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className={clsx("h-full rounded", meta.bar)} style={{ width: `${Math.max(pct, g.progress.done > 0 ? 2 : 0)}%` }} />
            </div>
            <span className="body-xsmall whitespace-nowrap text-surface-gray-muted">{progressText(g)}</span>
          </div>
        )}

        {g.status !== "none" && (
          <div className="mt-3">
            <MainButton
              fullWidth
              size="md"
              text={cta}
              loading={going === g.key}
              rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
              onClick={() => open(g, index, title(g))}
            />
          </div>
        )}
      </div>
    </section>
  );
}
