"use client";

import React from "react";
import { Gift } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * Phase 163 (design 5B): "Rohit's invite applied · ₹50 off on any plan you
 * pick" above the plans on the checkout. Information only: no Remove, no code
 * field (the offer only arrives through the invite link). Shared by both
 * payment designs.
 */
export default function ReferralInviteStrip({
  referrerFirstName,
  discountRupees,
}: {
  referrerFirstName: string | null;
  discountRupees: number;
}) {
  const t = useTranslations("payment.referral");

  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-xl border-2 border-[var(--color-success-faded)] bg-[var(--color-success-bg-soft)] px-3 py-2.5"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[var(--color-success-strong)]">
        <Gift size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="body-medium !font-bold text-surface-gray-normal">
          {referrerFirstName ? t("inviteApplied", { name: referrerFirstName }) : t("inviteAppliedGeneric")}
        </p>
        <p className="body-small !font-semibold text-[var(--color-success-strong)]">
          {t("discountAnyPlan", { amount: discountRupees })}
        </p>
      </div>
    </div>
  );
}
