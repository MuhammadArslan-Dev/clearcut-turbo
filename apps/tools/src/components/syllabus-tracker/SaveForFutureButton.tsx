"use client";

import { Button } from "@clearcut/ui/button";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Explicit "Save for Future" action for one tracker. Deliberately dumb: the
 * parent decides whether a click needs a login first — this only reflects
 * the status it's told about ("saved" means the account copy matches what's
 * on screen right now, and reverts to idle the moment a chapter changes). */
export default function SaveForFutureButton({
  status,
  onSave,
  locale = "en",
}: {
  status: SaveStatus;
  onSave: () => void;
  locale?: Locale;
}) {
  const t = getSyllabusStrings(locale);

  // The button keeps its place in every state; an error appears under it.
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 md:min-w-[180px] md:flex-none">
      {status === "saved" ? (
        <Button variant="soft" color="success" fullWidth disabled className="min-h-[40px]">
          ✓ {t.savedToAccount}
        </Button>
      ) : (
        <Button
          variant="solid"
          color="primary"
          fullWidth
          className="min-h-[40px]"
          loading={status === "saving"}
          disabled={status === "saving"}
          onClick={onSave}
        >
          {status === "saving" ? t.saving : t.saveForFuture}
        </Button>
      )}
      {status === "error" && (
        <span role="alert" className="body-small text-center text-[var(--color-danger)]">
          {t.saveFailed}
        </span>
      )}
    </div>
  );
}
