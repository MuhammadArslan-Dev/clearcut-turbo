"use client";

import { useAcademy } from "./useAcademy";
import AcademyHeader from "./AcademyHeader";

/** Academy name and place as a blue band (Test Series top), same header as on the Learn card. Nothing for a normal learner. */
export default function AcademyBanner({ className = "" }: { className?: string }) {
  const academy = useAcademy();
  if (!academy) return null;

  return (
    <div
      className={`rounded-xl bg-[var(--color-brand-dark)] px-4 py-3 ${className}`}
      data-testid="academy-banner"
    >
      <AcademyHeader />
    </div>
  );
}
