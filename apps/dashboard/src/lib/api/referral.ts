import { apiFetch } from "@/lib/api/client";

/**
 * Phase 163: referral API (backend ReferralController). Every id is a uuid;
 * friend names come masked ("Pooja S.").
 */

type Envelope<T> = { data?: T };

/* ---------------- checkout (R4) ---------------- */

/**
 * One plan's invite price. Keys (backend FriendDiscount): `onetime_1month`, `onetime_1year`,
 * `autopay_<subscription plan id>`. A plan missing from `plans` gets no discount.
 */
export interface ReferralPlanPrice {
  list_rupees: number;
  pay_rupees: number;
  discount_rupees: number;
}

/**
 * The invite offer for the signed-in user's next payment. Display only — the server applies it.
 * The amount is set per plan by an admin (/admin/settings): `same_for_all` false = the price differs
 * by plan (e.g. testers "pay ₹2 on every plan"). `plans` is null only from an older backend, which
 * took `discount_rupees` off every plan.
 */
export type ReferralCheckoutOffer =
  | {
      applied: true;
      referrer_first_name: string | null;
      discount_rupees: number;
      same_for_all: boolean;
      plans: Record<string, ReferralPlanPrice> | null;
    }
  | { applied: false };

function parsePlans(raw: unknown): Record<string, ReferralPlanPrice> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return Array.isArray(raw) ? {} : null;
  const out: Record<string, ReferralPlanPrice> = {};
  for (const [key, v] of Object.entries(raw as Record<string, Partial<ReferralPlanPrice>>)) {
    if (v && typeof v.pay_rupees === "number" && typeof v.list_rupees === "number" && v.pay_rupees >= 1) {
      out[key] = { list_rupees: v.list_rupees, pay_rupees: v.pay_rupees, discount_rupees: v.list_rupees - v.pay_rupees };
    }
  }
  return out;
}

export async function getReferralCheckoutOffer(): Promise<ReferralCheckoutOffer> {
  const res = await apiFetch<Envelope<ReferralCheckoutOffer & { plans?: unknown; same_for_all?: unknown }>>(
    "/v2/referral/checkout-offer",
  );
  const d = res?.data;
  if (d && d.applied === true && typeof d.discount_rupees === "number" && d.discount_rupees > 0) {
    return {
      applied: true,
      referrer_first_name: d.referrer_first_name ?? null,
      discount_rupees: d.discount_rupees,
      same_for_all: d.same_for_all !== false,
      plans: parsePlans(d.plans),
    };
  }
  return { applied: false };
}

/**
 * How the referrer's screens describe the friend's offer (summary `offer.friend_offer`):
 * the same amount off every plan ("₹50 off"), or a price that differs by plan ("special price").
 * Missing from an older backend: treat as the same `friend_discount_rupees` on every plan.
 */
export interface ReferralFriendOffer {
  applies: boolean;
  same_for_all: boolean;
  discount_rupees: number;
  max_discount_rupees: number;
  /** The first payment when every plan costs the same after the discount (e.g. ₹2), else null. */
  same_pay_rupees?: number | null;
}

/* ---------------- referrer (R6) ---------------- */

export type ReferralUserType = "sub" | "one" | "free";

export interface ReferralSummary {
  is_active: boolean;
  referral_code: string;
  link: string;
  user_type: ReferralUserType;
  offer: {
    /** Smallest discount any plan gets (legacy single amount). */
    friend_discount_rupees: number;
    friend_offer?: ReferralFriendOffer;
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
  /** "+91******6565": shown when the friend has no name yet. */
  phone_masked?: string | null;
  status: ReferralFriendStatus;
  joined_at: string | null;
  paid_at: string | null;
  reward_state: "in_hold" | "available" | "saved" | "used" | "reversed" | "expired" | null;
  reward_hold_until: string | null;
  /** Why a paid friend brought no reward (cancelled / rejected); fraud checks are "not_eligible". */
  end_reason?: "refund" | "dispute" | "autopay_cancelled" | "not_eligible" | null;
  ended_at?: string | null;
  reward_available_from: string | null;
}

/** "Your referrals" filter chips; each friend is in exactly one (backend ReferralController::FRIEND_FILTERS). */
export type ReferralFriendFilter = "not_paid" | "waiting" | "earned" | "no_reward";

export interface ReferralFriendsPage {
  items: ReferralFriend[];
  page: number;
  last_page: number;
  total: number;
  /** Friends per chip across ALL the caller's friends (+ `all`). Absent on an older backend. */
  counts?: Record<ReferralFriendFilter | "all", number>;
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

/** An active exam the user has not joined: a free month can start it (created + activated from now). */
export interface RedeemNewExam {
  exam_id: number;
  exam_name: string | null;
  exam_short_name: string | null;
  exam_logo: string | null;
  /** Several papers: the app asks which one (same tree as "add exam", GET /v1/exam/all-levels/{id}). */
  needs_paper: boolean;
}

export interface RedeemOptions {
  available_months: number;
  days_per_month: number;
  courses: RedeemCourse[];
  hidden: { course_id: string; exam_name: string | null; reason: "autopay" }[];
  /** Absent on an older backend. */
  new_exams?: RedeemNewExam[];
}

/** One line of a redeem: an own course, or a new exam (+ the chosen paper path root -> leaf). */
export type RedeemAllocation =
  | { course_id: string; months: number }
  | { exam_id: number; selection?: number[]; months: number };

export interface RedeemResult {
  id: string;
  status: string;
  replayed: boolean;
  allocations: {
    course_id: string;
    exam_name: string | null;
    months: number;
    days: number;
    mode: "extend" | "activate" | "new";
    from: string | null;
    till: string | null;
  }[];
}

export async function getReferralSummary(): Promise<ReferralSummary> {
  const res = await apiFetch<Envelope<ReferralSummary>>("/v2/referral/summary");
  if (!res?.data) throw new Error("referral summary: empty response");
  return res.data;
}

export async function getReferralFriends(page = 1, perPage = 20, status?: ReferralFriendFilter): Promise<ReferralFriendsPage> {
  const filter = status ? `&status=${status}` : "";
  const res = await apiFetch<Envelope<ReferralFriendsPage>>(`/v2/referral/friends?page=${page}&per_page=${perPage}${filter}`);
  return res?.data ?? { items: [], page: 1, last_page: 1, total: 0 };
}

export async function getRedeemOptions(): Promise<RedeemOptions> {
  const res = await apiFetch<Envelope<RedeemOptions>>("/v2/referral/redeem-options");
  if (!res?.data) throw new Error("redeem options: empty response");
  return res.data;
}

export async function redeemReferralMonths(
  allocations: RedeemAllocation[],
  idempotencyKey: string,
): Promise<RedeemResult> {
  const res = await apiFetch<Envelope<RedeemResult>>("/v2/referral/redeem", {
    method: "POST",
    body: JSON.stringify({ allocations, idempotency_key: idempotencyKey }),
  });
  if (!res?.data) throw new Error("redeem: empty response");
  return res.data;
}
