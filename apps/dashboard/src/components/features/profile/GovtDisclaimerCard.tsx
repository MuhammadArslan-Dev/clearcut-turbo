"use client";

import { useTranslations } from "next-intl";
import { Info } from "lucide-react";

/**
 * "Not a government app" disclaimer (phase 151, Google Play "Misleading Claims"). Lives in the Profile menu card
 * (SettingNav), which is the first thing on Profile on a phone and the always-visible left column on desktop.
 */
export default function GovtDisclaimerCard() {
  const t = useTranslations("profileMenu.disclaimer");

  return (
    <section
      aria-labelledby="govt-disclaimer-title"
      className="mx-3 mb-3 rounded-xl border border-[var(--color-primary-soft)] bg-[var(--color-primary-bg-soft)] p-3"
      data-testid="govt-disclaimer"
    >
      <h2 id="govt-disclaimer-title" className="body-medium flex items-center gap-1.5 !font-bold text-brand-dark">
        <Info size={16} aria-hidden="true" className="shrink-0 text-brand" />
        {t("title")}
      </h2>
      <p className="body-xsmall mt-1 text-surface-gray-subtle">{t("body")}</p>
    </section>
  );
}
