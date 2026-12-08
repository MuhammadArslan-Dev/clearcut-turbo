"use client";

import { useLocale } from "next-intl";

// en-US so the month reads "Dec", matching the approved design.
const DATE_LOCALES: Record<string, string> = { en: "en-US", hi: "hi-IN", mr: "mr-IN" };

export interface DateBadgeProps {
  /** ISO date string "YYYY-MM-DD". */
  date: string;
  /**
   * lg = the Today card: a calendar tile (top strip + binding rings), 64px on
   * phones / 76px from md. md = list rows: a plain light-blue tile, 56px / 64px.
   */
  size?: "md" | "lg";
}

/**
 * The soft-blue date badge from the approved Daily Tests design (day number
 * over the short month). Brand-tinted via colour-mix, tokens only.
 */
export default function DateBadge({ date, size = "md" }: DateBadgeProps) {
  const locale = useLocale();
  const dateLocale = DATE_LOCALES[locale] ?? "en-US";
  const [y, m, d] = date.split("-").map(Number);
  const dateObj = new Date(y, m - 1, d);
  const shortMonth = new Intl.DateTimeFormat(dateLocale, { month: "short" }).format(dateObj);
  const day = String(dateObj.getDate()).padStart(2, "0");

  const isCalendar = size === "lg";
  const box = isCalendar ? "h-16 w-16 md:h-[76px] md:w-[76px]" : "h-14 w-14 md:h-16 md:w-16";

  return (
    <div className={`relative ${box} shrink-0`}>
      {isCalendar && (
        // Binding rings above the tile.
        <span className="absolute -top-1.5 inset-x-0 z-10 flex justify-center gap-5 md:gap-6" aria-hidden="true">
          <span className="h-3 w-1.5 rounded-full bg-brand" />
          <span className="h-3 w-1.5 rounded-full bg-brand" />
        </span>
      )}
      <div
        className="flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-2xl border-[1.5px]"
        style={{
          backgroundColor: "color-mix(in srgb, var(--color-brand) 12%, white)",
          borderColor: "color-mix(in srgb, var(--color-brand) 28%, white)",
        }}
      >
        {isCalendar && <span className="h-2.5 w-full shrink-0 bg-brand" aria-hidden="true" />}
        <span className={`flex flex-1 flex-col items-center justify-center leading-none ${isCalendar ? "-mt-0.5" : ""}`}>
          <span className={`${isCalendar ? "heading-2xxlarge" : "heading-xlarge"} !font-extrabold leading-none text-surface-gray-normal`}>
            {day}
          </span>
          <span className={`${isCalendar ? "body-large" : "body-medium"} mt-0.5 !font-bold uppercase leading-none text-surface-gray-normal`}>
            {shortMonth}
          </span>
        </span>
      </div>
    </div>
  );
}
