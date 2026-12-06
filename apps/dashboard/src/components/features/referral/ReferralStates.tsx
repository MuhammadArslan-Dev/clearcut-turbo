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
      <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-6 md:grid md:grid-cols-2 md:gap-6 md:px-6">
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[62px] w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-[120px] w-full rounded-2xl" />
          <Skeleton className="h-[96px] w-full rounded-2xl" />
        </div>
        <div className="mt-6 flex flex-col gap-3 md:mt-0">
          <Skeleton className="h-10 w-40 rounded-lg" />
          <Skeleton className="h-[300px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }
  if (page === "redeem") {
    return (
      <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-6 md:px-6">
        <div className="flex flex-col gap-3 md:max-w-[640px]">
          <Skeleton className="h-[120px] w-full rounded-2xl" />
          <Skeleton className="h-4 w-48 rounded" />
          <Skeleton className="h-[66px] w-full rounded-2xl" />
          <Skeleton className="h-[66px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-[1100px] pb-6 md:grid md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] md:gap-6 md:px-6 md:pt-4">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-[230px] w-full rounded-none md:rounded-2xl" />
        <div className="flex flex-col gap-3 px-4 md:px-0">
          <Skeleton className="h-[92px] w-full rounded-2xl md:hidden" />
          <Skeleton className="h-6 w-32 rounded" />
          <Skeleton className="h-[110px] w-full rounded-2xl" />
          <Skeleton className="h-[48px] w-full rounded-xl" />
        </div>
      </div>
      <div className="hidden flex-col gap-4 md:flex">
        <Skeleton className="h-[260px] w-full rounded-2xl" />
        <Skeleton className="h-[120px] w-full rounded-2xl" />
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
