"use client";

import type { ReactNode } from "react";
import clsx from "clsx";
import { Link } from "@/i18n/navigation";
import { useLinkPrefetch } from "@/hooks/useAllowPrefetch";

/**
 * One "today's goal" row (phase 169). A goal that can be opened is a real `<a href>`: prefetched when it scrolls
 * into view, ctrl/cmd-click and new tab work, and it works before hydration. `onOpen` still runs first for the
 * synchronous side effects (the `Cutoff Meter Action Clicked` event, the pending state). A goal with nothing to open
 * (`href` null: "all done" / no course) is a disabled button, like before. While another goal is opening (`busy`),
 * a second tap is swallowed (double tap = one navigation).
 */
export default function GoalRowShell({
  href,
  busy,
  onOpen,
  className,
  label,
  goalKey,
  children,
}: {
  href: string | null;
  busy: boolean;
  /** `samePage` is false for a ctrl/cmd/shift/middle click (a new tab): no pending state then, this page stays. */
  onOpen: (samePage: boolean) => void;
  className: string;
  label: string;
  goalKey?: string;
  children: ReactNode;
}) {
  const prefetch = useLinkPrefetch();

  if (!href) {
    return (
      <button type="button" disabled aria-label={label} data-goal={goalKey} className={className}>
        {children}
      </button>
    );
  }
  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-label={label}
      aria-disabled={busy || undefined}
      data-goal={goalKey}
      className={clsx(className, busy && "pointer-events-none")}
      onClick={(e) => {
        if (busy) {
          e.preventDefault();
          return;
        }
        onOpen(e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey);
      }}
    >
      {children}
    </Link>
  );
}
