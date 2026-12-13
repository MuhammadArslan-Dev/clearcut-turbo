"use client";

import React, { useId, useMemo } from "react";
import { AnimatePresence } from "framer-motion";
import { useTranslations } from "next-intl";
import { CalendarDays, Check, LockOpen, Star, X } from "lucide-react";
import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { ReferralSummary, ReferralUserType } from "@/lib/api/referral";
import { friendOfferAmount } from "@/lib/payment/referralPrice";
import { cta } from "./cta";

/** Yellow section label ("WHAT YOU GET", "RULES") - same pill as the Refer & earn page's labels. */
export function SectionPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-[var(--color-highlight-yellow-bg)] px-3 py-1 body-small !font-bold tracking-wide text-[var(--color-highlight-yellow-text)]">
      {children}
    </span>
  );
}

/**
 * Phase 163 (design 2D, client-approved redesign 2026-12-06): every rule in one sheet; the user's own case is
 * marked "YOU". BottomSheet on phones (drag handle), Modal on desktop (app pattern). The title + close X are drawn
 * here, not via the shells' `isHeader`, so the shared shells keep their default look for every other caller.
 */
export default function RulesSheet({ open, onClose, summary }: { open: boolean; onClose: () => void; summary: ReferralSummary }) {
  const t = useTranslations("Referral.rules");
  const rt = useTranslations("Referral");
  const isMobile = useIsMobile();
  const titleId = useId();
  const Container = useMemo(() => (isMobile ? BottomSheet : Modal), [isMobile]);
  const { offer } = summary;
  const types: { key: ReferralUserType; icon: React.ReactNode; title: string; body: string }[] = [
    { key: "sub", icon: <Star size={18} aria-hidden="true" />, title: t("subTitle"), body: t("subBody", { days: offer.reward_days }) },
    { key: "one", icon: <CalendarDays size={18} aria-hidden="true" />, title: t("oneTitle"), body: t("oneBody", { days: offer.reward_days }) },
    { key: "free", icon: <LockOpen size={18} aria-hidden="true" />, title: t("freeTitle"), body: t("freeBody", { days: offer.reward_days }) },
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
        <Container isOpen={open} onClose={onClose} maxWidth={isMobile ? "max-w-full" : "max-w-[520px]"}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={isMobile ? "flex max-h-[90dvh] flex-col" : "flex flex-col"}
          >
            <div className="sticky top-0 z-10 shrink-0 border-b border-[var(--border-gray-subtle)] bg-white px-4 pt-2 pb-3 md:px-8 md:pt-5 md:pb-4">
              {isMobile && <span aria-hidden="true" className="mx-auto mb-2 block h-1 w-10 rounded-full bg-[var(--border-gray-subtle)]" />}
              <div className="flex items-center justify-between gap-3">
                <h2 id={titleId} className={`${isMobile ? "heading-large" : "heading-xlarge"} !font-bold text-surface-gray-normal`}>
                  {t("title")}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={rt("ask.close")}
                  className="-mr-1.5 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-surface-gray-normal hover:bg-[var(--background-gray-subtle)]"
                >
                  <X size={isMobile ? 22 : 26} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className={isMobile ? "min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-5" : "px-6 pt-4 pb-5 md:px-8"}>
              <SectionPill>{t("whatYouGet")}</SectionPill>
              <div className="mt-2.5 flex flex-col gap-2">
                {types.map((ty) => {
                  const mine = ty.key === summary.user_type;
                  return (
                    <div
                      key={ty.key}
                      className={`flex items-center gap-3 rounded-md border-[1.5px] p-3 md:px-4 ${mine ? "border-[var(--color-success)] bg-[var(--color-success-bg-soft)]" : "border-[var(--border-gray-subtle)] bg-white"}`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm ${mine ? "bg-[var(--color-success)] text-white" : "bg-[var(--color-primary-bg-soft)] text-brand"}`}
                      >
                        {ty.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className={`${isMobile ? "body-medium" : "body-large"} !font-bold text-surface-gray-normal`}>{ty.title}</p>
                          {mine && (
                            <span className="rounded-full bg-[var(--color-success)] px-2 py-0.5 body-xsmall !font-bold text-white">{t("you")}</span>
                          )}
                        </div>
                        <p className={`mt-0.5 ${isMobile ? "body-small" : "body-medium"} text-surface-gray-muted`}>{ty.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-5">
                <SectionPill>{t("heading")}</SectionPill>
              </div>
              <ul className="mt-2.5 flex flex-col gap-2.5">
                {rules.map((r) => (
                  <li key={r} className={`flex items-start gap-2.5 ${isMobile ? "body-small" : "body-medium"} text-surface-gray-normal`}>
                    <Check size={18} strokeWidth={2.8} className="mt-px shrink-0 text-[var(--color-success)]" aria-hidden="true" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Footer: stays at the bottom while the rules scroll (the shells' own pattern, see Modal.tsx / ExamReportSheet). */}
            <div className="sticky bottom-0 z-10 shrink-0 border-t border-[var(--border-gray-subtle)] bg-white px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] md:px-8 md:py-4">
              <button type="button" onClick={onClose} className={cta("brand")}>
                {t("gotIt")}
              </button>
            </div>
          </div>
        </Container>
      )}
    </AnimatePresence>
  );
}
