"use client";

import { memo } from "react";
import { Quote } from "lucide-react";
import Text from "@clearcut/ui/text";
import { MainAppLogo } from "@/components/ui/icons";

type AttemptTopbarProps = {
  /** e.g. "Full Length Test – CTET (16 Sep 2026)" */
  title: React.ReactNode;
  /** e.g. "150 Questions • 150 Marks • 2 Hours 30 Minutes" */
  meta?: React.ReactNode;
  /** Motivation line shown in the middle on wide screens. */
  quote?: React.ReactNode;
  /** Right-hand controls (language, End Test, fullscreen, avatar…). */
  actions: React.ReactNode;
  /** Slimmer header (smaller logo, minimal padding) — used by the full exam page. */
  compact?: boolean;
  /**
   * Compact timer pill (`<LiveTimeLeft variant="pill"/>`). One element only (it owns the countdown):
   * on phones it sits at the right of the header's second row, from `md` up before the actions.
   */
  timer?: React.ReactNode;
  /** Phones only: "Mark for Review" on the left of the header's second row (next to the timer). */
  mobileMark?: React.ReactNode;
  /** Thin progress row under the header (`<AttemptProgress variant="thin"/>`). */
  progress?: React.ReactNode;
};

/**
 * The header shared by every full-screen attempt page (full-length exam, Daily Test, Practice Test):
 * logo | test title + meta | quote | timer | action controls.
 * Phones (approved compact design, 2026-12-11): row 1 = brand + title | actions, row 2 = Mark for Review | timer,
 * then the thin progress bar.
 */
function AttemptTopbar({ title, meta, quote, actions, compact = false, timer, mobileMark, progress }: AttemptTopbarProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div
        className={`flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 md:flex-nowrap md:justify-between md:gap-3 md:px-6 ${
          compact ? "md:h-[49px] md:py-0" : "md:h-14 md:py-0"
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-4 md:flex-none">
          <div className="hidden shrink-0 md:block">
            <MainAppLogo width={130} height={33} />
          </div>
          <div className="hidden h-8 w-px bg-gray-200 md:block" />
          <div className="min-w-0">
            <div className="md:hidden">
              <MainAppLogo width={108} height={26} />
            </div>
            <Text as="p" variant="body-medium" weight="semibold" color="gray-normal" className="truncate max-md:!text-[13px]">
              {title}
            </Text>
            {meta && (
              <Text as="p" variant="body-small" color="gray-muted" className="hidden truncate sm:block">
                {meta}
              </Text>
            )}
          </div>
        </div>

        {quote && (
          <div className="hidden flex-1 items-center justify-center gap-2 px-4 xl:flex">
            <Quote size={16} className="shrink-0 text-brand" />
            <Text as="p" variant="body-small" className="italic text-surface-gray-muted">
              {quote}
            </Text>
          </div>
        )}

        {(timer || mobileMark) && (
          <div className="order-3 flex basis-full items-center justify-between md:order-2 md:contents">
            {mobileMark && <div className="md:hidden">{mobileMark}</div>}
            {timer && <div className="ml-auto">{timer}</div>}
          </div>
        )}

        <div className="order-2 flex shrink-0 items-center gap-2 md:order-3 md:gap-3">{actions}</div>
      </div>
      {progress && <div className="flex items-center border-t border-slate-100 px-3 py-2 md:px-6 md:py-1.5">{progress}</div>}
    </header>
  );
}

export default memo(AttemptTopbar);
