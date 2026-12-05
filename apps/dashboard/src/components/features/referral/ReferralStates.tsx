"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { REFERRAL_KEYS } from "./hooks/useReferral";

/** Phase 163: loading placeholder shaped like the page (no jump when data arrives). */
export function ReferralSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-3 p-4 md:px-6">
      <Skeleton className="h-[210px] w-full rounded-2xl" />
      <Skeleton className="h-[76px] w-full rounded-2xl" />
      <Skeleton className="h-[96px] w-full rounded-2xl" />
      <Skeleton className="h-[84px] w-full rounded-2xl" />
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
        className="rounded-full bg-brand px-6 py-2.5 body-medium !font-bold text-white disabled:opacity-60"
      >
        {t("retry")}
      </button>
    </div>
  );
}
