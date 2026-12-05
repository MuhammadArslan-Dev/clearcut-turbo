import { apiFetch } from "@/lib/api/client";

/**
 * Phase 163: the invite offer for the signed-in user's next payment
 * (GET /v2/referral/checkout-offer). Display only — the payment endpoints
 * apply the discount themselves, server-side.
 */
export type ReferralCheckoutOffer =
  | { applied: true; referrer_first_name: string | null; discount_rupees: number }
  | { applied: false };

export async function getReferralCheckoutOffer(): Promise<ReferralCheckoutOffer> {
  const res = await apiFetch<{ data?: ReferralCheckoutOffer }>("/v2/referral/checkout-offer");
  const d = res?.data;
  if (d && d.applied === true && typeof d.discount_rupees === "number" && d.discount_rupees > 0) {
    return { applied: true, referrer_first_name: d.referrer_first_name ?? null, discount_rupees: d.discount_rupees };
  }
  return { applied: false };
}
