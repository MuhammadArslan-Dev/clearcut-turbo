"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Gift, Users, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useAuth } from "@/providers/AuthProvider";
import { claimAsk, markProgramOff, recentZoneUp, snoozeAsk, type AskPlace } from "@/lib/referral/askState";
import { ShareButtons } from "./InvitePanel";
import { useReferralSummary } from "./hooks/useReferral";
import { friendOfferAmount } from "@/lib/payment/referralPrice";

/**
 * Phase 163 (R9): the referral asks — design 1A (Learn, under Today's Free
 * Test, closable), 1C (Learn after a Cutoff Meter zone up: "Study with a
 * friend"), 1B (payment success, not closable). A normal card in the brand
 * colours (D9: no violet). Frequency rules in lib/referral/askState.ts; the
 * summary is only fetched once the ask may show, and never while the program
 * is off (24 h).
 */
/** Banner artwork (public path) — set only after the client approves the image. */
const BANNER_ART: string | null = null;

export default function ReferralAsk({ place }: { place: AskPlace }) {
  const t = useTranslations("Referral");
  const at = useTranslations("Referral.ask");
  const { user } = useAuth();
  const uid = user?.uuid ? String(user.uuid) : null;

  // Decided on the client after mount (localStorage), so server and first client render agree.
  const [eligible, setEligible] = useState(false);
  const [variant, setVariant] = useState<"learn" | "zone" | "payment">(place === "payment" ? "payment" : "learn");
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!uid) return;
    setEligible(claimAsk(uid, place));
    if (place === "learn" && recentZoneUp()) setVariant("zone");
  }, [uid, place]);

  const { data: summary } = useReferralSummary({ enabled: eligible });

  useEffect(() => {
    if (uid && summary && !summary.is_active) markProgramOff(uid);
  }, [uid, summary]);

  if (!eligible || closed || !summary || !summary.is_active) return null;

  const { reward_days: days } = summary.offer;
  const offer = friendOfferAmount(summary.offer.friend_offer, summary.offer.friend_discount_rupees);
  const title =
    variant === "zone" ? at("zoneTitle") : variant === "payment" ? t("heroLine.sub") : t(`heroLine.${summary.user_type}`);
  const subKey = variant === "zone" ? "zoneSub" : variant === "payment" ? "paymentSub" : "learnSub";
  const sub = offer.kind === "flat" ? at(subKey, { amount: offer.amount, days }) : t(`special.${subKey}`, { days });
  const analyticsPlace = variant === "zone" ? "meter_zone" : variant === "payment" ? "payment_success" : "learn_banner";
  const closable = place === "learn";

  // Learn (client 2026-12-06): a banner; the whole banner opens Refer & earn. The × sits outside the link
  // (no button inside an <a>). Artwork: BANNER_ART stays null until the client approves an image.
  if (place === "learn") {
    const close = () => {
      if (uid) snoozeAsk(uid);
      setClosed(true);
    };
    return (
      <section aria-label={t("title")} className="relative">
        <Link
          href="/dashboard/referral"
          className="group relative flex min-h-[112px] items-center gap-3 overflow-hidden rounded-2xl bg-[var(--color-brand-dark)] p-4 pr-12 text-white no-underline md:p-5 md:pr-14"
        >
          <div className="min-w-0 flex-1">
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
            <img src={BANNER_ART} alt="" className="h-[96px] w-[96px] shrink-0 object-contain md:h-[112px] md:w-[112px]" />
          ) : (
            <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/10 md:h-20 md:w-20">
              {variant === "zone" ? <Users size={32} /> : <Gift size={32} />}
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={close}
          aria-label={at("close")}
          className="absolute top-2.5 right-2.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </section>
    );
  }

  return (
    <section
      aria-label={t("title")}
      className="relative rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-3.5 md:p-4"
    >
      {closable && (
        <button
          type="button"
          onClick={() => {
            if (uid) snoozeAsk(uid);
            setClosed(true);
          }}
          aria-label={at("close")}
          className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--background-gray-subtle)] text-surface-gray-muted"
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
      <div className={`flex items-start gap-3 ${closable ? "pr-8" : ""}`}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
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
