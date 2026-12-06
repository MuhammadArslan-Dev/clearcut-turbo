import type { ReferralCheckoutOffer, ReferralFriendOffer } from "@/lib/api/referral";
import { getSubscriptionPlanId } from "./examPriceOverrides";
import type { PaymentType } from "./payment";

/**
 * Phase 163: price after the invite discount — the same rule as the backend's
 * ReferralService::discountedPrice(): flat discount, never below ₹1 (when it
 * would be, the list price stays). Display + the amount sent for one-time
 * orders; the server recomputes it and never trusts this value.
 */
export function applyReferralDiscount(listPrice: number, discountRupees: number): number {
  if (!(discountRupees > 0)) return listPrice;
  const after = Math.round((listPrice - discountRupees) * 100) / 100;
  return after >= 1 ? after : listPrice;
}

/** The backend's plan key (FriendDiscount) for a checkout variant; null = a plan this page no longer sells. */
export function referralPlanKey(variant: PaymentType): string | null {
  if (variant === "1month") return `autopay_${getSubscriptionPlanId()}`;
  if (variant === "1month-onetime") return "onetime_1month";
  if (variant === "1year") return "onetime_1year";
  return null;
}

/**
 * The friend's first payment for this plan. The admin sets it per plan (/admin/settings, e.g.
 * testers pay ₹2), so it comes from the server's `plans` map; a plan missing there keeps its list
 * price. An older backend without `plans` meant the same flat amount off every plan.
 */
export function referralPriceFor(
  variant: PaymentType,
  listPrice: number,
  offer: ReferralCheckoutOffer | null | undefined,
): number {
  if (!offer?.applied) return listPrice;
  if (!offer.plans) return applyReferralDiscount(listPrice, offer.discount_rupees);
  const key = referralPlanKey(variant);
  const plan = key ? offer.plans[key] : undefined;
  return plan && plan.pay_rupees < listPrice ? plan.pay_rupees : listPrice;
}

/**
 * Phase 163 analytics: `is_referred` + `referral_discount` for a checkout of `variant` at its LIST
 * price (before the invite discount). No offer / not eligible / plan without a discount = false, 0.
 */
export function referralPayProps(
  variant: PaymentType,
  listPrice: number,
  offer: ReferralCheckoutOffer | null | undefined,
): { is_referred: boolean; referral_discount: number } {
  const list = Number(listPrice) || 0;
  const off = Math.round((list - referralPriceFor(variant, list, offer)) * 100) / 100;
  const referral_discount = off > 0 ? off : 0;
  return { is_referred: referral_discount > 0, referral_discount };
}

/** Copy choice for the invite texts: one amount for every plan ("₹50 off"), or a per-plan special price. */
export function friendOfferAmount(
  friendOffer: ReferralFriendOffer | undefined,
  legacyAmount: number,
): { kind: "flat"; amount: number } | { kind: "special" } {
  if (!friendOffer) return { kind: "flat", amount: legacyAmount };
  return friendOffer.same_for_all ? { kind: "flat", amount: friendOffer.discount_rupees } : { kind: "special" };
}
