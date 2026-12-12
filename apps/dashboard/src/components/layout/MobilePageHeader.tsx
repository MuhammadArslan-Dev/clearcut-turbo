"use client";

import { ArrowIcon } from "@/components/ui/icons";
import { useRouter } from "@/i18n/navigation";

export interface MobilePageHeaderProps {
  /** Bold page title shown beside the back arrow. */
  title: string;
  /** Overrides the default "go back" behaviour entirely. */
  onBack?: () => void;
  /** Destination used when there is no history to pop (default: router.back()). */
  backHref?: string;
  /** Accessible label for the back button (callers pass a translated string). */
  backLabel?: string;
}

/**
 * Reusable mobile top app-bar: a solid deep-blue (`--color-brand-dark`, same as the
 * Referral phone app bar) bar spanning the full width,
 * with a white back arrow and a bold white page title. Phones only
 * (`md:hidden`) — on desktop each page renders inside the dashboard shell and
 * uses its own in-content header (breadcrumb + title) instead.
 *
 * Presentational: copy and navigation come from the caller. Render it as the
 * first child of the page, OUTSIDE the padded `max-w` content container, so the
 * bar reaches both edges of the screen.
 */
export default function MobilePageHeader({ title, onBack, backHref, backLabel }: MobilePageHeaderProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onBack) return onBack();
    if (typeof window !== "undefined" && window.history.length > 1) return router.back();
    if (backHref) return router.pushBack(backHref);
    router.back();
  };

  return (
    // Compact app bar: 40px back button + 4px padding = 48px tall, 16px bold title.
    <header className="sticky top-0 z-10 flex items-center gap-1 bg-[var(--color-brand-dark)] px-2 py-1 text-white shadow-[0_1px_0_var(--color-brand-dark)] md:hidden">
      <button
        type="button"
        onClick={handleBack}
        aria-label={backLabel ?? title}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white active:bg-white/15"
      >
        <ArrowIcon color="currentColor" />
      </button>
      <h1 className="min-w-0 flex-1 truncate heading-small !font-bold text-white">{title}</h1>
    </header>
  );
}
