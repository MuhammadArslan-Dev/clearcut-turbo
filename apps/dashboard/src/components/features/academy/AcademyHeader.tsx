"use client";

import { MapPin } from "lucide-react";
import { useAcademy } from "./useAcademy";

/** Academy name and place at the top of the blue course card on Learn (academy accounts only; nothing for a normal learner). */
export default function AcademyHeader({ className = "" }: { className?: string }) {
  const academy = useAcademy();
  if (!academy) return null;

  return (
    <div className={`flex items-center gap-3 ${className}`} data-testid="academy-header">
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-[15px] font-bold text-brand"
        aria-hidden="true"
      >
        {academy.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={academy.logo} alt="" className="h-full w-full object-cover" />
        ) : (
          academy.initials
        )}
      </span>
      <div className="min-w-0">
        <p className="heading-small !font-bold truncate text-white">{academy.name}</p>
        {academy.location && (
          <p className="body-small flex items-center gap-1 text-white/90">
            <MapPin size={13} aria-hidden="true" className="shrink-0" />
            <span className="truncate">{academy.location}</span>
          </p>
        )}
      </div>
    </div>
  );
}
