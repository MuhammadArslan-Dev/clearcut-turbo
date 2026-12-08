"use client";

import { useTranslations } from "next-intl";
import Image from "next/image";
import { CheckCircle2, Eye, Play, RefreshCw, Target } from "lucide-react";
import { Card } from "@clearcut/ui/card";
import { Button } from "@clearcut/ui/button";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import DateBadge from "./DateBadge";
import { scoreTier, tierSurface } from "@/components/ui/ScoreRing";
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

// Button sizing shared by the card's CTAs: two equal ~38px columns on phones,
// fixed ~180px x 44px pills inline on the right from md.
const CTA = "min-h-[38px] px-3 py-1 text-sm leading-[1.5] md:min-h-[44px] md:w-[180px] md:px-4 md:py-2";
// Button icons: 16px on phones, 18px from md.
const CTA_ICON = "h-4 w-4 md:h-[18px] md:w-[18px]";

/**
 * The rich "Today's Test" card on the Daily Tests list (approved design): a
 * light tier-tinted gradient (blue before the first attempt; pink / amber /
 * mint by score after), a calendar date badge, a "TODAY'S TEST" eyebrow, the
 * result (score + colour-coded bar + Done) and the clipboard illustration, and
 * the actions inline on the right (desktop) or as two equal columns (phone).
 * Visual only — handlers/navigation are the caller's.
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
  const surface = tierSurface(attempted ? tier.key : null);
  const accent = attempted ? tier.color : "var(--color-brand)";

  // Small chip at every width (calm beside the title).
  const doneChip = (
    <StatusChip label={t("row.done")} variant="soft" tone="success" size="sm" iconLeft={<CheckCircle2 size={12} />} />
  );
  const scoredText = attempted
    ? t.rich("list.scored", {
        score: best!.score,
        total: best!.total_questions,
        percent: pct,
        v: (chunks) => (
          <span className="!font-bold" style={{ color: tier.color }}>
            {chunks}
          </span>
        ),
      })
    : null;

  const actions = attempted ? (
    <>
      <Button variant="outlined" color="primary" size="lg" rounded="50px" leftIcon={<Eye size={18} className={CTA_ICON} />} onClick={onViewResult} className={`${CTA} !bg-white`}>
        {t("row.viewResult")}
      </Button>
      <Button variant="solid" color="primary" size="lg" rounded="50px" leftIcon={<RefreshCw size={18} className={CTA_ICON} />} onClick={onAttemptAgain} className={CTA}>
        {t("row.attemptAgain")}
      </Button>
    </>
  ) : (
    <Button variant="solid" color="primary" size="lg" rounded="50px" leftIcon={<Play size={18} className={CTA_ICON} />} onClick={onStart} className={`${CTA} col-span-2`}>
      {test.in_progress ? t("row.resume") : t("row.start")}
    </Button>
  );

  return (
    <Card
      bgcolor="white"
      bordercolor={surface.borderColor}
      padding="12px"
      borderRadius={16}
      className="!h-auto md:!rounded-2xl md:!p-5"
      style={{ backgroundImage: surface.backgroundImage }}
    >
      <div className="flex items-center gap-3 md:gap-4">
        <DateBadge date={test.test_date} size="lg" />
        <span className="w-px shrink-0 self-stretch bg-surface-gray-muted/20" aria-hidden="true" />

        <div className="relative min-w-0 flex-1">
          {/* Phone: clipboard sits on the right under the Done chip. */}
          <Image
            src="/images/daily-test/clipboard-192.webp"
            alt=""
            width={64}
            height={64}
            aria-hidden="true"
            priority
            unoptimized
            className="pointer-events-none absolute right-0 top-6 h-10 w-10 object-contain md:hidden"
          />

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Target size={16} style={{ color: accent }} />
              <span className="body-small !font-bold uppercase tracking-wider text-surface-gray-muted">{title}</span>
            </div>
            {attempted && <span className="md:hidden">{doneChip}</span>}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-3 pr-11 md:gap-2 md:pr-0">
            <h3 className="!font-bold text-surface-gray-normal">
              <span className="heading-small block md:hidden">{title}</span>
              <span className="heading-medium hidden md:inline">{title}</span>
            </h3>
            {attempted && <span className="hidden md:inline-flex">{doneChip}</span>}
          </div>

          {attempted ? (
            <>
              {/* Phone (compact) */}
              <p className="mt-1 inline-flex rounded-lg bg-white/60 px-2 py-0.5 pr-2.5 body-medium !font-medium text-surface-gray-normal md:hidden">
                <span>{scoredText}</span>
              </p>
              {/* Desktop (calmer) */}
              <p className="mt-1 hidden rounded-lg bg-white/60 px-2 py-0.5 body-medium !font-medium text-surface-gray-normal md:inline-flex">
                <span>{scoredText}</span>
              </p>
              <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full md:max-w-[320px]">
                <span className="absolute inset-0 rounded-full bg-surface-gray-muted/15" aria-hidden="true" />
                <span
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${pct}%`, backgroundImage: `linear-gradient(90deg, ${tier.color}, ${tier.colorEnd})` }}
                  aria-hidden="true"
                />
              </div>
            </>
          ) : (
            <p className="body-medium mt-0.5 pr-11 text-surface-gray-muted md:mt-1 md:pr-0">{t("widget.subtitle")}</p>
          )}
        </div>

        {/* Desktop: clipboard over the inline actions, on the right. */}
        <span className="hidden w-px shrink-0 self-stretch bg-surface-gray-muted/20 md:block" aria-hidden="true" />
        <div className="hidden shrink-0 flex-col items-end gap-2 md:flex">
          <Image
            src="/images/daily-test/clipboard-192.webp"
            alt=""
            width={72}
            height={72}
            aria-hidden="true"
            priority
            unoptimized
            className="pointer-events-none -mt-1 h-[72px] w-[72px] object-contain"
          />
          <div className="flex gap-3">{actions}</div>
        </div>
      </div>

      {/* Phone: actions as two equal columns under the content. */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 md:hidden">{actions}</div>
    </Card>
  );
}
