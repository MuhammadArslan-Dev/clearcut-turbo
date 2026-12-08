"use client";

import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Play } from "lucide-react";
import { Card } from "@clearcut/ui/card";
import { Button } from "@clearcut/ui/button";
import { LockIcon } from "@/components/ui/icons";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import { DailyTestHistoryItem } from "@/lib/api/dailyTests";

export interface DailyTestHistoryRowProps {
  test: DailyTestHistoryItem;
  title: string;
  /** The "Today's Test" row gets a light highlight. */
  isToday?: boolean;
  onAttempt: () => void;
  /** Attempted rows: open this test's Attempt History. */
  onViewHistory?: () => void;
  /** Attempted rows: start another attempt of the same test. */
  onAttemptAgain?: () => void;
}

// Three real states a row can be in (`locked` on the backend already implies
// `!attempted`): locked (unpaid + not today), attempted (has a completed
// attempt), or available (can be started/resumed right now).
type RowStatus = "locked" | "attempted" | "available";

// en-US so the row reads "Sep 2026", like the design.
const DATE_LOCALES: Record<string, string> = { en: "en-US", hi: "hi-IN", mr: "mr-IN" };

/**
 * A calm, student-friendly daily-test row: a date block, the test title, a small
 * status chip, and ONE clear action. The dense Attempts / Best Score / Last
 * Attempt stat columns were removed on purpose — those details live on the
 * Attempt-History page; this list only needs "what is this and what do I tap".
 */
export default function DailyTestHistoryRow({
  test,
  title,
  isToday,
  onAttempt,
  onViewHistory,
  onAttemptAgain,
}: DailyTestHistoryRowProps) {
  const t = useTranslations("DailyTests");
  const locale = useLocale();
  const dateLocale = DATE_LOCALES[locale] ?? "en-US";

  const status: RowStatus = test.locked ? "locked" : test.attempted ? "attempted" : "available";

  const [y, m, d] = test.test_date.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  const monthYear = new Intl.DateTimeFormat(dateLocale, { month: "short", year: "numeric" }).format(dateObj);

  const best = test.best_score;
  const hasBest = !!best && best.total_questions > 0;

  return (
    <Card
      bgcolor={isToday ? "var(--color-primary-soft)" : "white"}
      bordercolor={isToday ? "var(--color-brand)" : undefined}
      padding="18px 20px"
      borderRadius={16}
      className="!h-auto"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
        {/* Date + title + status */}
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <div className="w-14 shrink-0 text-center">
            <p className="heading-large !font-bold leading-none">{dateObj.getDate()}</p>
            <p className="body-xsmall mt-1 whitespace-nowrap text-surface-gray-muted">{monthYear}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="body-large !font-semibold truncate">{title}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {status === "locked" && (
                <StatusChip
                  label={t("row.locked")}
                  variant="soft"
                  tone="neutral"
                  iconLeft={<LockIcon size={11} />}
                />
              )}
              {status === "attempted" && (
                <>
                  <StatusChip
                    label={t("row.attempted")}
                    variant="soft"
                    tone="success"
                    iconLeft={<CheckCircle2 size={12} />}
                  />
                  {hasBest && (
                    <span className="body-small text-surface-gray-muted">
                      {t("row.bestInline", { score: best!.score, total: best!.total_questions })}
                    </span>
                  )}
                </>
              )}
              {status === "available" && (
                <StatusChip
                  label={test.in_progress ? t("row.inProgress") : t("row.notAttempted")}
                  variant="soft"
                  tone="neutral"
                />
              )}
            </div>
          </div>
        </div>

        {/* One clear action */}
        <div className="flex shrink-0 items-center gap-5 sm:justify-end">
          {status === "available" && (
            <Button
              variant="solid"
              color="primary"
              size="md"
              rounded="10px"
              leftIcon={<Play size={16} />}
              onClick={onAttempt}
              className="w-full sm:w-auto"
            >
              {test.in_progress ? t("row.resume") : t("row.start")}
            </Button>
          )}

          {status === "locked" && (
            <button
              type="button"
              onClick={onAttempt}
              className="body-medium !font-semibold text-brand underline underline-offset-2 cursor-pointer"
            >
              {t("row.unlock")}
            </button>
          )}

          {status === "attempted" && (
            <>
              <button
                type="button"
                onClick={onViewHistory ?? onAttempt}
                className="body-small text-surface-gray-muted hover:text-surface-gray-normal cursor-pointer"
              >
                {t("row.viewHistory")}
              </button>
              <button
                type="button"
                onClick={onAttemptAgain ?? onAttempt}
                className="body-medium !font-semibold text-brand underline underline-offset-2 cursor-pointer"
              >
                {t("row.attemptAgain")}
              </button>
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
