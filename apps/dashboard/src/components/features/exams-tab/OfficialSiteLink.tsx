"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";
import { officialLink } from "@/lib/dashboard/officialLink";

/**
 * "Official website ↗" text link (phase 151, Google Play "Misleading Claims"): opens the exam body's own site in a
 * new tab. In the RN app WebView a `_blank` link is handed to the phone's browser (AppWebView `onOpenWindow`).
 * Renders nothing when the exam has no valid http(s) link, so cards look exactly as before without the field.
 */
export default function OfficialSiteLink({
  href,
  examName,
  className,
}: {
  href?: string | null;
  examName?: string;
  className?: string;
}) {
  const t = useTranslations("examType");
  const url = officialLink(href);
  if (!url) return null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("officialWebsiteAria", { exam: examName ?? "" })}
      onClick={(e) => e.stopPropagation()}
      className={clsx(
        "body-xsmall inline-flex max-w-full items-center gap-1 !font-semibold text-brand underline-offset-2 hover:underline",
        className,
      )}
      data-testid="official-site-link"
    >
      <span className="truncate">{t("officialWebsite")}</span>
      <ExternalLink size={12} aria-hidden="true" className="shrink-0" />
    </a>
  );
}
