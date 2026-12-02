"use client";

import Image from "next/image";
import { CheckIcon } from "@/components/ui/icons";

/**
 * Exam logo disc with the small tick badge (Exams tab, phase 145). Real `logo_url`; when an exam has none the
 * disc shows the exam's initials on the brand colour (no placeholder image from another site).
 */
export default function ExamLogo({ src, name, size = 48 }: { src?: string | null; name?: string | null; size?: number }) {
  const initials = (name ?? "").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || "?";
  const badge = Math.max(16, Math.round(size * 0.34));
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      {src ? (
        <Image
          src={src}
          alt=""
          width={size}
          height={size}
          className="rounded-full bg-white object-cover"
          style={{ width: size, height: size }}
        />
      ) : (
        <span
          className="flex items-center justify-center rounded-full bg-brand font-bold text-white"
          style={{ width: size, height: size, fontSize: Math.round(size * 0.28) }}
        >
          {initials}
        </span>
      )}
      <span
        className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-white"
        style={{ width: badge, height: badge }}
      >
        <CheckIcon variant="design" size={badge - 2} />
      </span>
    </span>
  );
}
