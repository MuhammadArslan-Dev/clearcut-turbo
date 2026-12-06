"use client";

import React, { useMemo } from "react";
import { AnimatePresence } from "framer-motion";
import { useTranslations } from "next-intl";
import { CalendarDays, Check, Star, Unlock } from "lucide-react";
import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { ReferralSummary, ReferralUserType } from "@/lib/api/referral";
import { friendOfferAmount } from "@/lib/payment/referralPrice";
import { cta } from "./cta";

/** Phase 163 (design 2D): every rule in one sheet; the user's own case is marked "YOU". BottomSheet on phones, Modal on desktop (app pattern). */
export default function RulesSheet({ open, onClose, summary }: { open: boolean; onClose: () => void; summary: ReferralSummary }) {
  const t = useTranslations("Referral.rules");
  const rt = useTranslations("Referral");
  const isMobile = useIsMobile();
  const Container = useMemo(() => (isMobile ? BottomSheet : Modal), [isMobile]);
  const { offer } = summary;
  const types: { key: ReferralUserType; icon: React.ReactNode; title: string; body: string }[] = [
    { key: "sub", icon: <Star size={17} aria-hidden="true" />, title: t("subTitle"), body: t("subBody", { days: offer.reward_days }) },
    { key: "one", icon: <CalendarDays size={17} aria-hidden="true" />, title: t("oneTitle"), body: t("oneBody", { days: offer.reward_days }) },
    { key: "free", icon: <Unlock size={17} aria-hidden="true" />, title: t("freeTitle"), body: t("freeBody", { days: offer.reward_days }) },
  ];
  const rules = [
    t("r1", { hours: offer.hold_hours }),
    (() => {
      const friend = friendOfferAmount(offer.friend_offer, offer.friend_discount_rupees);
      return friend.kind === "flat" ? t("r2", { amount: friend.amount }) : rt("special.r2");
    })(),
    t("r3", { cap: offer.monthly_cap }),
    t("r4"),
    t("r5"),
    t("r6", { months: offer.saved_expiry_months }),
  ];

  return (
    <AnimatePresence>
      {open && (
    <Container isOpen={open} onClose={onClose} isHeader title={t("title")} maxWidth={isMobile ? "max-w-full" : "max-w-[480px]"}>
      <div className={isMobile ? "max-h-[75dvh] overflow-y-auto px-4 pt-2 pb-5" : "px-6 pt-3 pb-6"}>
        <p className="mb-2 body-xsmall !font-bold tracking-wide text-surface-gray-muted">{t("whatYouGet")}</p>
        <div className="flex flex-col gap-2">
          {types.map((ty) => {
            const mine = ty.key === summary.user_type;
            return (
              <div
                key={ty.key}
                className={`flex items-start gap-3 rounded-xl border-[1.5px] p-3 ${mine ? "border-[var(--color-success)] bg-[var(--color-success-bg-soft)]" : "border-[var(--border-gray-subtle)] bg-white"}`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${mine ? "bg-[var(--color-success)] text-white" : "bg-[var(--background-gray-subtle)] text-surface-gray-muted"}`}
                >
                  {ty.icon}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="body-medium !font-bold text-surface-gray-normal">{ty.title}</p>
                    {mine && (
                      <span className="rounded-full bg-[var(--color-success)] px-2 py-0.5 body-xsmall !font-bold text-white">{t("you")}</span>
                    )}
                  </div>
                  <p className="mt-0.5 body-small text-surface-gray-muted">{ty.body}</p>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-4 mb-2 body-xsmall !font-bold tracking-wide text-surface-gray-muted">{t("heading")}</p>
        <ul className="flex flex-col gap-2">
          {rules.map((r) => (
            <li key={r} className="flex items-start gap-2 body-small text-surface-gray-muted">
              <Check size={15} strokeWidth={2.6} className="mt-0.5 shrink-0 text-[var(--color-success)]" aria-hidden="true" />
              <span>{r}</span>
            </li>
          ))}
        </ul>

        <button type="button" onClick={onClose} className={`mt-5 ${cta("brand")}`}>
          {t("gotIt")}
        </button>
      </div>
    </Container>
      )}
    </AnimatePresence>
  );
}
