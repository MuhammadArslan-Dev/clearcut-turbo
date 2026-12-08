"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { CheckCircle2, Eye, Play, RefreshCw, Target } from "lucide-react";
import { Card } from "@clearcut/ui/card";
import { Button } from "@clearcut/ui/button";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import DateBadge from "./DateBadge";
import { scoreTier } from "@/components/ui/ScoreRing";
import { DailyTestHistoryItem } from "@/lib/api/dailyTests";

export interface DailyTestTodayCardProps {
  test: DailyTestHistoryItem;
  /** "Today's Test". */
  title: string;
  /** Start / resume the test (available state). */
  onStart: () => void;
  /** Open the attempt history / result (attempted state). */
  onViewResult: () => void;
  /** Start a fresh attempt of the same test (attempted state). */
  onAttemptAgain: () => void;
}

/**
 * The rich "Today's Test" card on the Daily Tests list, matching the approved
 * design: a tier-tinted card (blue when not yet attempted; red/amber/green once
 * scored) with a calendar date-badge, a "TODAY'S TEST" eyebrow, the result
 * (score + colour-coded bar + Done) and the clipboard illustration, then one or
 * two clear actions. Visual only — handlers/navigation are the caller's.
 */
export default function DailyTestTodayCard({
  test,
  title,
  onStart,
  onViewResult,
  onAttemptAgain,
}: DailyTestTodayCardProps) {
  const t = useTranslations("DailyTests");

  const best = test.best_score;
  const hasBest = !!best && best.total_questions > 0;
  const attempted = test.attempted && hasBest;
  const pct = hasBest ? Math.round((best!.score / best!.total_questions) * 100) : 0;
  const tier = scoreTier(pct);

  // Card tint follows the score tier once attempted; a calm brand tint otherwise.
  const tintBg = attempted
    ? tier.key === "strong"
      ? "var(--color-success-bg-soft)"
      : tier.key === "normal"
        ? "var(--color-warning-bg-soft)"
        : "var(--color-danger-bg-soft)"
    : "var(--color-primary-soft)";
  const accent = attempted ? tier.color : "var(--color-brand)";

  return (
    <Card bgcolor={tintBg} bordercolor={accent} borderwidth={1} padding="20px" borderRadius={16} className="!h-auto">
      <div className="flex items-stretch gap-4">
        <DateBadge date={test.test_date} size="lg" />
        {/* Thin divider between the badge and the content. */}
        <span className="w-px shrink-0 self-stretch bg-surface-gray-muted/20" aria-hidden="true" />

        <div className="relative min-w-0 flex-1">
          {/* Clipboard illustration, top-right (decorative). */}
          <Image
            src="/images/daily-test/clipboard.webp"
            alt=""
            width={72}
            height={72}
            aria-hidden="true"
            className="pointer-events-none absolute -top-1 right-0 h-12 w-12 object-contain sm:h-14 sm:w-14 lg:h-16 lg:w-16"
          />

          <div className="flex items-center gap-1.5" style={{ color: accent }}>
            <Target size={14} />
            <span className="body-xsmall !font-bold uppercase tracking-wide">{title}</span>
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-2 pr-14 sm:pr-16">
            <h3 className="heading-medium !font-bold text-surface-gray-normal">{title}</h3>
            {attempted && (
              <StatusChip label={t("row.done")} variant="soft" tone="success" iconLeft={<CheckCircle2 size={12} />} />
            )}
          </div>

          {attempted ? (
            <>
              <p className="body-medium mt-1 text-surface-gray-muted">
                {t.rich("list.scored", {
                  score: best!.score,
                  total: best!.total_questions,
                  percent: pct,
                  v: (chunks) => (
                    <span className="!font-bold" style={{ color: tier.color }}>
                      {chunks}
                    </span>
                  ),
                })}
              </p>
              <div className="relative mt-2 h-2 w-full max-w-[340px] overflow-hidden rounded-full">
                <span className="absolute inset-0 rounded-full" style={{ backgroundColor: tier.color, opacity: 0.18 }} aria-hidden="true" />
                <span
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: tier.color }}
                  aria-hidden="true"
                />
              </div>
            </>
          ) : (
            <p className="body-medium mt-1 text-surface-gray-muted">{t("widget.subtitle")}</p>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        {attempted ? (
          <>
            <Button
              variant="outlined"
              color="primary"
              size="lg"
              rounded="50px"
              leftIcon={<Eye size={18} />}
              onClick={onViewResult}
              className="flex-1 !bg-white"
            >
              {t("row.viewResult")}
            </Button>
            <Button
              variant="solid"
              color="primary"
              size="lg"
              rounded="50px"
              leftIcon={<RefreshCw size={18} />}
              onClick={onAttemptAgain}
              className="flex-1"
            >
              {t("row.attemptAgain")}
            </Button>
          </>
        ) : (
          <Button
            variant="solid"
            color="primary"
            size="lg"
            rounded="50px"
            leftIcon={<Play size={18} />}
            onClick={onStart}
            className="w-full sm:w-auto"
          >
            {test.in_progress ? t("row.resume") : t("row.start")}
          </Button>
        )}
      </div>
    </Card>
  );
}
