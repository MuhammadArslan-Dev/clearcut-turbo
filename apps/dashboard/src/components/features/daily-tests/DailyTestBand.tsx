"use client";

import Image from "next/image";

export interface DailyTestBandProps {
  /** White heading inside the band (the page's desktop h1). */
  title: string;
  /** White subtitle under the heading. */
  subtitle: string;
}

/**
 * Desktop-only blue hero band for the Daily Tests pages. Same background as the
 * Referral page's top banner (`referral/ReferralHome.tsx`): a deep
 * `--color-brand-dark` base with a brighter `--color-brand` glow at 80% / 30%.
 * White title + subtitle on the left, the clipboard illustration on the glow
 * side. Hidden on phones — those use the shared `MobilePageHeader` app bar.
 */
export default function DailyTestBand({ title, subtitle }: DailyTestBandProps) {
  return (
    <section className="relative hidden min-h-[150px] overflow-hidden bg-[var(--color-brand-dark)] text-white md:flex md:items-center md:rounded-2xl">
      {/* Decorative glow — same layer as the referral banner. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_30%,var(--color-brand)_0%,transparent_55%)] opacity-70"
      />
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
        className="pointer-events-none absolute -bottom-3 right-8 z-10 h-[168px] w-[168px] object-contain drop-shadow-md"
      />
    </section>
  );
}
