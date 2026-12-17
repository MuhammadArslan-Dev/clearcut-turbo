"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useAcademy } from "./useAcademy";

/** Academy accounts have no Preparation: any /preparation/... URL sends them to that course's Test Series. */
export default function AcademyPreparationGuard({ children }: { children: React.ReactNode }) {
  const academy = useAcademy();
  const router = useRouter();
  const courseId = useParams().courseId as string | undefined;

  useEffect(() => {
    if (academy && courseId) router.replace(`/test-series/${courseId}`);
  }, [academy, courseId, router]);

  if (academy) return null;
  return <>{children}</>;
}
