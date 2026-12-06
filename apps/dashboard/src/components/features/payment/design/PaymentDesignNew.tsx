"use client";

// Phase 140 — the "new_design" arm of the payment page A/B test (GrowthBook `dash_all_payment_design_202612`).
// Presentational: prices, plan switching, checkout, autopay fallback, UPI waiting, the continue-free sheet and every
// analytics / Meta call stay in /payment/initiated (shared with the current design) and come in as props.
// The score numbers are the Cutoff Meter's own (`meterReading`, same as the My Courses card) — nothing is recalculated.
import { useEffect, useMemo, type ReactNode } from "react";
import Image from "next/image";
import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, PlayCircle } from "lucide-react";
import { Card } from "@clearcut/ui/card";
import Skeleton from "@clearcut/ui/skeleton";
import { Meter } from "@clearcut/motion/meters/meter";
import ShimmerButton from "@/components/ui/button/shimmer-button";
import { ArrowIcon, GraduationCapIcon, LockIcon, WhatsappIcon } from "@/components/ui/icons";
import PlanCard from "@/components/features/payment/PlanCard";
import ReferralInviteStrip from "@/components/features/payment/ReferralInviteStrip";
import { useProgressCapabilities } from "@/components/features/preparation/hooks/useProgressCapabilities";
import { cachedCourseMeter, useCoursesCutoffMeter } from "@/hooks/course/useCoursesCutoffMeter";
import type { CutoffMeterSummary } from "@/lib/dashboard/cutoffMeter";
import { daysToExam } from "@/lib/dashboard/courseCardMeta";
import { meterReading } from "@/lib/dashboard/meterReading";
import type { PaymentType } from "@/lib/payment/payment";
import {
  NEW_DESIGN_STRIKE_1MONTH_PRICE,
  NEW_DESIGN_STRIKE_1YEAR_PRICE,
  NEW_DESIGN_STRIKE_AUTOPAY_PRICE,
} from "@/lib/payment/examPriceOverrides";
import { countdownDays, examHasVideoLessons, meterState, shortLevelLabel, type MeterState } from "@/lib/payment/paymentDesign";

/** Same freshness the Learn page's meter query uses: a cached reading younger than this is shown without a request. */
const CACHED_METER_FRESH_MS = 5 * 60 * 1000;

export interface PaymentDesignNewProps {
  /** Enrollment group_code (`?exam_id=`): the Cutoff Meter is keyed by it. */
  courseId: string;
  examShortName: string;
  examLogo: string;
  /** `exam.metadata` (exam_date) for "HTET Exam in 25 days". */
  examMetadata: unknown;
  /** The current design's source-based headline, used when there is no (future) exam date. */
  fallbackHeadline: string;
  /** Root level names, already localised ("Level 1 (PRT)", "Paper 1"). */
  levelNames: string[];
  levelsLoading: boolean;
  prices: { onetime: number; autopay: number; year: number };
  selected: PaymentType;
  onSelect: (variant: PaymentType) => void;
  selectedPrice: number;
  onPay: () => void;
  paying: boolean;
  payError: string | null;
  onBack: () => void;
  onContinueFree: () => void;
  helpUrl: string;
  /** Reports the meter bucket for the payment events (`meter_state`). */
  onMeterState: (state: MeterState) => void;
  /** The page's sheets (autopay fallback, UPI waiting, continue free): rendered as in the current design. */
  sheets: ReactNode;
  /**
   * Phase 163: the invite offer. `prices` are then already discounted; the cards show the list price struck
   * through with that plan's own "−₹X" and the autopay line says "first month ₹X, then ₹Y". Omitted = unchanged.
   * `sameForAll` false = the admin set a different price per plan (the strip then says "special price").
   */
  referral?: {
    referrerFirstName: string | null;
    discountRupees: number;
    sameForAll?: boolean;
    listPrices: { onetime: number; autopay: number; year: number };
  };
}

type ScoreCardState =
  | { kind: "loading" }
  | { kind: "meter"; meter: CutoffMeterSummary }
  | { kind: "fallback" };

/** Meter for this course: the Learn page's cached batch when fresh (no request), else one request; nothing while the meter is off. */
function usePaymentMeter(courseId: string): { card: ScoreCardState; state: MeterState } {
  const queryClient = useQueryClient();
  const { caps, ready: capsReady } = useProgressCapabilities();
  const meterOn = capsReady ? caps.cutoff_meter : undefined;
  // Read once per course: the cache is only a head start, the query below keeps it current.
  const cached = useMemo(() => cachedCourseMeter(queryClient, courseId), [queryClient, courseId]);
  const cachedFresh = !!cached && Date.now() - cached.updatedAt < CACHED_METER_FRESH_MS;
  const query = useCoursesCutoffMeter([courseId], meterOn === true && !cachedFresh);
  const meter = meterOn ? (query.data?.[courseId] ?? cached?.meter) : undefined;

  let card: ScoreCardState;
  if (meterOn === undefined) card = { kind: "loading" };
  else if (!meterOn) card = { kind: "fallback" };
  else if (meter) card = { kind: "meter", meter };
  else if (query.isLoading) card = { kind: "loading" };
  else card = { kind: "fallback" }; // error, or the course is not in the answer
  return { card, state: card.kind === "loading" ? "unknown" : meterState(meterOn, meter) };
}

function ScoreCard({ card, examShortName, examLogo }: { card: ScoreCardState; examShortName: string; examLogo: string }) {
  const t = useTranslations("payment.design");
  const courseT = useTranslations("myCourses");
  const modalT = useTranslations("modals.unlockFullAccessModal");
  const locale = useLocale();

  const logo = (
    <Image
      src={examLogo}
      alt={examShortName || "Course logo"}
      width={48}
      height={48}
      className="h-12 w-12 shrink-0 rounded-full object-cover"
      priority
    />
  );

  // One footprint for every state (min-height), so a skeleton -> card or -> fallback swap does not move the plans.
  const shell = (children: ReactNode) => (
    <Card bgcolor="white" padding="16px" borderRadius={12} className="!h-auto min-h-[164px] lg:!border-transparent lg:!p-5">
      {children}
    </Card>
  );

  if (card.kind === "loading") {
    return shell(
      <div className="flex flex-col gap-4" aria-hidden="true">
        <div className="flex items-center gap-3">
          <Skeleton variant="circular" width={48} height={48} />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton variant="text" width={130} height={16} />
            <Skeleton variant="text" width={90} height={28} />
          </div>
          <Skeleton variant="rectangular" width={96} height={24} borderRadius={999} />
        </div>
        <div className="pt-6">
          <Skeleton variant="rectangular" height={18} borderRadius={999} />
        </div>
        <Skeleton variant="text" width="100%" height={12} />
      </div>,
    );
  }

  if (card.kind === "fallback") {
    // Meter off, failed or no reading for this course: the exam identity, like the current design's card.
    return shell(
      <div className="flex h-full min-h-[132px] items-center gap-3">
        {logo}
        <div className="min-w-0">
          <p className="heading-large !font-semibold text-surface-gray-normal">{`${examShortName} Exam`}</p>
          <p className="body-small text-surface-gray-muted">{modalT("subtitle", { exam: `${examShortName} Exam` })}</p>
        </div>
      </div>,
    );
  }

  const r = meterReading(card.meter);
  const chip = r.locked
    ? { text: t("notScoredYet"), cls: "bg-[var(--color-primary-subtle)] text-brand-dark" }
    : r.marksToGo > 0
      ? { text: t("marksToGo", { marks: r.marksToGo }), cls: "bg-[var(--color-primary-subtle)] text-brand-dark" }
      : r.marksAbove > 0
        ? { text: t("aboveCutoff", { marks: r.marksAbove }), cls: "bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]" }
        : { text: t("atCutoff"), cls: "bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]" };
  // Only the never-tested hint (user, 2026-12-01): it is the one explanation of the "?". No cooling / early-estimate /
  // range line under the meter — the approved mockup has none.
  const note = r.locked ? courseT("meterUnlock", { count: r.toUnlock }) : null;

  return shell(
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        {logo}
        <div className="min-w-0 flex-1 border-l border-[var(--color-primary-subtle)] pl-3">
          <p className="body-small !font-medium text-surface-gray-muted">{t("predictedScore")}</p>
          {/* Score and chip share a row; on a narrow phone (or a long hi/mr chip) the chip wraps under the score. */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p className="heading-xlarge !font-bold whitespace-nowrap text-surface-gray-normal">
              {r.locked ? "?" : r.value} / {r.max}
            </p>
            <span className={clsx("rounded-full px-3 py-1 body-small !font-semibold whitespace-nowrap", chip.cls)}>
              {chip.text}
            </span>
          </div>
        </div>
      </div>
      {/* The Cutoff Meter bar (approved artwork) with only the payment card's opt-in props: no number/pill row, no
          mascot, no lock, colours kept while locked/cooling, blue needle at the score (none while locked). */}
      <div className="px-1 pb-1">
        <Meter
          variant="bar"
          fluid
          lang={locale === "en" ? "en" : "hi"}
          scale={{ max: r.max, cutoff: r.pass }}
          locked={r.locked}
          value={r.locked ? undefined : r.value}
          band={0}
          cooling={r.cooling}
          cutoffLabel={courseT("meterCutoff", { pass: r.pass })}
          hideCoolChip
          hideHeader
          hideRider
          hideLock
          keepColours
          needle={r.locked ? undefined : { label: t("youTag", { score: r.value }) }}
        />
      </div>
      {note && <p className="body-small text-center text-surface-gray-muted">{note}</p>}
    </div>,
  );
}

export default function PaymentDesignNew({
  courseId,
  examShortName,
  examLogo,
  examMetadata,
  fallbackHeadline,
  levelNames,
  levelsLoading,
  prices,
  selected,
  onSelect,
  selectedPrice,
  onPay,
  paying,
  payError,
  onBack,
  onContinueFree,
  helpUrl,
  onMeterState,
  sheets,
  referral,
}: PaymentDesignNewProps) {
  const referralT = useTranslations("payment.referral");
  const strike = (key: "onetime" | "autopay" | "year", promo: number) =>
    referral && prices[key] < referral.listPrices[key]
      ? {
          strikePrice: `₹${referral.listPrices[key]}`,
          discountTag: referralT("discountTag", { amount: Math.round((referral.listPrices[key] - prices[key]) * 100) / 100 }),
        }
      : { strikePrice: `₹${promo}` };
  const t = useTranslations("payment.design");
  const modalT = useTranslations("modals.unlockFullAccessModal");
  const checkoutT = useTranslations("payment.checkout");
  const { card, state } = usePaymentMeter(courseId);

  useEffect(() => {
    onMeterState(state);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Countdown only 0-90 days ahead (COUNTDOWN_MAX_DAYS); otherwise the existing source-based headline.
  const days = countdownDays(daysToExam(examMetadata));
  const headline =
    days === 0
      ? t("headlineToday", { exam: examShortName })
      : days != null
        ? t("headlineDays", { exam: examShortName, days })
        : fallbackHeadline;

  const shortLevels = levelNames.map(shortLevelLabel).filter(Boolean);
  const levelsLine =
    shortLevels.length > 1
      ? t("getLevels", { levels: shortLevels.join(", ") })
      : shortLevels.length === 1
        ? t("getLevelSingle", { level: levelNames[0] })
        : null;

  const benefits: { key: string; text: ReactNode; icon: ReactNode }[] = [
    { key: "tests", text: t("getTests"), icon: <FileText size={20} color="var(--color-brand)" aria-hidden="true" /> },
    {
      key: "videos",
      text: examHasVideoLessons(examShortName) ? t("getVideos") : t("getNotes"),
      icon: <PlayCircle size={20} color="var(--color-brand)" aria-hidden="true" />,
    },
    {
      key: "levels",
      // Keeps its row while the levels load, so the list does not grow afterwards.
      text: levelsLoading ? <Skeleton variant="text" width={150} height={18} /> : levelsLine,
      icon: <GraduationCapIcon size={20} color="var(--color-brand)" />,
    },
  ].filter((b) => b.text);

  return (
    <div className="min-h-dvh w-full bg-[var(--color-background-gray-subtle)] lg:flex lg:flex-col lg:justify-center lg:py-8">
      <div className="flex min-h-dvh w-full flex-col lg:mx-auto lg:grid lg:min-h-0 lg:max-w-[980px] lg:grid-cols-2 lg:grid-rows-[auto_auto_auto] lg:items-stretch lg:gap-x-6 lg:px-4">
        {/* Headline (across both columns on desktop). */}
        <div className="flex w-full items-center gap-2 px-2 pt-3 lg:col-span-2 lg:px-0 lg:pt-0 lg:pb-8">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center lg:hidden"
            aria-label={t("back")}
          >
            <ArrowIcon />
          </button>
          {/* Centred (user, 2026-12-01). On phones a same-width spacer on the right balances the back arrow, so the
              title is optically centred on the screen and a long one wraps centred without touching the arrow. */}
          <h1 className="min-w-0 flex-1 text-center heading-large !font-bold text-surface-gray-normal lg:heading-xlarge">
            {headline}
          </h1>
          <span className="h-10 w-10 shrink-0 lg:hidden" aria-hidden="true" />
        </div>

        {/* Left: score card + what you get. */}
        <div className="flex w-full flex-col gap-3 px-4 pt-2 lg:col-start-1 lg:row-span-2 lg:row-start-2 lg:gap-5 lg:p-0">
          <ScoreCard card={card} examShortName={examShortName} examLogo={examLogo} />
          <Card
            bgcolor="white"
            padding="16px"
            borderRadius={12}
            // Desktop: same card style as the right panel (no grey border, 20px padding) and it stretches so both
            // columns end together; the rows spread evenly over the extra height. Phones unchanged.
            className="!h-auto !min-h-0 lg:flex lg:flex-1 lg:flex-col lg:!border-transparent lg:!p-5"
          >
            <p className="heading-medium !font-semibold text-surface-gray-normal lg:heading-large">{t("whatYouGet")}</p>
            <ul className="mt-2.5 flex flex-col gap-2.5 lg:mt-4 lg:flex-1 lg:justify-evenly lg:gap-3">
              {benefits.map((b) => (
                <li key={b.key} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-subtle)] lg:h-11 lg:w-11 lg:rounded-xl">
                    {b.icon}
                  </span>
                  <span className="body-medium !font-medium text-surface-gray-normal lg:body-large">{b.text}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {/* Right: plans. */}
        <div className="w-full px-4 pt-4 pb-4 lg:col-start-2 lg:row-start-2 lg:p-0">
          <div className="flex flex-col gap-3 lg:h-full lg:rounded-t-xl lg:bg-white lg:p-5 lg:pb-3">
            <p className="heading-large !font-bold text-surface-gray-normal">{modalT("choosePlan")}</p>
            {referral && (
              <ReferralInviteStrip
                referrerFirstName={referral.referrerFirstName}
                discountRupees={referral.discountRupees}
                sameForAll={referral.sameForAll}
              />
            )}
            <div className="flex flex-col gap-2.5" role="radiogroup" aria-label={modalT("choosePlan")}>
              <PlanCard
                separator="-"
                durationLabel={t("plan1Month")}
                price={`₹${prices.onetime}`}
                {...strike("onetime", NEW_DESIGN_STRIKE_1MONTH_PRICE)}
                subtitle={t("sub1Month")}
                selected={selected === "1month-onetime"}
                onSelect={() => onSelect("1month-onetime")}
              />
              <PlanCard
                separator="-"
                durationLabel={t("planAutopay")}
                price={`₹${prices.autopay}`}
                {...strike("autopay", NEW_DESIGN_STRIKE_AUTOPAY_PRICE)}
                subtitle={
                  referral && prices.autopay < referral.listPrices.autopay
                    ? referralT("autopayFirstMonth", { first: prices.autopay, price: referral.listPrices.autopay })
                    : t("subAutopay", { price: `₹${prices.autopay}` })
                }
                badge={{ label: t("recommended"), placement: "ribbon", tone: "info" }}
                selected={selected === "1month"}
                onSelect={() => onSelect("1month")}
              />
              <PlanCard
                separator="-"
                durationLabel={t("plan12Months")}
                price={`₹${prices.year}`}
                {...strike("year", NEW_DESIGN_STRIKE_1YEAR_PRICE)}
                subtitle={t("sub12Months")}
                selected={selected === "1year"}
                onSelect={() => onSelect("1year")}
              />
            </div>
          </div>
        </div>

        {/* Footer: pinned to the bottom on phones (as in the current design), the bottom of the plan card on desktop. */}
        <div className="sticky bottom-0 z-10 mt-auto w-full border-t border-[var(--color-primary-subtle)] bg-white px-3 pt-3 pb-2 lg:border-t-0 lg:static lg:col-start-2 lg:row-start-3 lg:mt-0 lg:rounded-b-xl lg:px-5 lg:pt-2 lg:pb-5">
          <div className="mx-auto flex w-full max-w-[400px] flex-col items-center gap-1">
            <div className="w-full">
              <ShimmerButton
                onClick={onPay}
                size="lg"
                loading={paying}
                iconPosition="right"
                icon={<LockIcon variant="without-key" size={16} color="white" />}
                text={modalT("ctaPrice", { price: `₹${selectedPrice}` })}
              />
            </div>
            {paying && (
              <p className="body-small text-surface-gray-muted" aria-live="polite">
                {checkoutT("opening")}
              </p>
            )}
            {payError && (
              <p className="body-small max-w-[400px] text-center text-[var(--color-danger)]" role="alert">
                {payError}
              </p>
            )}
            {/* Tappable like the current design's line (students tap it): opens the same checkout. */}
            <button
              type="button"
              onClick={onPay}
              className="flex cursor-pointer items-center gap-1.5 body-small text-surface-gray-muted"
            >
              <LockIcon size={16} color="var(--color-surface-gray-muted)" />
              <span>
                {modalT("paymentInfo")} · {modalT("paymentMethods")}
              </span>
            </button>
            <a
              href={helpUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 py-1 body-small !font-semibold text-brand-dark"
            >
              <WhatsappIcon size={18} color="var(--color-success-strong)" />
              {t("needHelp")}
            </a>
            <button
              type="button"
              onClick={onContinueFree}
              className="cursor-pointer px-3 py-1 body-medium text-surface-gray-muted underline underline-offset-4"
            >
              {modalT("continueFree")}
            </button>
          </div>
          {sheets}
        </div>
      </div>
    </div>
  );
}
