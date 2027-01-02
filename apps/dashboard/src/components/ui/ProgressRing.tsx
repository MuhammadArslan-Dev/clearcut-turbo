"use client";

export interface ProgressRingProps {
  completed: number;
  total: number;
  /** Outer diameter in px. */
  size?: number;
  /** Ring thickness in viewBox units (drawn in a 100x100 box). */
  strokeWidth?: number;
  className?: string;
}

/**
 * Plain "x / y" progress ring. Unlike `ScoreRing` it has no performance tiers: a ring at 0 stays
 * neutral instead of turning red, because "nothing done yet" is not a bad score. Colours are tokens only.
 */
export default function ProgressRing({
  completed,
  total,
  size = 88,
  strokeWidth = 8,
  className,
}: ProgressRingProps) {
  const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((completed / total) * 100))) : 0;
  const r = 50 - strokeWidth / 2;
  const circumference = 2 * Math.PI * r;

  return (
    <div
      className={`relative shrink-0 ${className ?? ""}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${completed} / ${total}`}
    >
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-border-gray-subtle)" strokeOpacity={0.7} strokeWidth={strokeWidth} />
        {pct > 0 && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - pct / 100)}
            className="cc-progress-ring-arc"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="heading-small !font-bold text-surface-gray-normal">
          {completed} / {total}
        </span>
      </div>
      <style>{`
        .cc-progress-ring-arc { transition: stroke-dashoffset 700ms ease-out; }
        @media (prefers-reduced-motion: reduce) { .cc-progress-ring-arc { transition: none; } }
      `}</style>
    </div>
  );
}
