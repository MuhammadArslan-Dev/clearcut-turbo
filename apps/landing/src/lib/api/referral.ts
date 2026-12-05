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
export type ReferralLookup =
  | { status: "valid"; code: string; referrerFirstName: string | null; discountRupees: number }
  | { status: "invalid" }
  | { status: "unknown" };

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
      data?: { valid?: boolean; code?: string; referrer_first_name?: string | null; friend_discount_rupees?: number };
    };
    const d = body?.data;
    if (!d || d.valid !== true) return { status: "invalid" };
    return {
      status: "valid",
      code: typeof d.code === "string" ? d.code : code,
      referrerFirstName: typeof d.referrer_first_name === "string" && d.referrer_first_name ? d.referrer_first_name : null,
      discountRupees: typeof d.friend_discount_rupees === "number" ? d.friend_discount_rupees : 50,
    };
  } catch {
    return { status: "unknown" };
  }
}
