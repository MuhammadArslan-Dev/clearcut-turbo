"use client";

import { useMemo } from "react";
import { useAuth } from "@/providers/AuthProvider";
import { getAcademyInfo } from "@/lib/academy";

/** The signed-in learner's academy (users.academy), or null for a normal learner. */
export function useAcademy() {
  const { user } = useAuth();
  const slug = user?.academy ?? null;
  return useMemo(() => getAcademyInfo(slug), [slug]);
}
