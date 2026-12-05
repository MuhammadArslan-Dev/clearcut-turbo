import { apiFetch } from "@/lib/api/client";

/**
 * Phase 163: referral API (backend ReferralController). Every id is a uuid;
 * friend names come masked ("Pooja S.").
 */

type Envelope<T> = { data?: T };

/* ---------------- checkout (R4) ---------------- */

/** The invite offer for the signed-in user's next payment. Display only — the server applies it. */
export type ReferralCheckoutOffer =
  | { applied: true; referrer_first_name: string | null; discount_rupees: number }
  | { applied: false };

export async function getReferralCheckoutOffer(): Promise<ReferralCheckoutOffer> {
  const res = await apiFetch<Envelope<ReferralCheckoutOffer>>("/v2/referral/checkout-offer");
  const d = res?.data;
  if (d && d.applied === true && typeof d.discount_rupees === "number" && d.discount_rupees > 0) {
    return { applied: true, referrer_first_name: d.referrer_first_name ?? null, discount_rupees: d.discount_rupees };
  }
  return { applied: false };
}

/* ---------------- referrer (R6) ---------------- */

export type ReferralUserType = "sub" | "one" | "free";

export interface ReferralSummary {
  is_active: boolean;
  referral_code: string;
  link: string;
  user_type: ReferralUserType;
  offer: {
    friend_discount_rupees: number;
    reward_days: number;
    hold_hours: number;
    monthly_cap: number;
    saved_expiry_months: number;
  };
  stats: {
    friends_joined: number;
    friends_paid: number;
    months_earned: number;
    months_ready: number;
    months_in_hold: number;
    months_saved: number;
    months_used: number;
  };
  in_hold: { friend_name: string | null; hold_until: string }[];
  saved: { available_from: string | null }[];
  cap: { month: string; used: number; limit: number };
}

export type ReferralFriendStatus = "joined" | "paid" | "credited" | "cancelled" | "rejected";

export interface ReferralFriend {
  id: string;
  name: string | null;
  status: ReferralFriendStatus;
  joined_at: string | null;
  paid_at: string | null;
  reward_state: "in_hold" | "available" | "saved" | "used" | "reversed" | "expired" | null;
  reward_hold_until: string | null;
  reward_available_from: string | null;
}

export interface ReferralFriendsPage {
  items: ReferralFriend[];
  page: number;
  last_page: number;
  total: number;
}

export interface RedeemCourse {
  course_id: string;
  exam_id: number;
  exam_name: string | null;
  exam_short_name: string | null;
  exam_logo: string | null;
  status: string;
  valid_till: string | null;
  mode: "extend" | "activate";
}

export interface RedeemOptions {
  available_months: number;
  days_per_month: number;
  courses: RedeemCourse[];
  hidden: { course_id: string; exam_name: string | null; reason: "autopay" }[];
}

export interface RedeemResult {
  id: string;
  status: string;
  replayed: boolean;
  allocations: {
    course_id: string;
    exam_name: string | null;
    months: number;
    days: number;
    mode: "extend" | "activate";
    from: string | null;
    till: string | null;
  }[];
}

export async function getReferralSummary(): Promise<ReferralSummary> {
  const res = await apiFetch<Envelope<ReferralSummary>>("/v2/referral/summary");
  if (!res?.data) throw new Error("referral summary: empty response");
  return res.data;
}

export async function getReferralFriends(page = 1, perPage = 20): Promise<ReferralFriendsPage> {
  const res = await apiFetch<Envelope<ReferralFriendsPage>>(`/v2/referral/friends?page=${page}&per_page=${perPage}`);
  return res?.data ?? { items: [], page: 1, last_page: 1, total: 0 };
}

export async function getRedeemOptions(): Promise<RedeemOptions> {
  const res = await apiFetch<Envelope<RedeemOptions>>("/v2/referral/redeem-options");
  if (!res?.data) throw new Error("redeem options: empty response");
  return res.data;
}

export async function redeemReferralMonths(
  allocations: { course_id: string; months: number }[],
  idempotencyKey: string,
): Promise<RedeemResult> {
  const res = await apiFetch<Envelope<RedeemResult>>("/v2/referral/redeem", {
    method: "POST",
    body: JSON.stringify({ allocations, idempotency_key: idempotencyKey }),
  });
  if (!res?.data) throw new Error("redeem: empty response");
  return res.data;
}
