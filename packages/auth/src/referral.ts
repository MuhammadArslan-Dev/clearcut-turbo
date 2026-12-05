/**
 * Referral invite code — the browser side (phase 163, R3).
 *
 * The invite LINK (`clearcutoff.in/r/<code>`) is the only way in: there is no
 * code box anywhere. The landing `/r/[code]` page calls `rememberReferralCode()`;
 * the code is then attached automatically to `authApi.loginUser` and
 * `authApi.truecallerInitiate` (the two requests that can create a new user),
 * so every login surface (/start, the modal, tools, blog) carries it with no
 * per-component code. The backend links ONLY a brand-new user and ignores the
 * code for anyone else, so sending it on a later login is harmless.
 *
 * First touch wins: a second link never replaces a stored code (the backend
 * enforces the same rule with a unique key). Stored in localStorage AND a
 * 30-day first-party cookie on `.clearcutoff.in`, because landing, academy and
 * the dashboard are different origins. Pure module (no React), like ./attribution.
 */

import { cookieDomainFor, readCookie } from "@clearcut/utils/first-touch-cookie";

export const REFERRAL_COOKIE = "cc_ref";
const STORAGE_KEY = "cc_ref_code";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const CODE_RE = /^[A-Z0-9]{4,20}$/;

/** Uppercase + trim; undefined when it cannot be a code. Mirrors the backend's ReferralCodeGenerator::normalize(). */
export function normalizeReferralCode(code: string | null | undefined): string | undefined {
  if (typeof code !== "string") return undefined;
  const c = code.trim().toUpperCase();
  return CODE_RE.test(c) ? c : undefined;
}

/** The stored invite code, if any. */
export function getReferralCode(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return (
      normalizeReferralCode(window.localStorage.getItem(STORAGE_KEY)) ??
      normalizeReferralCode(readCookie(document.cookie, REFERRAL_COOKIE))
    );
  } catch {
    return undefined;
  }
}

/**
 * Store a code from an invite link. Returns the code that is in effect
 * afterwards (the earlier one when a code was already stored).
 */
export function rememberReferralCode(code: string): string | undefined {
  if (typeof window === "undefined") return undefined;
  const existing = getReferralCode();
  if (existing) return existing;

  const next = normalizeReferralCode(code);
  if (!next) return undefined;

  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* private mode: the cookie below still carries it */
  }
  try {
    const domain = cookieDomainFor(window.location.hostname);
    document.cookie = [
      `${REFERRAL_COOKIE}=${next}`,
      "Path=/",
      `Max-Age=${MAX_AGE_SECONDS}`,
      "SameSite=Lax",
      ...(domain ? [`Domain=${domain}`] : []),
      ...(window.location.protocol === "https:" ? ["Secure"] : []),
    ].join("; ");
  } catch {
    /* a blocked cookie must never break a page */
  }
  return next;
}

/** Spread into a request body: `{ ...data, ...withReferral() }`. */
export function withReferral(): { referral_code?: string } {
  const code = getReferralCode();
  return code ? { referral_code: code } : {};
}
