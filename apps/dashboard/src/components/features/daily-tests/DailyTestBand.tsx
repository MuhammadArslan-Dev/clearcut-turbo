"use client";

import Image from "next/image";

export interface DailyTestBandProps {
  /** White heading inside the band (the page's desktop h1). */
  title: string;
  /** White subtitle under the heading. */
  subtitle: string;
}

/**
 * Desktop-only rounded blue hero band (approved Daily Tests design): brand blue
 * fading to a lighter brand on the right with a soft highlight, a white title +
 * subtitle, and the clipboard illustration on the right edge. Hidden on phones —
 * those use the shared `MobilePageHeader` app bar. Token-only colours.
 */
export default function DailyTestBand({ title, subtitle }: DailyTestBandProps) {
  return (
    <div
      className="relative hidden min-h-[150px] overflow-hidden rounded-2xl md:flex md:items-center"
      style={{
        backgroundImage: [
          "radial-gradient(120% 140% at 88% 120%, color-mix(in srgb, white 28%, transparent) 0%, transparent 55%)",
          "linear-gradient(100deg, var(--color-brand) 0%, var(--color-brand) 45%, color-mix(in srgb, var(--color-brand) 72%, white) 100%)",
        ].join(", "),
      }}
    >
      <div className="relative z-10 min-w-0 py-7 pl-9 pr-[220px]">
        {/* Desktop page h1 (the phone app bar carries the h1 on mobile). */}
        <h1 className="heading-2xxlarge !font-bold leading-tight text-white">{title}</h1>
        <p className="heading-small mt-1.5 !font-normal text-white/90">{subtitle}</p>
      </div>
      <Image
        src="/images/daily-test/clipboard-384.webp"
        alt=""
        width={180}
        height={180}
        aria-hidden="true"
        priority
        unoptimized
        className="pointer-events-none absolute -bottom-3 right-8 h-[168px] w-[168px] object-contain drop-shadow-md"
      />
    </div>
  );
}
