/**
 * Phase 163 design pass: one size + colour scale for every referral CTA, so
 * buttons and links look the same on every referral screen and match the
 * app's main CTAs (Learn "Continue Free Learning" / "Start Today's Test":
 * full pill, 48 px, bold). Links stay `Link` (DEVELOPMENT_RULES 2.1); this is
 * only their look. Tokens only.
 */
type Tone = "brand" | "success" | "soft" | "outline" | "disabled";
type Size = "lg" | "sm";

const SIZE: Record<Size, string> = {
  lg: "min-h-12 px-5 body-large gap-2",
  sm: "min-h-9 px-4 body-small gap-1",
};

const TONE: Record<Tone, string> = {
  brand: "bg-brand text-white hover:bg-[var(--color-brand-hover)]",
  success: "bg-[var(--color-success)] text-white hover:bg-[var(--color-success-strong)]",
  soft: "bg-[var(--color-primary-bg-soft)] text-brand hover:bg-[var(--color-primary-subtle)]",
  outline: "border-[1.5px] border-[var(--border-gray-subtle)] bg-white text-surface-gray-normal hover:bg-[var(--background-gray-subtle)]",
  disabled: "bg-[var(--color-text-gray-disabled)] text-white",
};

export function cta(tone: Tone, size: Size = "lg", block = size === "lg"): string {
  return [
    block ? "flex w-full" : "inline-flex",
    "shrink-0 cursor-pointer items-center justify-center rounded-full !font-bold transition-colors disabled:opacity-60",
    SIZE[size],
    TONE[tone],
  ].join(" ");
}
