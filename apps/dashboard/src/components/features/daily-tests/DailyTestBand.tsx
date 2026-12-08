"use client";

import Image from "next/image";

export interface DailyTestBandProps {
  /** White heading inside the band (the page's desktop h1). */
  title: string;
  /** White subtitle under the heading. */
  subtitle: string;
}

/**
 * Desktop-only rounded blue hero band (Learn/Profile visual language): a brand
 * gradient banner with a white title + subtitle and the clipboard illustration
 * on the right. Hidden on phones — those use the shared `MobilePageHeader`
 * app bar instead. Colours are tokens only.
 */
export default function DailyTestBand({ title, subtitle }: DailyTestBandProps) {
  return (
    <div
      className="relative hidden overflow-hidden rounded-2xl md:block"
      style={{
        background: "linear-gradient(90deg, var(--color-brand), var(--color-brand-dark))",
      }}
    >
      <div className="relative flex items-center justify-between gap-4 px-7 py-6">
        <div className="min-w-0">
          {/* Desktop page h1 (the phone app bar carries the h1 on mobile). */}
          <h1 className="heading-large !font-bold text-white">{title}</h1>
          <p className="body-large mt-1 text-white/85">{subtitle}</p>
        </div>
        <Image
          src="/images/daily-test/clipboard.webp"
          alt=""
          width={96}
          height={96}
          aria-hidden="true"
          className="h-20 w-20 shrink-0 object-contain drop-shadow-sm lg:h-24 lg:w-24"
        />
      </div>
    </div>
  );
}
