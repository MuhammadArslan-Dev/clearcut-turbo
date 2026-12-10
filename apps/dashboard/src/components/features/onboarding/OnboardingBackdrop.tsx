import type { ReactNode } from "react";

/**
 * The soft blue page background + dot grid of the onboarding language step (ChatGPT design B, 2026-12-10).
 * One component so the real step (steps/LanguageStep.tsx) and the refresh skeleton (OnboardingSkeleton.tsx) can never
 * drift apart: both render exactly this shell. Colours come from the brand token only (no hex).
 */
export default function OnboardingBackdrop({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative w-full h-dvh overflow-hidden"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 60% 40% at 8% 18%, color-mix(in srgb, var(--color-brand) 9%, white), transparent 70%), radial-gradient(ellipse 55% 45% at 95% 95%, color-mix(in srgb, var(--color-brand) 12%, white), transparent 70%), linear-gradient(180deg, color-mix(in srgb, var(--color-brand) 3%, white), color-mix(in srgb, var(--color-brand) 7%, white))",
      }}
    >
      {/* Soft dot grid, top right, wide screens only. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-24 top-16 hidden h-24 w-24 opacity-70 md:block"
        style={{
          backgroundImage: "radial-gradient(circle, color-mix(in srgb, var(--color-brand) 28%, white) 2px, transparent 2.5px)",
          backgroundSize: "24px 24px",
        }}
      />
      {children}
    </div>
  );
}
