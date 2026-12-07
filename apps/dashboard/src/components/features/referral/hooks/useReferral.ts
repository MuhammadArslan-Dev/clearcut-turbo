"use client";

import { useCallback } from "react";
import { useLocale } from "next-intl";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getRedeemOptions,
  getReferralFriends,
  getReferralSummary,
  redeemReferralMonths,
} from "@/lib/api/referral";
import type { RedeemAllocation, ReferralFriendFilter, ReferralSummary } from "@/lib/api/referral";
import { isApiError } from "@/lib/api/api-error";
import { localizedInviteLink } from "@/lib/referral/share";

/** Phase 163 (R7): query keys of the referral screens — invalidated together after a redeem. */
export const REFERRAL_KEYS = {
  all: ["referral"] as const,
  summary: ["referral", "summary"] as const,
  friends: (page: number, status: ReferralFriendFilter | "all" = "all") => ["referral", "friends", status, page] as const,
  redeemOptions: ["referral", "redeem-options"] as const,
};

export function useReferralSummary(options: { enabled?: boolean } = {}) {
  const locale = useLocale();
  // Every screen reads the invite link from here (share text, copy row, poster, reminders), so the
  // link follows the inviter's app language in one place (see localizedInviteLink).
  const select = useCallback(
    (s: ReferralSummary): ReferralSummary => {
      const link = localizedInviteLink(s.link, locale);
      return link === s.link ? s : { ...s, link };
    },
    [locale],
  );
  return useQuery({
    queryKey: REFERRAL_KEYS.summary,
    queryFn: getReferralSummary,
    select,
    enabled: options.enabled ?? true,
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useReferralFriends(page: number, status?: ReferralFriendFilter) {
  return useQuery({
    queryKey: REFERRAL_KEYS.friends(page, status ?? "all"),
    queryFn: () => getReferralFriends(page, 20, status),
    staleTime: 60_000,
    gcTime: 10 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

export function useRedeemOptions() {
  return useQuery({
    queryKey: REFERRAL_KEYS.redeemOptions,
    queryFn: getRedeemOptions,
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}

/** Stable error codes from POST /v2/referral/redeem (backend RedeemException). */
export type RedeemErrorCode =
  | "not_enough_months"
  | "autopay_course"
  | "course_not_found"
  | "invalid_input"
  // New exams: no longer startable, a paper is missing, or the paper does not belong to the exam.
  | "exam_not_available"
  | "paper_required"
  | "invalid_paper"
  | "network"
  | "unknown";

const KNOWN_CODES: string[] = [
  "not_enough_months",
  "autopay_course",
  "course_not_found",
  "invalid_input",
  "exam_not_available",
  "paper_required",
  "invalid_paper",
];

export function redeemErrorCode(err: unknown): RedeemErrorCode {
  if (isApiError(err)) {
    if (err.isNetworkError) return "network";
    try {
      const code = JSON.parse(err.responseBody ?? "{}")?.error_code;
      if (KNOWN_CODES.includes(code)) {
        return code as RedeemErrorCode;
      }
    } catch {
      /* not JSON */
    }
  }
  return "unknown";
}

/**
 * One redeem. The caller keeps the idempotency key for the whole confirm
 * (a retry after a network failure sends the same key, so the server never
 * applies it twice) and makes a new key only for a new choice.
 */
export function useRedeemMonths() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { allocations: RedeemAllocation[]; key: string }) =>
      redeemReferralMonths(args.allocations, args.key),
    onSuccess: async () => {
      // Access changed on the server: courses, summary, options are all stale.
      await qc.invalidateQueries().catch(() => {});
    },
  });
}
