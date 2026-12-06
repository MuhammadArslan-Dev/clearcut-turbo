"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Gift, Users, X } from "lucide-react";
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
