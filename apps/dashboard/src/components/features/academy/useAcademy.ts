"use client";

import { useMemo } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { getAcademyInfo, type AcademyProfile } from "@/lib/academy";

/** The signed-in learner's academy (name in users.academy, place in users.metadata.academy_profile), or null for a normal learner. */
export function useAcademy() {
  const { user } = useAuth();
  const slug = user?.academy ?? null;
  const raw = (user?.metadata as { academy_profile?: unknown } | null | undefined)?.academy_profile;
  const profile = raw && typeof raw === "object" ? (raw as AcademyProfile) : null;
  const location = profile?.location ?? null;
  return useMemo(() => getAcademyInfo(slug, { location }), [slug, location]);
}
