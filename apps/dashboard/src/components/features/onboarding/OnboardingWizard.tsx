"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import LanguageStep from "./steps/LanguageStep";
import { useOnboardingStore } from "@/store/onboarding/useOnboardingStore";
import { preloadExams } from "@/hooks/onboarding/useExams";
import MainContainer from "@/components/ui/main-container";
import { OnboardingStep } from "@/types/onboarding/onboarding";
import type { StepProps } from "@/types/onboarding/onboarding";
import { trackEvent } from "@/lib/analytics/browser";
import useLanguageSwitch from "@/hooks/useLanguageSwitch";
import type { AppLocale } from "@/types/components/language";
import { useAuth } from "@/providers/AuthProvider";
import { isOnboardingLevelStepEnabled } from "@/lib/experiments/onboardingLevelFlag";

// Only the step-transition (index > 0) needs framer-motion — the very first
// screen (LanguageStep) never renders through this wrapper at all (see the
// `isFirst` branch below). Loading it dynamically keeps it out of the JS
// that has to be parsed before that first screen can paint, instead of
// pulling it in as a static import every visit pays for up front.
const AnimatePresence = dynamic(() => import("framer-motion").then((m) => ({ default: m.AnimatePresence })), {
    ssr: false,
});
const MotionDiv = dynamic(() => import("framer-motion").then((m) => ({ default: m.motion.div })), {
    ssr: false,
});

// Same reasoning as AnimatePresence/MotionDiv above: the very first screen a
// visitor sees is always LanguageStep (stepIndex starts at 0), so ExamStep's
// own code/imports (StepIndicatorCard, RotatingBadge, the exams-filter UI,
// etc.) have no reason to be in the bundle that has to be parsed before that
// first screen paints. It only actually renders once the user taps Continue.
const ExamStep = dynamic(() => import("./steps/ExamStep")) as React.FC<StepProps>;
// Step 3 (CC-81, flag `onboarding_level_step`): only loaded for students who get it.
const LevelChoiceStep = dynamic(() => import("./steps/LevelChoiceStep")) as React.FC<StepProps>;

const STEPS: OnboardingStep[] = [
    {
        id: "language",
        title: "Choose Language",
        highlightText: "Language",
        description: "You can change this anytime",
        Component: LanguageStep
    },
    {
        id: "exam",
        title: "Select Exam",
        highlightText: "Exam",
        description: "You can update this later",
        Component: ExamStep
    },
];

// Added after the exam step when the flag is on (CC-81, phase 86).
const LEVEL_STEP: OnboardingStep = {
    id: "level",
    title: "Select Subjects",
    highlightText: "Subjects",
    description: "You can update this later",
    Component: LevelChoiceStep,
};

export default function OnboardingWizard({ suggestedLanguage = null }: { suggestedLanguage?: AppLocale | null }) {
    const {
        stepIndex,
        data,
        nextStep,
        prevStep,
        updateData,
        reset,
    } = useOnboardingStore();

    const searchParams = useSearchParams();
    const { switchLanguage } = useLanguageSwitch();

    // Amplitude flag `onboarding_level_step`: OFF / unconfirmed -> two steps, exactly as before. Asked while the
    // student is still on the language step, so the answer is normally there by the time they pick an exam.
    const { user: authUser, loading: authLoading } = useAuth();
    const [levelStepOn, setLevelStepOn] = useState(false);
    useEffect(() => {
        if (authLoading) return;
        let cancelled = false;
        isOnboardingLevelStepEnabled(authUser?.uuid)
            .then((on) => { if (!cancelled) setLevelStepOn(on); })
            .catch(() => {});
        return () => { cancelled = true; };
    }, [authLoading, authUser?.uuid]);
    const steps = levelStepOn ? [...STEPS, LEVEL_STEP] : STEPS;

    // The exam landing page (e.g. HTET) that sent the user into signup
    // already knows both the exam and the locale the user was reading in —
    // buildPostVerifyRedirectUrl (packages/auth) threads them here as
    // `?course=` and `?lang=`. When `lang` is present, preselect that
    // language's card on the Choose Language step — but the user still has
    // to tap Continue themselves to move on; this only pre-fills the
    // selection, it never auto-advances the step. `course` is stashed for
    // ExamStep's "UPCOMING_COURSE" restore effect to preselect once the
    // exams list loads (see ExamStep.tsx).
    const landingLang = searchParams.get("lang");
    const hasKnownLandingLang =
        landingLang === "en" || landingLang === "hi" || landingLang === "mr";

    const appliedLandingContextRef = useRef(false);
    useEffect(() => {
        if (appliedLandingContextRef.current) return;
        appliedLandingContextRef.current = true;

        // useOnboardingStore persists `data`/`stepIndex` to localStorage
        // indefinitely — with no reset, a brand-new login (different course,
        // different day, even just re-testing) silently inherited whatever
        // exam/step a PREVIOUS, unrelated onboarding attempt left behind
        // (e.g. landing on REET's onboarding but seeing HTET preselected at
        // step 2 because an earlier session never finished/reset). This
        // route only exists for users who haven't enrolled in a course yet,
        // so every fresh mount is a new first-run, never a "resume" — always
        // start clean before applying this session's own landing context.
        reset();

        const course = searchParams.get("course");
        if (course) {
            localStorage.setItem("UPCOMING_COURSE", course);
        } else {
            // Same staleness problem as above: an earlier session that set
            // this but never reached ExamStep (which clears it once
            // consumed) would otherwise leak its course into this
            // unrelated session.
            localStorage.removeItem("UPCOMING_COURSE");
        }

        if (hasKnownLandingLang) {
            updateData({ language: landingLang as AppLocale });
            // No-op if this URL already loaded under the matching locale
            // route (it should — redirect.ts sends /hi/onboarding for
            // lang=hi) — only redirects as a fallback if it didn't.
            switchLanguage(landingLang as AppLocale);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        trackEvent('Onboarding Started', {
            entry_step_number: 1,
            entry_step_name: 'language_selection',
        });
        if (localStorage.getItem('ONBOARDING_START') === 'true') return;
        localStorage.setItem('ONBOARDING_START', 'true');
    }, [])

    // Step 2 (ExamStep) needs the exams list, but it doesn't vary by
    // language — kick the request off now, while the user is still on
    // step 1, so it's already resolved (or resolving) by the time they get
    // there instead of only starting on mount of ExamStep and blocking on a
    // skeleton for it.
    useEffect(() => {
        preloadExams();
    }, [])


    const [direction, setDirection] = useState(1); // ← NEW

    // Before the mount effect above has run (i.e. before its reset() has
    // actually cleared the persisted store), treat this render as if the
    // store were already clean — otherwise the very first paint would flash
    // whatever stale step/exam a previous, unrelated onboarding attempt left
    // in localStorage before the reset kicks in a tick later.
    const hasAppliedLandingContext = appliedLandingContextRef.current;

    const safeIndex =
        hasAppliedLandingContext && stepIndex >= 0 && stepIndex < steps.length
            ? stepIndex
            : 0;

    // Computed inline (not just via the effect above) so the language card
    // already shows as selected on the very first render — otherwise it
    // would flash unselected before the effect updates the store a tick
    // later. Purely a display pre-fill: it doesn't change which step shows.
    const effectiveData = !hasAppliedLandingContext
        ? {}
        : hasKnownLandingLang && !data.language
            ? { ...data, language: landingLang as AppLocale }
            : data;

    const step = steps[safeIndex];
    const isFirst = safeIndex === 0;
    const isLast = safeIndex === steps.length - 1;

    const goNext = () => {
        if (isLast) {
            handleFinish();
        } else {
            setDirection(1);      // → swipe left→right
            nextStep(steps.length - 1);
        }
        
        // reset();
    };

    const goBack = () => {
        if (!isFirst) {
            setDirection(-1);     // ← swipe right→left
            prevStep();
        }
        // reset();

    };

    const handleFinish = () => {
        // console.log("Onboarding completed with data:", data);
        reset();
    };

    const StepComponent = step.Component;

    // Swipe animation variants
    const variants = {
        enter: (dir: number) => ({
            x: dir > 0 ? 300 : -300,
            opacity: 0,
        }),
        center: {
            x: 0,
            opacity: 1,
        },
        exit: (dir: number) => ({
            x: dir > 0 ? -300 : 300,
            opacity: 0,
        }),
    };

    return (
        <>
            {isFirst ? (
                <StepComponent
                    data={effectiveData}
                    currentStep={safeIndex}
                    steps={steps}
                    updateData={updateData}
                    goNext={goNext}
                    goBack={goBack}
                    isFirst={isFirst}
                    isLast={isLast}
                    suggestedLanguage={suggestedLanguage}
                />
            ) : (
                <AnimatePresence custom={direction} mode="wait">
                    <MotionDiv
                        key={safeIndex}
                        custom={direction}
                        variants={variants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={{ duration: 0.3 }}
                        className="w-full h-full"
                    >
                        <StepComponent
                            data={effectiveData}
                            currentStep={safeIndex}
                            steps={steps}
                            updateData={updateData}
                            goNext={goNext}
                            goBack={goBack}
                            isFirst={isFirst}
                            isLast={isLast}
                        />
                    </MotionDiv>
                </AnimatePresence>

            )}
        </>

    );
}
