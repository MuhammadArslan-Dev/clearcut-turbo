// app/onboarding/steps/LanguageStep.tsx
import React, { useEffect, useState } from "react";
import Image from "next/image";
import { preconnect } from "react-dom";
import { highlightTextUtil } from "@/utils/text/highlightTextUtil";
import MainContainer from "@/components/ui/main-container";
import OnboardingBackdrop from "../OnboardingBackdrop";
import LanguageOptionCard, { LANGUAGE_OPTIONS, type LanguageOption } from "../LanguageOptionCard";
import { StepProps } from "@/types/onboarding/onboarding";
import { useTranslations } from "next-intl";
import useLanguageSwitch from "@/hooks/useLanguageSwitch";
import { trackEvent } from "@/lib/analytics/browser";
import { AppLanguageCode } from "@/lib/analytics/events/onboarding";
import useButtonArrowAnimation from "@/hooks/useButtonArrowAnimation";
import { useSearchParams } from "next/navigation";
import MainButton from "@/components/ui/button/main-button";

const LANGUAGES = LANGUAGE_OPTIONS;

/** The exam logos of the next step live on this S3 host: open the connection now (while the learner picks a language). */
const EXAM_LOGO_ORIGIN = "https://cc-teaching-content-ind.s3.dualstack.ap-south-1.amazonaws.com";

export default function LanguageStep({
  data,
  steps,
  currentStep,
  updateData,
  goNext,
  goBack,
  isFirst,
}: StepProps) {
  preconnect(EXAM_LOGO_ORIGIN);
  const { switchLanguage } = useLanguageSwitch();
  const searchParams = useSearchParams();

  const selectLanguage = (lang: LanguageOption) => {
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
    <OnboardingBackdrop>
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
                {t("Onboarding.language.welcome_to")} <span className="text-brand" translate="no">Clear&nbsp;Cutoff</span>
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
            {LANGUAGES.map((lang) => (
              <LanguageOptionCard key={lang.id} lang={lang} selected={data.language === lang.code} onSelect={() => selectLanguage(lang)} />
            ))}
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
    </OnboardingBackdrop>
  );
}
