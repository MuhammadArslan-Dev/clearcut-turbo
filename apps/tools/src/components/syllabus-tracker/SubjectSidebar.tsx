"use client";

import { useEffect, useRef } from "react";
import Text from "@clearcut/ui/text";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";
import SubjectIcon from "./SubjectIcon";
import { ChevronRightIcon } from "./trackerIcons";

/** Subject switcher: a slim list beside the chapters on desktop, a
 * side-scrolling row of pills above them on smaller screens. */
export default function SubjectSidebar({
  subjects,
  active,
  onSelect,
  locale = "en",
}: {
  subjects: { name: string; completed: number; total: number }[];
  active: string;
  onSelect: (subject: string) => void;
  locale?: Locale;
}) {
  const t = getSyllabusStrings(locale);
  const rowRef = useRef<HTMLDivElement>(null);

  // Keep the chosen pill fully in view; scrolls the row only, never the page.
  useEffect(() => {
    const row = rowRef.current;
    const pill = row?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!row || !pill) return;
    const r = row.getBoundingClientRect();
    const p = pill.getBoundingClientRect();
    if (p.left < r.left) row.scrollLeft -= r.left - p.left + 16;
    else if (p.right > r.right) row.scrollLeft += p.right - r.right + 16;
  }, [active]);

  return (
    <div className="min-w-0 lg:rounded-xl lg:border lg:border-[var(--color-border-gray-subtle)]/60 lg:bg-white lg:p-2">
      <Text as="h3" variant="body-large" weight="semibold" color="gray-normal" className="hidden px-2 pb-2 pt-1 lg:block">
        {t.subjectsTitle}
      </Text>

      <div
        ref={rowRef}
        role="group"
        aria-label={t.subjectsTitle}
        className="hide-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0"
      >
        {subjects.map((s, i) => {
          const isActive = s.name === active;
          const done = s.total > 0 && s.completed === s.total;
          const countColor = done ? "!text-[var(--color-success-strong)]" : "";
          return (
            <button
              key={s.name}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelect(s.name)}
              className={`flex w-[128px] shrink-0 cursor-pointer flex-col justify-between gap-1 rounded-xl border px-3 py-2 text-left transition-colors lg:w-full lg:flex-row lg:items-center lg:justify-start lg:gap-3 lg:rounded-lg lg:border-0 lg:border-l-4 lg:px-2 ${
                isActive
                  ? "border-brand bg-[var(--color-primary-subtle)]"
                  : "border-[var(--color-border-gray-subtle)]/60 bg-white lg:border-transparent lg:hover:bg-[var(--color-gray-bg-soft)]"
              }`}
            >
              <span className="hidden lg:block">
                <SubjectIcon name={s.name} index={i} size={32} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col justify-between gap-1 lg:gap-0">
                <Text as="span" variant="body-small" weight="semibold" color="gray-normal" className="line-clamp-2 break-words">
                  {s.name}
                </Text>
                <Text as="span" variant="body-small" color="gray-muted" className={`lg:hidden ${countColor}`}>
                  {s.completed}/{s.total}
                </Text>
                <Text as="span" variant="body-small" color="gray-muted" className={`hidden lg:block ${countColor}`}>
                  {t.chaptersCount(s.completed, s.total)}
                </Text>
              </span>
              <span aria-hidden="true" className={`hidden lg:block ${isActive ? "text-brand" : "text-text-gray-muted"}`}>
                <ChevronRightIcon />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
