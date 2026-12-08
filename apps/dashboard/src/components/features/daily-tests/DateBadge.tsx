"use client";

import { useLocale } from "next-intl";

// en-US so the month reads "Dec", matching the approved design.
const DATE_LOCALES: Record<string, string> = { en: "en-US", hi: "hi-IN", mr: "mr-IN" };

export interface DateBadgeProps {
  /** ISO date string "YYYY-MM-DD". */
  date: string;
  /**
   * lg = the Today card: a calendar tile (top strip + binding rings), 48px on
   * phones / 60px from md. md = list rows: a plain light-blue tile, 44px / 52px.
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
  // Compact on phones (48px / 44px); from md the calmer desktop size (60px / 52px).
  const box = isCalendar ? "h-12 w-12 md:h-[60px] md:w-[60px]" : "h-11 w-11 md:h-[52px] md:w-[52px]";

  return (
    <div className={`relative isolate ${box} shrink-0`}>
      {isCalendar && (
        // Binding rings above the tile. No z-index and the badge is `isolate`d, so it can never paint
        // above the sticky page header (the rings used to be z-10 = same as the header).
        <span className="absolute -top-1.5 inset-x-0 flex justify-center gap-3.5 md:gap-4" aria-hidden="true">
          <span className="h-3 w-1.5 rounded-full bg-brand" />
          <span className="h-3 w-1.5 rounded-full bg-brand" />
        </span>
      )}
      <div
        className="flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-lg border-[1.5px]"
        style={{
          backgroundColor: "color-mix(in srgb, var(--color-brand) 12%, white)",
          borderColor: "color-mix(in srgb, var(--color-brand) 28%, white)",
        }}
      >
        {isCalendar && <span className="h-2 w-full shrink-0 bg-brand md:h-2" aria-hidden="true" />}
        <span className={`flex flex-1 flex-col items-center justify-center leading-none ${isCalendar ? "-mt-0.5" : ""}`}>
          {/* Phone (compact: 20px / 18px number, 10px month) */}
          <span className={`${isCalendar ? "heading-large" : "heading-medium"} !font-extrabold leading-none text-surface-gray-normal md:hidden`}>
            {day}
          </span>
          <span className="body-xsmall mt-0.5 !font-bold uppercase leading-none text-surface-gray-normal md:hidden">
            {shortMonth}
          </span>
          {/* Desktop (calmer scale) */}
          <span className={`${isCalendar ? "heading-large" : "heading-medium"} hidden !font-extrabold leading-none text-surface-gray-normal md:block`}>
            {day}
          </span>
          <span className="body-xsmall mt-0.5 hidden !font-bold uppercase leading-none text-surface-gray-normal md:block">
            {shortMonth}
          </span>
        </span>
      </div>
    </div>
  );
}
