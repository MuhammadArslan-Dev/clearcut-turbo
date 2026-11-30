"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Text from "@clearcut/ui/text";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";

/** Slim account strip above the tracker. Logged in: "you're logged in" +
 * Log out (drops the token only — every tracker on this browser stays put).
 * Logged out: a prompt to log in and load trackers saved earlier, shown only
 * on the screens where that list would appear (`showLoginPrompt`). */
export default function AccountBar({
  loggedIn,
  showLoginPrompt,
  onLogin,
  onLogout,
  compact = false,
  locale = "en",
}: {
  loggedIn: boolean;
  showLoginPrompt: boolean;
  onLogin: () => void;
  onLogout: () => void;
  /** After an exam is chosen: only a small "Log out" link in the header. */
  compact?: boolean;
  locale?: Locale;
}) {
  const t = getSyllabusStrings(locale);
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

  useEffect(() => setHeaderSlot(document.getElementById("cc-header-slot")), []);

  if (compact) {
    if (!loggedIn || !headerSlot) return null;
    return createPortal(
      <button type="button" onClick={onLogout} className="body-small py-2 !font-medium text-brand hover:underline">
        {t.logoutLabel}
      </button>,
      headerSlot,
    );
  }

  if (loggedIn) {
    return (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--color-success-bg-soft)] px-4 py-2">
        <Text as="p" variant="body-small" color="gray-normal">
          {t.signedInNote}
        </Text>
        <button type="button" onClick={onLogout} className="text-sm font-medium text-brand hover:underline">
          {t.logoutLabel}
        </button>
      </div>
    );
  }

  if (!showLoginPrompt) return null;

  return (
    <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-[var(--color-primary-subtle)] px-3 py-2 md:mb-6 md:px-6 md:py-3">
      <Text as="p" variant="body-small" color="gray-normal" className="min-w-0">
        {t.loginToLoadPrompt}
      </Text>
      <button type="button" onClick={onLogin} className="body-small shrink-0 py-1 !font-semibold text-brand hover:underline">
        {t.loginLabel}
      </button>
    </div>
  );
}
