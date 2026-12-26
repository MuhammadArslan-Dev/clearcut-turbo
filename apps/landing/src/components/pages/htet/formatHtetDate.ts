import type { Locale } from "@/lib/i18n/config";

const INTL_LOCALE: Record<Locale, string> = { en: "en-GB", hi: "hi-IN", mr: "en-GB" };

/** "2026-12-25" -> "25 Dec 2026" (en, and mr which shows English copy), "25 दिसं 2026" (hi). */
export function formatHtetDate(isoDate: string, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}
