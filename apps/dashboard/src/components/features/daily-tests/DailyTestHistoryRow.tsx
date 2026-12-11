"use client";

import { useTranslations } from "next-intl";
import { CheckCircle2, Play } from "lucide-react";
import { Card } from "@clearcut/ui/card";
import ActionButton from "./ActionButton";
import { Link } from "@/i18n/navigation";
import { useLinkPrefetch } from "@/hooks/useAllowPrefetch";
import { LockIcon } from "@/components/ui/icons";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import DateBadge from "./DateBadge";
import { DailyTestHistoryItem } from "@/lib/api/dailyTests";

export interface DailyTestHistoryRowProps {
  test: DailyTestHistoryItem;
  title: string;
  onAttempt: () => void;
  /** Phase 169: link targets (a link when set; `onX` then only runs the side effect). No `attemptHref` on an available row never happens; locked rows have none. */
  attemptHref?: string;
  viewHistoryHref?: string;
  attemptAgainHref?: string;
  /** Attempted rows: open this test's Attempt History. */
  onViewHistory?: () => void;
  /** Attempted rows: start another attempt of the same test. */
  onAttemptAgain?: () => void;
}

// Three real states a row can be in (`locked` on the backend already implies
// `!attempted`): locked (unpaid past test), attempted (has a completed
// attempt), or available (can be started/resumed).
type RowStatus = "locked" | "attempted" | "available";

/**
 * A clean "previous test" row on the Daily Tests list, matching the approved
 * design: a soft-blue date badge, the test title, a status chip, and ONE clear
 * action. "Today's Test" is rendered separately by `DailyTestTodayCard`.
 */
export default function DailyTestHistoryRow({
  test,
  title,
  onAttempt,
  attemptHref,
  viewHistoryHref,
  attemptAgainHref,
  onViewHistory,
  onAttemptAgain,
}: DailyTestHistoryRowProps) {
  const t = useTranslations("DailyTests");
  const linkPrefetch = useLinkPrefetch();

  const status: RowStatus = test.locked ? "locked" : test.attempted ? "attempted" : "available";
  const best = test.best_score;
  const hasBest = !!best && best.total_questions > 0;

  return (
    <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="8px 12px" borderRadius={8} className="!h-auto md:!rounded-lg md:!p-4">
      <div className="flex flex-row items-center gap-3 md:h-full md:flex-col md:items-stretch md:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3 md:flex-none md:gap-4">
          <DateBadge date={test.test_date} size="md" />
          {/* Thin divider, as in the design. */}
          <span className="h-10 w-px shrink-0 bg-surface-gray-muted/20" aria-hidden="true" />

          <div className="min-w-0 flex-1 md:block">
            <p className="heading-medium !font-bold truncate text-surface-gray-normal">
              <span className="body-medium block truncate !font-bold md:hidden">{title}</span>
              <span className="body-large hidden !font-semibold md:inline">{title}</span>
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 md:mt-1.5">
              {status === "locked" && (
                <StatusChip label={t("row.locked")} variant="soft" tone="neutral" size="sm" iconLeft={<LockIcon size={14} />} />
              )}
              {status === "attempted" && (
                <>
                  <StatusChip label={t("row.done")} variant="soft" tone="success" size="sm" iconLeft={<CheckCircle2 size={14} />} />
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
                  size="sm"
                />
              )}
            </div>
          </div>
        </div>

        {/* One clear action per state */}
        <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-5 md:mt-auto md:w-full md:justify-between md:border-t md:border-[var(--color-border-gray-subtle)] md:pt-3">
          {status === "available" && (
            <ActionButton
              variant="outlined"
              color="primary"
              size="md"
              rounded="10px"
              className="!bg-white md:!w-full"
              leftIcon={<Play size={16} />}
              href={attemptHref}
              onClick={onAttempt}
            >
              {test.in_progress ? t("row.resume") : t("row.start")}
            </ActionButton>
          )}

          {status === "locked" && (
            <button
              type="button"
              onClick={onAttempt}
              className="heading-small !font-bold text-brand underline underline-offset-4 cursor-pointer"
            >
              <span className="body-medium block !font-bold md:hidden">{t("row.unlock")}</span>
              <span className="body-medium hidden !font-bold md:inline">{t("row.unlock")}</span>
            </button>
          )}

          {status === "attempted" && (
            <>
              {viewHistoryHref ? (
                <Link
                  href={viewHistoryHref}
                  prefetch={linkPrefetch}
                  onClick={() => (onViewHistory ?? onAttempt)()}
                  className="body-small text-surface-gray-muted hover:text-surface-gray-normal cursor-pointer"
                >
                  {t("row.viewResult")}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onViewHistory ?? onAttempt}
                  className="body-small text-surface-gray-muted hover:text-surface-gray-normal cursor-pointer"
                >
                  {t("row.viewResult")}
                </button>
              )}
              {attemptAgainHref ? (
                <Link
                  href={attemptAgainHref}
                  prefetch={linkPrefetch}
                  onClick={() => (onAttemptAgain ?? onAttempt)()}
                  className="body-medium !font-semibold text-brand underline underline-offset-2 cursor-pointer"
                >
                  {t("row.attemptAgain")}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={onAttemptAgain ?? onAttempt}
                  className="body-medium !font-semibold text-brand underline underline-offset-2 cursor-pointer"
                >
                  {t("row.attemptAgain")}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </Card>
  );
}
