"use client";

import { useId, useMemo } from "react";

/**
 * Performance tier derived from a score percentage. Pure, UI-framework-free so
 * it can be reused anywhere a score needs a colour/label/illustration.
 *
 *  - strong  (>= 70%): green  — "Excellent! Great work"      — trophy
 *  - normal  (40..69%): amber — "Good effort - keep improving" — trophy
 *  - weak    (< 40%):  red    — "Keep practicing..."          — mountain
 *
 * `color` / `colorEnd` are design-token references (never literals) used for
 * the ring gradient and the centred numbers. `label` is the i18n sub-key under
 * `DailyTests.history` the caller translates (`t('history.' + tier.label)`).
 */
export type ScoreTierKey = "strong" | "normal" | "weak";

export interface ScoreTier {
  key: ScoreTierKey;
  /** CSS colour, always a `var(--color-*)` token — gradient start + centre text. */
  color: string;
  /** Gradient end colour (token). */
  colorEnd: string;
  /** i18n key under `DailyTests.history` (excellent | goodEffort | keepPracticing). */
  label: "excellent" | "goodEffort" | "keepPracticing";
  /** Hero result message key under `DailyTests.history`. */
  message: "msgExcellent" | "msgGood" | "msgKeep";
  /** Illustration served from /public. */
  illustration: string;
}

const DT_IMG = "/images/daily-test";

export function scoreTier(percent: number): ScoreTier {
  if (percent >= 70) {
    return {
      key: "strong",
      color: "var(--color-success)",
      colorEnd: "var(--color-success-highlight)",
      label: "excellent",
      message: "msgExcellent",
      illustration: `${DT_IMG}/trophy-384.webp`,
    };
  }
  if (percent >= 40) {
    return {
      key: "normal",
      color: "var(--color-warning-subtle)",
      colorEnd: "var(--color-warning-muted)",
      label: "goodEffort",
      message: "msgGood",
      illustration: `${DT_IMG}/trophy-384.webp`,
    };
  }
  return {
    key: "weak",
    color: "var(--color-danger)",
    colorEnd: "var(--color-warning-muted)",
    label: "keepPracticing",
    message: "msgKeep",
    illustration: `${DT_IMG}/mountain-384.webp`,
  };
}

/**
 * Light tinted surface for a tier (or the calm brand tint when there is no
 * score yet): a near-white -> pale-tint gradient plus a hairline border of the
 * same hue. Token-only — colour-mix over `white`, no literals.
 */
export function tierSurface(key?: ScoreTierKey | null): { backgroundImage: string; borderColor: string } {
  const [base, pct] =
    key === "strong"
      ? ["var(--color-success)", 12]
      : key === "normal"
        ? ["var(--color-warning-muted)", 18]
        : key === "weak"
          ? ["var(--color-danger)", 11]
          : ["var(--color-brand)", 9];
  return {
    backgroundImage: `linear-gradient(135deg, white 0%, color-mix(in srgb, ${base} ${pct}%, white) 100%)`,
    borderColor: `color-mix(in srgb, ${base} 22%, white)`,
  };
}

export interface ScoreRingProps {
  /** Raw score (e.g. 3). Shown as "3 / 10" under the percent when `total` is given. */
  score?: number;
  /** Total questions (e.g. 10). */
  total?: number;
  /** Explicit percentage; derived from score/total when omitted. */
  percent?: number;
  /** Outer diameter in px. */
  size?: number;
  /** Ring thickness in viewBox units (the ring is drawn in a 100x100 box). */
  strokeWidth?: number;
  /** Fill the parent instead of using `size` — lets the caller size it responsively with classes. */
  fill?: boolean;
  className?: string;
}

/**
 * SVG circular progress ring, colour-coded by performance tier with a soft
 * gradient arc. The centre shows the percent (big, in the tier colour) over a
 * divider and the raw score ("3 / 10"). The arc fills in unless the user
 * prefers reduced motion.
 */
export default function ScoreRing({
  score,
  total,
  percent,
  size = 136,
  strokeWidth = 11,
  fill = false,
  className,
}: ScoreRingProps) {
  const gradId = useId();
  const pct = useMemo(() => {
    if (typeof percent === "number") return Math.max(0, Math.min(100, Math.round(percent)));
    if (typeof score === "number" && typeof total === "number" && total > 0) {
      return Math.max(0, Math.min(100, Math.round((score / total) * 100)));
    }
    return 0;
  }, [percent, score, total]);

  const tier = scoreTier(pct);

  // viewBox is a fixed 100x100 unit square; the DOM element is sized via width/height.
  const r = 50 - strokeWidth / 2;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - pct / 100);

  const showScore = typeof score === "number" && typeof total === "number";

  return (
    <div
      className={`relative shrink-0 ${fill ? "h-full w-full" : ""} ${className ?? ""}`}
      style={fill ? undefined : { width: size, height: size }}
      role="img"
      aria-label={showScore ? `${score} / ${total} (${pct}%)` : `${pct}%`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={tier.color} />
            <stop offset="100%" stopColor={tier.colorEnd} />
          </linearGradient>
        </defs>
        {/* Soft track: the tier colour at low opacity, so no extra token is needed. */}
        <circle cx="50" cy="50" r={r} fill="none" stroke={tier.color} strokeOpacity={0.15} strokeWidth={strokeWidth} />
        {/* Gradient progress arc. */}
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="cc-score-ring-arc"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 leading-none">
        {/* Phone: compact centre (18px percent, 12px score) for the ~88px ring; from md the desktop size. */}
        <span className="heading-medium !font-extrabold leading-none md:hidden" style={{ color: tier.color }}>
          {pct}%
        </span>
        <span className="heading-large hidden !font-extrabold leading-none md:block" style={{ color: tier.color }}>
          {pct}%
        </span>
        {showScore && (
          <>
            <span className="my-1 h-px w-3/5 md:my-2" style={{ backgroundColor: "var(--color-border-gray-subtle)" }} aria-hidden="true" />
            <span className="body-small !font-bold leading-none text-surface-gray-normal md:hidden">
              {score} / {total}
            </span>
            <span className="heading-small hidden !font-bold leading-none text-surface-gray-normal md:block">
              {score} / {total}
            </span>
          </>
        )}
      </div>

      <style>{`
        .cc-score-ring-arc { transition: stroke-dashoffset 900ms ease-out; }
        @media (prefers-reduced-motion: reduce) {
          .cc-score-ring-arc { transition: none; }
        }
      `}</style>
    </div>
  );
}
