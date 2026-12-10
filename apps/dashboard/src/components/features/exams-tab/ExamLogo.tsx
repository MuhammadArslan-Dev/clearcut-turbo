"use client";

import { useState } from "react";
import Image from "next/image";
import clsx from "clsx";
import { Check } from "lucide-react";

/**
 * Exam logo disc (Exams tab). Geometry copied from the reference `.logo`: circle, inset 3px white ring at 35%,
 * 16px brand tick badge with a 2px white border at the bottom-right corner (-2px). The disc shows the exam's REAL
 * `logo_url` (contain, on white); initials on the brand colour only when there is no logo or it fails to load.
 * `size` = phone size, `mdSize` = desktop size (My exams card 44 / 50). `bordered` = the story circles' 2px white border.
 * `badge={false}` drops the tick badge (the onboarding exam list, where a tick means "selected").
 */
export default function ExamLogo({
  src,
  name,
  size = 48,
  mdSize,
  bordered = false,
  badge = true,
}: {
  src?: string | null;
  name?: string | null;
  size?: number;
  mdSize?: number;
  bordered?: boolean;
  badge?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const initials = (name ?? "").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "?";
  const showImage = !!src && !failed;
  return (
    <span
      className="relative inline-flex h-[var(--s)] w-[var(--s)] shrink-0 md:h-[var(--sm)] md:w-[var(--sm)]"
      style={{ "--s": `${size}px`, "--sm": `${mdSize ?? size}px` } as React.CSSProperties}
      aria-hidden="true"
    >
      <span
        className={clsx(
          "relative flex h-full w-full items-center justify-center overflow-hidden rounded-full",
          showImage ? "bg-white" : "bg-[radial-gradient(circle_at_35%_30%,var(--color-brand-hover),var(--color-brand-dark))] font-bold text-white",
          bordered ? "border-2 border-white" : "border border-gray-200",
        )}
        style={showImage ? undefined : { fontSize: `${Math.round(size * 0.27)}px` }}
      >
        {showImage ? (
          <Image
            src={src!}
            alt=""
            width={Math.max(size, mdSize ?? 0)}
            height={Math.max(size, mdSize ?? 0)}
            className="h-full w-full object-contain"
            onError={() => setFailed(true)}
          />
        ) : (
          initials
        )}
        <span className="pointer-events-none absolute inset-0 rounded-full ring-[3px] ring-inset ring-white/35" />
      </span>
      {badge && (
        <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-brand text-white">
          <Check size={8} strokeWidth={4} aria-hidden="true" />
        </span>
      )}
    </span>
  );
}
