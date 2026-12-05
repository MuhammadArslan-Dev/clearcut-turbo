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
