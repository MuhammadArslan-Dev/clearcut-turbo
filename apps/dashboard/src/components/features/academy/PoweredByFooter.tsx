"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useAcademy } from "./useAcademy";

/** "Powered by Clear Cutoff" at the very end of a page (Exams, Learn, Profile), academy accounts only. Not fixed: it scrolls with the content. */
export default function PoweredByFooter({ className = "" }: { className?: string }) {
  const academy = useAcademy();
  const t = useTranslations("Academy");
  if (!academy) return null;

  return (
    <div className={`flex items-center justify-center gap-1.5 py-5 ${className}`} data-testid="academy-powered-by">
      <span className="body-small text-surface-gray-subtle">{t("poweredBy")}</span>
      <Image src="/logos/clear_cutoff_logo.png" width={239} height={48} alt="Clear Cutoff" className="h-8 w-auto" unoptimized />
    </div>
  );
}
