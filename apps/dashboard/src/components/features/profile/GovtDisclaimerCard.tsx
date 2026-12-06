"use client";

import { useTranslations } from "next-intl";
import { Info } from "lucide-react";

/**
 * "Not a government app" disclaimer (phase 151, Google Play "Misleading Claims"). Lives in the Profile menu card
 * (SettingNav), which is the first thing on Profile on a phone and the always-visible left column on desktop.
 */
export default function GovtDisclaimerCard() {
  const t = useTranslations("profileMenu.disclaimer");

  // Profile redesign (client 2026-12-06): a small grey info line under the menu, no card.
  return (
    <section
      aria-labelledby="govt-disclaimer-title"
      className="flex items-start gap-2 px-1"
      data-testid="govt-disclaimer"
    >
      <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-surface-gray-muted" />
      <p className="body-xsmall text-surface-gray-muted">
        <span id="govt-disclaimer-title" className="!font-bold text-surface-gray-subtle">
          {t("title")}
        </span>
        {" - "}
        {t("body")}
      </p>
    </section>
  );
}
