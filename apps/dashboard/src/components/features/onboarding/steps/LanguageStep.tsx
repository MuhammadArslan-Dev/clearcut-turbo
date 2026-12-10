// app/onboarding/steps/LanguageStep.tsx
import React, { useEffect, useState } from "react";
import Image from "next/image";
import { highlightTextUtil } from "@/utils/text/highlightTextUtil";
import { Check } from "lucide-react";
import MainContainer from "@/components/ui/main-container";
import { StepProps } from "@/types/onboarding/onboarding";
import { useTranslations } from "next-intl";
import useLanguageSwitch from "@/hooks/useLanguageSwitch";
import { trackEvent } from "@/lib/analytics/browser";
import { AppLanguageCode } from "@/lib/analytics/events/onboarding";
import useButtonArrowAnimation from "@/hooks/useButtonArrowAnimation";
import { useSearchParams } from "next/navigation";
import OptionSelectionCard from "@/components/ui/cards/option-selection-card";
import MainButton from "@/components/ui/button/main-button";

// Phase: onboarding language step redesign (ChatGPT "variation B", picked 2026-12-10): three tinted cards with an
// icon each, a clear selected state, and no exam-specific marketing (the app is not only for CTET / HTET / UPTET).
const LANGUAGES = [
  { id: "हिंदी", title: "हिंदी", code: "hi", art: "/images/onboarding/lang-hindi.webp", tint: "var(--color-danger-bg-soft)" },
  { id: "English", title: "English", code: "en", art: "/images/onboarding/lang-english.webp", tint: "var(--color-primary-bg-soft)" },
  { id: "मराठी", title: "मराठी", code: "mr", art: "/images/onboarding/lang-marathi.webp", tint: "var(--color-success-bg-soft)" },
];

export default function LanguageStep({
  data,
  steps,
  currentStep,
  updateData,
  goNext,
  goBack,
  isFirst,
}: StepProps) {
  const { switchLanguage } = useLanguageSwitch();
  const searchParams = useSearchParams();

  const selectLanguage = (lang: {
    id: string;
    title: string;
    code: string;
  }) => {
    // The switch is a full page reload, and OnboardingWizard starts every
    // mount from a clean store — so the choice is carried through the reload
    // as `?lang=` (the same param the landing pages use), which the wizard
    // re-applies. Without it the reloaded page came back with nothing selected.
    switchLanguage(lang.code, { lang: lang.code });

    updateData({ language: lang.code });
  };

  useEffect(() => {
    const lang = searchParams.get("lang");
    const course = searchParams.get("course");
    if (course) {
      localStorage.setItem("UPCOMING_COURSE", course);
    }

    if (lang) {
      const selectedLang = LANGUAGES.find((item) => item.code === lang);
      if (selectedLang) {
        selectLanguage(selectedLang);
      }
    }
  }, []);

  const t = useTranslations("");

  const step = steps[currentStep];

  // The Continue button is not ready until a language is picked; a tap on it says why (CC-90).
  const [pickHint, setPickHint] = useState(false);
  useEffect(() => {
    if (data.language) setPickHint(false);
  }, [data.language]);

  const { buttonPhase } = useButtonArrowAnimation({
    data: !!data.language || null,
  });

  return (
    <div
      className="relative w-full h-dvh overflow-hidden"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 60% 40% at 8% 18%, color-mix(in srgb, var(--color-brand) 9%, white), transparent 70%), radial-gradient(ellipse 55% 45% at 95% 95%, color-mix(in srgb, var(--color-brand) 12%, white), transparent 70%), linear-gradient(180deg, color-mix(in srgb, var(--color-brand) 3%, white), color-mix(in srgb, var(--color-brand) 7%, white))",
      }}
    >
      {/* Soft dot grid, top right (design B), wide screens only. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-24 top-16 hidden h-24 w-24 opacity-70 md:block"
        style={{
          backgroundImage: "radial-gradient(circle, color-mix(in srgb, var(--color-brand) 28%, white) 2px, transparent 2.5px)",
          backgroundSize: "24px 24px",
        }}
      />
      <MainContainer maxWidth={"max-w-[850px]"} padding="md:pt-10">
        <div className="px-3 py-4 space-y-3">
          <div className="flex flex-col gap-8 items-center">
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
              <div className="heading-xlarge !font-bold text-surface-gray-normal text-center">
                {t("Onboarding.language.welcome_to")} <span className="text-brand">Clear Cutoff</span>
              </div>
            </div>
            <div className="px-4 py-3">
              <div className="heading-large !font-bold text-surface-gray-normal text-center">
                {highlightTextUtil(
                  t("Onboarding.language.choose_language"),
                  t("Onboarding.language.highlight_text"),
                )}
              </div>
              <div className="body-medium !font-normal text-surface-gray-muted text-center">
                {t("Onboarding.language.description")}
              </div>
            </div>
          </div>

          <div role="radiogroup" aria-label={t("Onboarding.language.choose_language")} className="grid grid-cols-1 gap-3 py-4 md:grid-cols-3 md:gap-4">
            {LANGUAGES.map((lang) => {
              const selected = data.language === lang.code;
              return (
                <button
                  key={lang.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => selectLanguage(lang)}
                  style={{ ["--tint" as string]: `color-mix(in srgb, ${lang.tint} 55%, white)` }}
                  className={`relative flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left transition md:flex-col md:gap-3 md:px-4 md:py-7 md:text-center ${
                    selected
                      ? "border-2 border-[var(--color-brand)] bg-[var(--color-primary-bg-soft)] shadow-md"
                      : "border-[var(--surface-border-gray-subtle)] bg-white md:bg-[var(--tint)] md:hover:shadow-sm"
                  }`}
                >
                  {/* Plain artwork, no tile (design B): small on the phone rows, large on the desktop cards. */}
                  <Image src={lang.art} alt="" width={96} height={96} unoptimized priority className="h-10 w-12 shrink-0 object-contain md:h-20 md:w-24" />
                  <span className="min-w-0 flex-1 heading-small !font-bold text-surface-gray-normal md:flex-none md:heading-medium">
                    {lang.title}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`grid size-5 shrink-0 place-items-center rounded-full border-2 md:size-6 ${
                      selected ? "border-[var(--color-brand)] bg-[var(--color-brand)] text-white" : "border-[var(--surface-border-gray-subtle)]"
                    }`}
                  >
                    {selected && <Check size={13} strokeWidth={3.5} />}
                  </span>
                </button>
              );
            })}
          </div>
          {/* Phone (design B): the same artwork centred under the rows; wide screens get the corner one below. */}
          <Image
            src="/images/onboarding/books-cap.webp"
            alt=""
            width={200}
            height={151}
            aria-hidden="true"
            unoptimized
            className="pointer-events-none mx-auto mt-4 h-auto w-36 object-contain md:hidden"
          />
        </div>

        <div className="py-2 px-4 bg-white fixed bottom-0 left-0 right-0 md:bg-transparent md:static md:bottom-auto md:left-auto md:right-auto">
          {/* The hint floats above the button (absolute), so showing it never moves the button. */}
          <div className="relative">
            {pickHint && !data.language && (
              <p role="status" className="absolute bottom-full left-0 right-0 pb-1 bg-white body-small !font-semibold text-center text-brand">
                {t("Onboarding.pickOption")}
              </p>
            )}
            <MainButton
              text={t("actions.continue")}
              fullWidth={true}
              showShimmer={buttonPhase === "shimmer" || buttonPhase === "icon"}
              notReady={!data.language}
              onNotReadyTap={() => setPickHint(true)}
              onClick={() => {
                trackEvent("Onboarding Step Completed", {
                  step_number: 1,
                  step_name: "language_selection",
                  app_language_choice: data.language as AppLanguageCode,
                });
                goNext();
              }}
            />
          </div>
      
        </div>
      </MainContainer>
      {/* Decoration only (design B): books in the bottom corner on wide screens. */}
      <Image
        src="/images/onboarding/books-cap.webp"
        alt=""
        width={200}
        height={155}
        aria-hidden="true"
        unoptimized
        className="pointer-events-none fixed bottom-8 right-10 hidden h-auto w-48 object-contain lg:block"
      />
    </div>
  );
}
