"use client";

import { useEffect } from "react";
import { rememberReferralCode } from "@clearcut/auth/referral";

/**
 * Phase 163: stores the invite code from /r/<code> (first touch wins). Every
 * later login request (/start, modal, Truecaller) then carries it — see
 * packages/auth/src/referral.ts. Renders nothing.
 */
export default function RememberReferralCode({ code }: { code: string }) {
  useEffect(() => {
    rememberReferralCode(code);
  }, [code]);

  return null;
}
