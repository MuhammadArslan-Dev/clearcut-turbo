"use client";

import { useState } from "react";
import Text from "@clearcut/ui/text";
import Skeleton from "@clearcut/ui/skeleton";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";
import { SOFT_BORDER } from "./styles";
import { BackIcon, CapIcon, ChevronRightIcon, ListIcon } from "./trackerIcons";

/** A tap this soon after a row appears is the second half of a double tap on
 * the previous screen (one tap moves forward, so the next row can already be
 * under the finger) — ignored, or it would skip a level. */
const DOUBLE_TAP_GUARD_MS = 400;

/** One choice on the Paper / Level / subject steps: one tap moves forward. */
export function OptionRow({
  title,
  subtitle,
  isAll,
  onSelect,
}: {
  title: string;
  subtitle: string;
  /** The "track everything" row (list icon instead of the cap). */
  isAll?: boolean;
  onSelect: () => void;
}) {
  const [shownAt] = useState(() => Date.now());

  return (
    <button
      type="button"
      onClick={() => {
        if (Date.now() - shownAt >= DOUBLE_TAP_GUARD_MS) onSelect();
      }}
      className={`cc-step-in group flex min-h-[72px] cursor-pointer items-center gap-4 rounded-xl ${SOFT_BORDER} bg-white px-4 py-3 text-left transition-colors hover:border-brand`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-subtle)] text-brand [&>svg]:h-5 [&>svg]:w-5">
        {isAll ? <ListIcon /> : <CapIcon />}
      </span>
      <span className="min-w-0 flex-1">
        <Text as="span" variant="body-medium" weight="semibold" color="gray-normal" className="block group-hover:text-brand">
          {title}
        </Text>
        <Text as="span" variant="body-small" color="gray-muted" className="block">
          {subtitle}
        </Text>
      </span>
      <span aria-hidden="true" className="shrink-0 text-text-gray-subtle">
        <ChevronRightIcon />
      </span>
    </button>
  );
}

export const OPTION_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4";

/** `tall`: a deep link is still walking down to its screen — keep the footer
 * below the fold so it doesn't jump between the loading states. */
export function PickerSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className={`${OPTION_GRID} ${tall ? "min-h-screen content-start" : ""}`}>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} variant="rectangular" width="100%" height={72} borderRadius={12} />
      ))}
    </div>
  );
}

/** Back link, title, one line, then the options and the "saved here" note. */
export function PickerLayout({
  backLabel,
  onBack,
  title,
  hint,
  locale,
  children,
}: {
  backLabel: string;
  onBack: () => void;
  title: string;
  hint: string;
  locale: Locale;
  children: React.ReactNode;
}) {
  const t = getSyllabusStrings(locale);

  return (
    <div className="cc-step-in flex flex-col gap-4 pb-6">
      <button type="button" onClick={onBack} className="body-small flex w-fit items-center gap-1.5 py-1 !font-medium text-brand hover:underline">
        <BackIcon /> {backLabel}
      </button>
      <div>
        <Text as="h2" variant="heading-small" weight="semibold" color="gray-normal">
          {title}
        </Text>
        <Text as="p" variant="body-small" color="gray-muted" className="mt-1">
          {hint}
        </Text>
      </div>
      {children}
      <Text as="p" variant="body-small" color="gray-muted" className="pt-2 text-center">
        {t.browserSavedNote}
      </Text>
    </div>
  );
}
