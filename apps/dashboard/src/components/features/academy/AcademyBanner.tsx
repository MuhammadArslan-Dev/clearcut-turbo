"use client";

import { GraduationCap } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAcademy } from "./useAcademy";

/** "Provided by <academy>" strip for academy accounts (Test Series top, Learn top). Nothing for a normal learner. */
export default function AcademyBanner({ className = "" }: { className?: string }) {
  const academy = useAcademy();
  const t = useTranslations("Academy");
  if (!academy) return null;

  return (
    <div
      className={`flex items-center gap-3 rounded-xl min-h-16 border border-[var(--color-border-gray-subtle)] bg-white px-3 py-3 sm:px-4 ${className}`}
      data-testid="academy-banner"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand/10 text-brand">
        {academy.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={academy.logo} alt="" className="h-full w-full object-cover" />
        ) : (
          <GraduationCap size={20} aria-hidden="true" />
        )}
      </span>
      <span className="h-8 w-px shrink-0 bg-[var(--color-border-gray-subtle)]" aria-hidden="true" />
      <div className="min-w-0">
        <p className="body-medium !font-semibold truncate">{t("providedBy", { name: academy.name })}</p>
        <p className="body-small text-surface-gray-subtle">{t("subtitle")}</p>
      </div>
    </div>
  );
}
