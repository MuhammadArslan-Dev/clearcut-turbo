"use client";

import { useQuery } from "@tanstack/react-query";
import { getReferralCheckoutOffer } from "@/lib/api/referral";

export const REFERRAL_CHECKOUT_OFFER_KEY = ["referral-checkout-offer"];

/**
 * Phase 163: does the invite discount apply to this user's next payment.
 * A failed request shows normal prices (the server still applies the
 * discount if the user is eligible, so nobody is overcharged).
 * Invalidate after a successful payment (the offer is first-payment only).
 */
export function useReferralCheckoutOffer() {
  return useQuery({
    queryKey: REFERRAL_CHECKOUT_OFFER_KEY,
    queryFn: getReferralCheckoutOffer,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
    retry: 1,
    refetchOnWindowFocus: false,
  });
}
