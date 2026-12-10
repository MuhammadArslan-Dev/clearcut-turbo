import Image from "next/image";
import Skeleton from "@clearcut/ui/skeleton";
import MainContainer from "@/components/ui/main-container";
import OnboardingBackdrop from "./OnboardingBackdrop";

/**
 * Shown by ProtectedPage (as its `fallback`) only on the onboarding route, for the brief window before `tokenReady`
 * flips true. It mirrors the redesigned LanguageStep (design B, 2026-12-10) so nothing jumps when the real step swaps
 * in: the same backdrop component, the same wrapper classes, the real logo, and each text line / card sized to the
 * real one (heading-xlarge ~34px line, heading-large, body-medium ~20px; desktop cards are vertical with an 80px
 * artwork, the phone rows have a 40px artwork). Keep it in step with steps/LanguageStep.tsx when that changes.
 */
export default function OnboardingSkeleton() {
  return (
    <OnboardingBackdrop>
      <MainContainer maxWidth={"max-w-[850px]"} padding="md:pt-10">
        <div className="px-3 py-4 space-y-3">
          <div className="flex flex-col gap-8 items-center">
            {/* Logo + "Welcome to Clear Cutoff" — same wrapper as LanguageStep */}
            <div className="px-4 pt-4 flex flex-col items-center gap-4">
              <Image
                src={"/logos/clear_cutoff_logo.png"}
                width={239}
                height={48}
                alt="Clear Cutoff"
                className="h-9 w-auto md:h-10"
                priority
                unoptimized
              />
              <Skeleton variant="rectangular" width={300} height={34} borderRadius={4} />
            </div>
            {/* "Choose Language" heading + description — same wrapper */}
            <div className="px-4 py-3 flex flex-col items-center">
              <Skeleton variant="rectangular" width={200} height={28} borderRadius={4} />
              <Skeleton variant="rectangular" width={190} height={20} borderRadius={4} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 py-4 md:grid-cols-3 md:gap-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-[var(--surface-border-gray-subtle)] bg-white px-4 py-3 md:flex-col md:bg-[color-mix(in_srgb,var(--color-primary-bg-soft)_55%,white)] md:px-4 md:py-7"
              >
                <div className="h-10 w-12 shrink-0 md:h-20 md:w-24">
                  <Skeleton variant="rectangular" width="100%" height="100%" borderRadius={8} />
                </div>
                <div className="flex-1 md:flex-none">
                  <Skeleton variant="rectangular" width={70} height={22} borderRadius={4} />
                </div>
                <div className="size-5 shrink-0 rounded-full border-2 border-[var(--surface-border-gray-subtle)] md:size-6" />
              </div>
            ))}
          </div>
        </div>

        <div className="py-2 px-4 bg-white fixed bottom-0 left-0 right-0 md:bg-transparent md:static md:bottom-auto md:left-auto md:right-auto">
          <Skeleton variant="rectangular" width="100%" height={44} borderRadius={999} />
        </div>
      </MainContainer>
    </OnboardingBackdrop>
  );
}
