"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Gift, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/providers/AuthProvider";
import { claimAsk, markProgramOff, recentZoneUp, type AskPlace } from "@/lib/referral/askState";
import { canShowMoment, claimMoment } from "@/lib/referral/momentState";
import type { Moment } from "@/lib/referral/moments";
import { momentsOnFromValue, REFERRAL_MOMENTS_CONTROL, REFERRAL_MOMENTS_FLAG } from "@/lib/referral/momentsValue";
import { useExperimentValue } from "@/lib/experiments";
import type { ReferralSummary } from "@/lib/api/referral";
import { ShareButtons } from "./InvitePanel";
import { useReferralSummary } from "./hooks/useReferral";
import { friendOfferAmount } from "@/lib/payment/referralPrice";
import { trackEvent } from "@/lib/analytics/browser";
import type { ReferralSlot } from "./hooks/useReferralSlot";

/**
 * Phase 163 (R9): the referral asks — design 1A (Learn, under Today's Free
 * Test, closable), 1C (Learn after a Cutoff Meter zone up: "Study with a
 * friend"), 1B (payment success, not closable). A normal card in the brand
 * colours (D9: no violet). Frequency rules in lib/referral/askState.ts; the
 * summary is only fetched once the ask may show, and never while the program
 * is off (24 h).
 *
 * Phase 162-3: a `moment` (a win: exam passed, new best score, 7 / 30 day streak) changes the Learn banner's wording, or
 * (place "result") shows a card under a finished test. Only for learners in the GrowthBook variant: the flag is read
 * in MomentVariant, which mounts only when the ask is really about to show, so the exposure counts those learners and
 * nobody else. Control = exactly the asks that existed before. Rules: lib/referral/moments.ts.
 */
/** Banner artwork (client-approved 2026-12-06, ChatGPT illustration, 288px WebP). */
const BANNER_ART: string | null = "/images/referral/refer-students.webp";

const MOMENT_COPY: Record<Moment, "momentExamPassed" | "momentBestScore" | "momentStreak7" | "momentStreak30"> = {
  exam_passed: "momentExamPassed",
  best_score: "momentBestScore",
  streak_7: "momentStreak7",
  streak_30: "momentStreak30",
};

type Variant = "learn" | "zone" | "payment";

export default function ReferralAsk({
  place,
  slot,
  moment,
}: {
  place: AskPlace;
  /** Learn only: where the page put the banner (sent with the Viewed / Tapped events). null = the page is still
   *  working it out, render nothing yet; undefined = not slotted (no events). */
  slot?: ReferralSlot | null;
  /** The win this ask is about (Learn: streak; result: passed / best score). Needs the GrowthBook variant to show. */
  moment?: Moment | null;
}) {
  const { user } = useAuth();
  const uid = user?.uuid ? String(user.uuid) : null;
  const isResult = place === "result";

  // Decided on the client after mount (localStorage), so server and first client render agree.
  const [eligible, setEligible] = useState(false);
  const [variant, setVariant] = useState<Variant>(place === "payment" ? "payment" : "learn");
  useEffect(() => {
    if (!uid || place === "result") return;
    setEligible(claimAsk(uid, place));
    if (place === "learn" && recentZoneUp()) setVariant("zone");
  }, [uid, place]);

  // Moment asks: allowed by the weekly rest / milestone memory. Decided once per (learner, moment): claiming it later
  // does not flip this back, so the wording cannot change under the learner's eyes.
  const [momentOk, setMomentOk] = useState(false);
  useEffect(() => {
    setMomentOk(!!uid && !!moment && canShowMoment(uid, moment));
  }, [uid, moment]);

  const mayShow = isResult ? momentOk : eligible;
  const { data: summary } = useReferralSummary({ enabled: mayShow });

  useEffect(() => {
    if (uid && summary && !summary.is_active) markProgramOff(uid);
  }, [uid, summary]);

  const shown = slot !== null && mayShow && !!summary && summary.is_active;
  if (!shown || !summary) return null;

  const props = { place, slot, summary, variant, uid };
  if (moment && momentOk) return <MomentVariant {...props} moment={moment} />;
  return <AskCard {...props} moment={null} />;
}

type CardProps = {
  place: AskPlace;
  slot?: ReferralSlot | null;
  summary: ReferralSummary;
  variant: Variant;
  uid: string | null;
};

/** Reads the GrowthBook flag. Control: today's Learn banner, nothing on a result screen. */
function MomentVariant(props: CardProps & { moment: Moment }) {
  const { value, ready } = useExperimentValue<string>(REFERRAL_MOMENTS_FLAG, REFERRAL_MOMENTS_CONTROL);
  if (!ready) {
    // Keep the banner's space while GrowthBook answers (milliseconds), so nothing jumps afterwards.
    return props.place === "learn" ? <div aria-hidden="true" className="invisible min-h-[132px] md:min-h-[150px]" /> : null;
  }
  if (!momentsOnFromValue(value)) return props.place === "result" ? null : <AskCard {...props} moment={null} />;
  return <AskCard {...props} />;
}

export function AskCard({ place, slot, summary, variant, uid, moment }: CardProps & { moment: Moment | null }) {
  const t = useTranslations("Referral");
  const at = useTranslations("Referral.ask");

  const bannerPlace = moment ?? (variant === "zone" ? "meter_zone" : "learn_banner");
  const viewedSent = useRef(false);
  useEffect(() => {
    if (viewedSent.current) return;
    if (place === "payment" || (place === "learn" && !slot)) return;
    viewedSent.current = true;
    trackEvent("Referral Banner Viewed", { place: bannerPlace, ...(slot ? { slot } : {}), user_type: summary.user_type });
  }, [slot, place, bannerPlace, summary.user_type]);

  // The moment counts as asked once it was really shown (this also starts the weekly rest).
  const claimed = useRef(false);
  useEffect(() => {
    if (!moment || !uid || claimed.current) return;
    claimed.current = true;
    claimMoment(uid, moment);
  }, [moment, uid]);

  const { reward_days: days } = summary.offer;
  const offer = friendOfferAmount(summary.offer.friend_offer, summary.offer.friend_discount_rupees);
  const title = moment
    ? at(MOMENT_COPY[moment])
    : variant === "zone"
      ? at("zoneTitle")
      : variant === "payment"
        ? t("heroLine.sub")
        : t(`heroLine.${summary.user_type}`);
  const subKey = moment ? "learnSub" : variant === "zone" ? "zoneSub" : variant === "payment" ? "paymentSub" : "learnSub";
  const sub = offer.kind === "flat" ? at(subKey, { amount: offer.amount, days }) : t(`special.${subKey}`, { days });
  const analyticsPlace = variant === "payment" && !moment ? "payment_success" : bannerPlace;

  // Learn (client 2026-12-06): a banner, no close button; the whole banner opens Refer & earn.
  // How often it shows is still decided by claimAsk (lib/referral/askState.ts).
  if (place === "learn") {
    return (
      <section aria-label={t("title")} className="relative">
        <Link
          href="/dashboard/referral"
          onClick={() => slot && trackEvent("Referral Banner Tapped", { place: bannerPlace, slot, user_type: summary.user_type })}
          className="group relative flex min-h-[132px] items-stretch gap-2 overflow-hidden rounded-md bg-[var(--color-brand-dark)] p-4 pr-2 text-white no-underline md:min-h-[150px] md:p-5 md:pr-4"
        >
          {/* Lighter blue glow behind the picture (approved GPT banner design). */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_88%_55%,var(--color-brand)_0%,transparent_58%)] opacity-70" />
          <div className="relative min-w-0 flex-1 self-center">
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-highlight-yellow-bg)] px-2.5 py-0.5 body-xsmall !font-bold text-[var(--color-highlight-yellow-text)]">
              <Gift size={12} aria-hidden="true" />
              {t("heroPill")}
            </span>
            <p className="mt-1.5 heading-small !font-extrabold leading-snug text-white">{title}</p>
            <p className="mt-0.5 body-small text-white/80">{sub}</p>
            <span className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 body-small !font-bold text-[var(--color-brand-dark)] group-hover:bg-[var(--color-primary-subtle)]">
              {t("inviteFriends")}
              <ChevronRight size={16} aria-hidden="true" />
            </span>
          </div>
          {BANNER_ART ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={BANNER_ART}
              alt=""
              width={144}
              height={144}
              loading="lazy"
              className="relative -mb-4 h-[118px] w-[118px] shrink-0 self-end object-contain md:-mb-5 md:h-[144px] md:w-[144px]"
            />
          ) : (
            <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/10 md:h-20 md:w-20">
              {variant === "zone" ? <Users size={32} /> : <Gift size={32} />}
            </span>
          )}
        </Link>
      </section>
    );
  }

  return (
    <section
      aria-label={t("title")}
      className="relative rounded-md border border-[var(--border-gray-subtle)] bg-white p-3.5 md:p-4"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-brand text-white">
          {variant === "zone" ? <Users size={20} aria-hidden="true" /> : <Gift size={20} aria-hidden="true" />}
        </span>
        <div className="min-w-0">
          <p className="body-large !font-bold leading-snug text-surface-gray-normal">{title}</p>
          <p className="mt-0.5 body-small text-surface-gray-muted">{sub}</p>
          <Link href="/dashboard/referral" className="mt-1 inline-block body-small !font-bold text-brand">
            {at("howItWorks")}
          </Link>
        </div>
      </div>
      <div className="mt-3">
        <ShareButtons summary={summary} place={analyticsPlace} compact posterOnDemand />
      </div>
    </section>
  );
}
