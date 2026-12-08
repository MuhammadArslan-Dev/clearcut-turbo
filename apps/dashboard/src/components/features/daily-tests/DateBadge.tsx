"use client";

import { useLocale } from "next-intl";

// en-US so the month reads "Dec", matching the approved design.
const DATE_LOCALES: Record<string, string> = { en: "en-US", hi: "hi-IN", mr: "mr-IN" };

export interface DateBadgeProps {
  /** ISO date string "YYYY-MM-DD". */
  date: string;
  /** lg = the Today card (64px), md = list rows (56px). */
  size?: "md" | "lg";
}

/**
 * A soft-blue calendar-style date tile (day number over the short month) used on
 * the Daily Tests list — the "date-circle badge" from the approved design.
 * Brand-tinted, tokens only.
 */
export default function DateBadge({ date, size = "md" }: DateBadgeProps) {
  const locale = useLocale();
  const dateLocale = DATE_LOCALES[locale] ?? "en-US";
  const [y, m, d] = date.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  const shortMonth = new Intl.DateTimeFormat(dateLocale, { month: "short" }).format(dateObj);

  const box = size === "lg" ? "h-16 w-16" : "h-14 w-14";
  const dayCls = size === "lg" ? "heading-medium" : "heading-small";

  return (
    <div className={`relative flex ${box} shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl bg-brand/9`}>
      {/* Calendar header strip to read as a date tile. */}
      <span className="absolute inset-x-0 top-0 h-2 bg-brand/25" aria-hidden="true" />
      <span className={`${dayCls} mt-1.5 !font-bold leading-none text-brand`}>{dateObj.getDate()}</span>
      <span className="body-xsmall mt-0.5 !font-semibold uppercase leading-none text-brand">{shortMonth}</span>
    </div>
  );
}
