"use client";

import type { CSSProperties, ReactNode } from "react";

/** The coloured sections of the Exams tab (phase 154, Option 12). Order = order on the page. */
export const BAND_KEYS = ["mine", "soon", "later", "tba", "held"] as const;
export type BandKey = (typeof BAND_KEYS)[number];

/**
 * Per-band colours as CSS variables (values: `--exams-band-*` in the dashboard tokens.css). Children read them:
 * the band itself, its jump chip, and ExamTicket's notches (`--band-bg`, so a notch always matches the band).
 */
export function bandVars(band: BandKey): CSSProperties {
  return {
    "--band-bg": `var(--exams-band-${band}-bg)`,
    "--band-border": `var(--exams-band-${band}-border)`,
    "--band-edge": `var(--exams-band-${band}-edge)`,
    "--band-label": band === "held" ? "var(--exams-band-held-label)" : `var(--exams-band-${band}-edge)`,
  } as CSSProperties;
}

/**
 * One coloured section band (Exams tab, phase 154, Option 12): tinted background, 1px top/bottom border, a 4px
 * coloured edge on the left and a small uppercase label. Holds one or more `ExamSection` rows (pass `onBand`).
 * `data-band` is what the jump chips scroll to and what the scroll-spy watches.
 */
export default function SectionBand({ band, label, children }: { band: BandKey; label: string; children: ReactNode }) {
  return (
    <div
      data-band={band}
      data-exam-group={band === "mine" ? undefined : ""}
      data-testid={`exams-band-${band}`}
      style={bandVars(band)}
      className="relative mt-3.5 border-y border-[var(--band-border)] bg-[var(--band-bg)] pb-3 md:mt-[22px] md:pb-[18px]"
    >
      <i aria-hidden="true" className="absolute inset-y-0 left-0 block w-1 bg-[var(--band-edge)]" />
      <span className="body-xsmall mx-4 -mb-1.5 mt-3 inline-block !font-extrabold uppercase tracking-[0.08em] text-[var(--band-label)] md:mx-9 md:-mb-2.5 md:mt-4">
        {label}
      </span>
      {children}
    </div>
  );
}
