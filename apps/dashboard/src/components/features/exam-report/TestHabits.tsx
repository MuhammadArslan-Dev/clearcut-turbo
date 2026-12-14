"use client";

import { memo, useMemo } from "react";
import { useTranslations } from "next-intl";
import Text from "@clearcut/ui/text";
import { detectHabits, type Habit, type HabitQuestion } from "@/lib/dashboard/testHabits";

/**
 * "Your test habits" on the Summary tab of the exam report (phase 160-3): up to 3 plain lines about how
 * the learner took this test (rushing, slow wrong answers, blanks at the end, one favourite wrong option).
 * Renders nothing when no habit shows up, so a clean test gets no empty card.
 */
function TestHabits({ questions }: { questions: HabitQuestion[] }) {
  const t = useTranslations("modals.performanceReport.habits");
  const habits = useMemo(() => detectHabits(questions), [questions]);
  if (habits.length === 0) return null;

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4" data-testid="test-habits">
      <Text as="h3" variant="body-large" weight="semibold" color="gray-normal">
        {t("title")}
      </Text>
      <ul className="mt-2 flex flex-col gap-2">
        {habits.map((h) => (
          <li key={h.key} className="body-small !font-medium text-surface-gray-muted">
            {line(t, h)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function line(t: ReturnType<typeof useTranslations>, h: Habit): string {
  switch (h.key) {
    case "rushed_wrong":
      return t("rushedWrong", { count: h.count, sec: h.sec });
    case "slow_wrong":
      return t("slowWrong", { count: h.count, sec: h.sec });
    case "late_skips":
      return t("lateSkips", { count: h.count, total: h.total });
    case "same_wrong_option":
      return t("sameWrongOption", { count: h.count, wrong: h.wrong, option: String.fromCharCode(64 + h.option) });
  }
}

export default memo(TestHabits);
