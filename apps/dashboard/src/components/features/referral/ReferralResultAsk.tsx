"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { noteResult } from "@/lib/referral/momentState";
import { resultMoment, type Moment } from "@/lib/referral/moments";
import ReferralAsk from "./ReferralAsk";

/**
 * Phase 162-3: the referral card under a finished test, when the test was a win (passed the cutoff, or a new best score).
 * The decision is made once per attempt for the page's lifetime (a module map), because the result screen can mount twice
 * right after a submit; re-opening an old result later asks nothing. Whether the card really shows (program on, weekly
 * rest, GrowthBook variant) is ReferralAsk's job.
 */
const decided = new Map<string, Moment | null>();

export default function ReferralResultAsk({
  courseId,
  attemptId,
  passed,
  percent,
}: {
  courseId: string;
  attemptId: string;
  passed?: boolean | null;
  /** Score as a percentage of the test's marks (null when unknown). */
  percent: number | null;
}) {
  const { user } = useAuth();
  const uid = user?.uuid ? String(user.uuid) : null;
  const [moment, setMoment] = useState<Moment | null>(null);

  useEffect(() => {
    if (!uid || !attemptId) return;
    const key = `${uid}:${courseId}:${attemptId}`;
    if (!decided.has(key)) {
      const { fresh, bestBefore } = noteResult(uid, courseId, attemptId, percent ?? Number.NaN);
      decided.set(key, fresh ? resultMoment(passed, percent, bestBefore) : null);
    }
    setMoment(decided.get(key) ?? null);
  }, [uid, courseId, attemptId, passed, percent]);

  if (!moment) return null;
  return <ReferralAsk place="result" moment={moment} />;
}
