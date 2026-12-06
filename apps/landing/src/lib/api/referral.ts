/**
 * Phase 163: server-side lookup for the /r/<code> invite page.
 * `GET /api/v2/referral/public/{code}` (public, throttled per IP).
 *
 * Returns:
 *   { status: "valid", ... }   the link works
 *   { status: "invalid" }      the backend says no (unknown code / program OFF)
 *   { status: "unknown" }      the backend could not be reached — the page still
 *                              stores the code (the backend checks it again at
 *                              signup), it just cannot show the friend's name
 */
/**
 * What the friend gets, as the admin set it (/admin/settings, backend FriendDiscount):
 *   flat     the same ₹amount off every plan ("₹50 OFF")
 *   pay      every plan costs the same first payment ("Pay just ₹2")
 *   special  the price differs by plan ("Special price on every plan")
 */
export type FriendOffer = { kind: "flat"; amount: number } | { kind: "pay"; pay: number } | { kind: "special" };

export const DEFAULT_FRIEND_OFFER: FriendOffer = { kind: "flat", amount: 50 };

export type ReferralLookup =
  | { status: "valid"; code: string; referrerFirstName: string | null; discountRupees: number; offer: FriendOffer }
  | { status: "invalid" }
  | { status: "unknown" };

type FriendOfferJson = { applies?: boolean; same_for_all?: boolean; discount_rupees?: number; same_pay_rupees?: number | null };

/** An older backend without `friend_offer` = the same legacy amount off every plan. */
export function toFriendOffer(raw: FriendOfferJson | undefined, legacyAmount: number): FriendOffer {
  if (!raw || typeof raw !== "object") return { kind: "flat", amount: legacyAmount };
  if (typeof raw.same_pay_rupees === "number" && raw.same_pay_rupees >= 1) return { kind: "pay", pay: raw.same_pay_rupees };
  if (raw.same_for_all !== false) return { kind: "flat", amount: typeof raw.discount_rupees === "number" ? raw.discount_rupees : legacyAmount };
  return { kind: "special" };
}

const API_BASE = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "";

export async function lookupReferralCode(code: string): Promise<ReferralLookup> {
  if (!API_BASE) return { status: "unknown" };
  try {
    const res = await fetch(`${API_BASE}/api/v2/referral/public/${encodeURIComponent(code)}`, {
      headers: { Accept: "application/json" },
      // One backend call per code per minute per server, not per visitor (the
      // endpoint is limited per IP and every visitor shares this server's IP).
      // Short on purpose: an answer cached while the program was OFF (or before a
      // tester was added in /admin/settings) would send the friend home without
      // storing the code until it expires.
      next: { revalidate: 60, tags: [`referral-code-${code}`] },
    });
    if (!res.ok) return { status: "unknown" };
    const body = (await res.json()) as {
      data?: {
        valid?: boolean;
        code?: string;
        referrer_first_name?: string | null;
        friend_discount_rupees?: number;
        friend_offer?: FriendOfferJson;
      };
    };
    const d = body?.data;
    if (!d || d.valid !== true) return { status: "invalid" };
    const discountRupees = typeof d.friend_discount_rupees === "number" ? d.friend_discount_rupees : 50;
    return {
      status: "valid",
      code: typeof d.code === "string" ? d.code : code,
      referrerFirstName: typeof d.referrer_first_name === "string" && d.referrer_first_name ? d.referrer_first_name : null,
      discountRupees,
      offer: toFriendOffer(d.friend_offer, discountRupees),
    };
  } catch {
    return { status: "unknown" };
  }
}
