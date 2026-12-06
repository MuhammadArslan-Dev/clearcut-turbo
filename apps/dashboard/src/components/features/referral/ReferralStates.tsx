"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { REFERRAL_KEYS } from "./hooks/useReferral";
import { cta } from "./cta";

/** Phase 163: loading placeholder shaped like each page (no jump when data arrives). */
export function ReferralSkeleton({ page = "home" }: { page?: "home" | "progress" | "redeem" }) {
  if (page === "progress") {
    return (
      // Same shape as "Your referrals": blue summary card, on-the-way row, limit card | Friends header, chips, list.
      <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-6 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-start md:gap-6 md:px-6 md:pt-5">
        <div className="flex flex-col gap-3">
          <Skeleton className="-mx-4 -mt-4 h-[236px] w-[calc(100%+2rem)] rounded-none md:mx-0 md:mt-0 md:h-[262px] md:w-full md:rounded-2xl" />
          <Skeleton className="h-[76px] w-full rounded-2xl" />
          <Skeleton className="h-[150px] w-full rounded-2xl" />
        </div>
        <div className="mt-6 flex flex-col gap-3 md:mt-0 md:rounded-2xl md:border md:border-[var(--border-gray-subtle)] md:bg-white md:p-5">
          <Skeleton className="h-12 w-44 rounded-lg" />
          <div className="flex gap-2 overflow-hidden">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-full" />
            ))}
          </div>
          <Skeleton className="h-[360px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }
  if (page === "redeem") {
    return (
      // Same shape as "Use free months": blue summary card (+ desktop "Your choice") | YOUR EXAMS, ADD A NEW EXAM cards.
      <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-6 md:px-6 md:pt-2">
        <Skeleton className="mb-4 hidden h-9 w-60 rounded-lg md:block" />
        <div className="md:grid md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] md:items-start md:gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <div className="flex flex-col gap-3">
            <Skeleton className="-mx-4 -mt-4 h-[152px] w-[calc(100%+2rem)] rounded-none md:mx-0 md:mt-0 md:h-[196px] md:w-full md:rounded-2xl" />
            <Skeleton className="hidden h-[230px] w-full rounded-2xl md:block" />
          </div>
          <div className="mt-5 flex flex-col gap-2.5 md:mt-0 md:rounded-2xl md:border md:border-[var(--border-gray-subtle)] md:bg-white md:p-5">
            <Skeleton className="h-7 w-28 rounded-full" />
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3">
              <Skeleton className="h-[66px] w-full rounded-2xl" />
              <Skeleton className="h-[66px] w-full rounded-2xl" />
            </div>
            <Skeleton className="mt-3 h-7 w-36 rounded-full" />
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-[66px] w-full rounded-2xl" />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-[1100px] pb-6 md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:items-start md:gap-6 md:px-6 md:pt-5">
      <div className="flex flex-col gap-4 md:gap-5">
        {/* Hero: full-bleed on phones, rounded card on desktop. */}
        <Skeleton className="h-[302px] w-full rounded-none md:h-[420px] md:rounded-2xl" />
        <div className="flex flex-col gap-4 px-4 md:gap-5 md:px-0">
          <Skeleton className="h-[124px] w-full rounded-2xl md:hidden" />
          <Skeleton className="mt-2 h-7 w-40 rounded md:hidden" />
          <Skeleton className="h-[150px] w-full rounded-2xl md:h-[210px]" />
          <Skeleton className="h-[136px] w-full rounded-2xl md:hidden" />
          <Skeleton className="h-[58px] w-full rounded-2xl" />
        </div>
      </div>
      <div className="hidden flex-col gap-5 md:flex">
        <Skeleton className="h-[420px] w-full rounded-2xl" />
        <Skeleton className="h-[170px] w-full rounded-2xl" />
      </div>
    </div>
  );
}

/**
 * Load failure with "Try again". Cancels before refetching: refetch() does
 * nothing while a first load is still in flight (DEVELOPMENT_RULES 2.2).
 */
export function ReferralError() {
  const t = useTranslations("Referral");
  const qc = useQueryClient();
  const [busy, setBusy] = React.useState(false);

  const retry = async () => {
    setBusy(true);
    try {
      await qc.cancelQueries({ queryKey: REFERRAL_KEYS.all });
      await qc.refetchQueries({ queryKey: REFERRAL_KEYS.all, type: "active" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-[420px] flex-col items-center gap-3 px-6 py-16 text-center">
      <p className="body-large !font-semibold text-surface-gray-normal">{t("loadError")}</p>
      <button
        type="button"
        onClick={retry}
        disabled={busy}
        className={cta("brand", "lg", false)}
      >
        {t("retry")}
      </button>
    </div>
  );
}
