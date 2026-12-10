"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import StepIndicatorCard from "../indicator/StepIndicatorCard";
import Skeleton from "@clearcut/ui/skeleton";
import { Card } from "@clearcut/ui/card";
import { useExams } from "@/hooks/onboarding/useExams";
import { Exam } from "@/types/Exam";
import { StepProps } from "@/types/onboarding/onboarding";
import MainContainer from "@/components/ui/main-container";
import { useRouter } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics/browser";
import useButtonArrowAnimation from "@/hooks/useButtonArrowAnimation";
import { RotatingBadge } from "@/components/ui/animation/RotatingBadge";
import { enrolledToCourse } from "@/lib/api/onboarding";
import { AppLanguageCode } from "@/lib/analytics/events/onboarding";
import { useCourseFilters } from "@/hooks/course/useCourseFilters";
import Filters from "@/components/ui/widgets/filter/Filters";
import MainButton from "@/components/ui/button/main-button";
import { useOnboardingCelebrationStore } from "@/store/onboarding/useOnboardingCelebrationStore";
import { ApiError, isNetworkFailure } from "@/lib/api/api-error";
import { logger } from "@/lib/sentry/sentry-logger";
import { useQueryClient } from "@tanstack/react-query";
import { LEVELS_QUERY_KEY, prefetchLevels } from "@/hooks/onboarding/useLevels";
import type { Level } from "@/lib/api/onboarding";
import { needsLevelChoice } from "@/lib/onboarding/levelChoice";
import { groupExams, type DatedExam } from "@/lib/dashboard/examsCalendar";
import { dateFormatter, type TicketKind } from "@/components/features/exams-tab/ExamTicket";
import ExamPickCard from "../ExamPickCard";

// Completion animation after enrolling (phase 84). Set NEXT_PUBLIC_LEGACY_ONBOARDING=true (and rebuild) to go back to the
// plain redirect; nothing else needs to change.
const USE_COMPLETION_MOTION = process.env.NEXT_PUBLIC_LEGACY_ONBOARDING !== "true";
const ENROLL_TIMEOUT_MS = 40_000;

export default function ExamStep({
  data,
  steps,
  currentStep,
  updateData,
  goNext,
  goBack,
}: StepProps) {
  const t = useTranslations("");
  const locale = useLocale();
  const queryClient = useQueryClient();
  // The wizard adds a "level" step when flag `onboarding_level_step` is on (CC-81). Without it: enrol here, as before.
  const levelStepOn = steps.some((s) => s.id === "level");

  const router = useRouter();

  const [isSubmitting, setIsSubmitting] = useState(false);
  // Shown above Continue when enrolling fails (copy reused from the enrolment modal's error messages).
  const [enrollError, setEnrollError] = useState<"network" | "generic" | null>(null);
  // Continue is not ready until an exam is picked; a tap on it says why (CC-90).
  const [pickHint, setPickHint] = useState(false);
  useEffect(() => {
    if (data.exam) setPickHint(false);
  }, [data.exam]);
  const errorT = useTranslations("modals.buySingleCourseModal.error");

  // 🔹 Reset level on mount
  useEffect(() => {
    updateData({ level: null });

    // Drop a stale `?level=` from the URL. Deliberately NOT router.replace():
    // the wrapped router (@/i18n/navigation) starts the global top progress
    // bar + click-shield, and that is only cleared when the PATHNAME changes
    // (NavigationProgress) — a same-path query cleanup never changes it, so
    // the shield stayed up forever and the exam list could not be clicked
    // ("stuck on the loader" right after Continue on the language step).
    // history.replaceState keeps Next's useSearchParams in sync without any
    // navigation, and uses the real location so the /hi or /mr prefix stays.
    const url = new URL(window.location.href);
    if (url.searchParams.has("level")) {
      url.searchParams.delete("level");
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { exams: examsResponse, loading, error } = useExams();

  // 🔹 Normalize exams safely
  const exams: Exam[] = Array.isArray(examsResponse)
    ? examsResponse
    : (examsResponse?.data ?? []);

  const {
    stateTabs: stateTabs2,
    setSelectedState: setSelectedState2,
    filteredExams: filteredExams2,
  } = useCourseFilters(exams);

  // 🔹 Select exam
  const selectExam = useCallback(
    (exam: Exam) => updateData({ exam }),
    [updateData],
  );

  // 🔹 One-time pin target: the exam that arrived via the `?course=`
  // parameter (stashed as UPCOMING_COURSE by OnboardingWizard). Set exactly
  // once, by the restore effect below, and never touched again — this is
  // what keeps the list order frozen after the initial arrangement.
  const [initialPinnedCode, setInitialPinnedCode] = useState<string | null>(
    null,
  );

  // 🔹 Restore upcoming course
  useEffect(() => {
    const course = localStorage.getItem("UPCOMING_COURSE");
    if (!course) return;

    const alreadySelected = exams.find(
      (item) => item?.short_name?.toLowerCase() === course.toLowerCase(),
    );

    if (alreadySelected) {
      selectExam(alreadySelected);
      setInitialPinnedCode(alreadySelected.short_name?.toLowerCase() ?? null);
      localStorage.removeItem("UPCOMING_COURSE");
    }
  }, [exams, selectExam]);

  // 🔹 The Exams tab's calendar grouping (This month -> later months -> Date to be announced -> Held), so each card
  // can say how many days are left. The exam that arrived via `?course=` (initialPinnedCode, set once above) is
  // lifted out of its group and shown first, selected, exactly as before; picking another exam never reshuffles.
  const { pinned, sections } = useMemo(() => {
    const g = groupExams(filteredExams2);
    const holder: { pinned: { item: DatedExam<Exam>; kind: TicketKind } | null } = { pinned: null };
    const take = (items: DatedExam<Exam>[], kind: TicketKind) =>
      items.filter((it) => {
        if (initialPinnedCode && !holder.pinned && it.exam.short_name?.toLowerCase() === initialPinnedCode) {
          holder.pinned = { item: it, kind };
          return false;
        }
        return true;
      });
    const list: { key: string; kind: TicketKind; title: string; items: DatedExam<Exam>[] }[] = [
      { key: "soon", kind: "soon", title: t("examType.thisMonth"), items: take(g.thisMonth, "soon") },
      ...g.later.map((m) => ({
        key: m.key,
        kind: "later" as const,
        title: dateFormatter(locale, { month: "long", year: "numeric" }).format(new Date(Date.UTC(m.year, m.month, 1))),
        items: take(m.items, "later"),
      })),
      { key: "tba", kind: "tba", title: t("examType.dateTba"), items: take(g.tba, "tba") },
      { key: "held", kind: "held", title: t("examType.held"), items: take(g.held, "held") },
    ];
    return { pinned: holder.pinned, sections: list.filter((x) => x.items.length > 0) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredExams2, initialPinnedCode, locale]);

  const isLoading = loading && !error;

  // Flag on: warm the paper/subject list as soon as an exam is picked, so the next step opens without a wait.
  useEffect(() => {
    if (levelStepOn && data.exam?.id) void prefetchLevels(queryClient, data.exam.id);
  }, [levelStepOn, data.exam?.id, queryClient]);

  const { buttonPhase } = useButtonArrowAnimation({
    data: !!data.exam || null,
  });

  // 🔥 Enroll handler with double-click protection
  const handleEnroll = useCallback(async () => {
    if (!data?.exam || isSubmitting) return;

    setIsSubmitting(true);
    setEnrollError(null);

    // CC-81: an exam with a real choice (more than one leaf) goes on to the paper/subject step, which enrols.
    // Anything unclear (levels did not load) falls through to the plain enrolment below.
    if (levelStepOn) {
      await prefetchLevels(queryClient, data.exam.id);
      const levels = queryClient.getQueryData<Level[]>(LEVELS_QUERY_KEY(data.exam.id));
      if (levels && needsLevelChoice(levels)) {
        trackEvent("Onboarding Step Completed", {
          step_number: 2,
          step_name: "exam_selection",
          exam_choice: data.exam.short_name,
        });
        setIsSubmitting(false);
        goNext();
        return;
      }
    }

    // The completion animation starts NOW (the learner sees their tap was taken) while the enrolment request runs; it can't
    // finish before the request succeeds, and a failure removes it again (see `fail` below).
    const celebrate = USE_COMPLETION_MOTION;
    const fail = (kind: "network" | "generic", err?: unknown) => {
      if (celebrate) useOnboardingCelebrationStore.getState().cancel();
      setEnrollError(kind);
      if (kind === "generic") {
        logger.error(err ?? new Error("enrolledToCourse resolved without success"), {
          tags: { module: "onboarding", action: "enroll" },
          extra: { examId: data.exam?.id, ...(err instanceof ApiError ? err.toContext() : {}) },
        });
      } else {
        logger.breadcrumb("Onboarding enrolment hit a network failure", { tags: { module: "onboarding" } });
      }
    };

    try {
      trackEvent("Onboarding Step Completed", {
        step_number: 2,
        step_name: "exam_selection",
        exam_choice: data?.exam?.short_name,
      });
      if (celebrate) {
        useOnboardingCelebrationStore.getState().start({
          languageCode: String(data.language ?? ""),
          examShortName: data.exam.short_name ?? "",
          examState: data.exam.state,
          examType: data.exam.exam_type,
        });
      }
      // A request that never answers must not trap the learner behind the animation.
      let giveUp: ReturnType<typeof setTimeout> | undefined;
      const response = await Promise.race([
        enrolledToCourse({ exam_id: data.exam.id }),
        new Promise<never>((_, reject) => {
          giveUp = setTimeout(() => reject(new TypeError("enrolment timed out: network")), ENROLL_TIMEOUT_MS);
        }),
      ]).finally(() => clearTimeout(giveUp));

      if (response.status) {
        trackEvent("Onboarding Completed", {
          entry_step_name: "language_selection",
          up_onboarding_status: "completed",
          up_chosen_exam_id: data.exam.short_name ?? "",
          up_preferred_app_language: data.language as AppLanguageCode,
        });

        // The animation lives in the locale layout, so it keeps playing across this navigation and lifts over the dashboard.
        if (celebrate) useOnboardingCelebrationStore.getState().markEnrolled();
        router.replace("/dashboard?user_type=new");
      } else {
        fail("generic");
      }
    } catch (err) {
      fail(isNetworkFailure(err) ? "network" : "generic", err);
    } finally {
      setIsSubmitting(false);
    }
  }, [data, isSubmitting, router, levelStepOn, queryClient, goNext]);

  return (
    <MainContainer maxWidth={"max-w-[850px]"} padding="md:py-6" className="md:flex md:min-h-dvh md:flex-col md:justify-center">
      <div className="flex flex-col gap-2 pb-[60px] md:pb-0">
        <StepIndicatorCard
          data={steps}
          currentStep={currentStep}
          title={t("Onboarding.exam.select_exam")}
          titleHeightLight={t("Onboarding.exam.highlight_text")}
          description={t("Onboarding.exam.description")}
          goBack={goBack}
        />

        {/* 🔹 Filters */}
        {/* Phone: the state filters stay pinned to the top while the exam list scrolls under them. */}
        <div className="sticky top-0 z-10 bg-white p-3 flex flex-col gap-2 shadow-[0_1px_0_var(--color-border-gray-subtle)] md:static md:shadow-none">
          <div className="flex gap-2 overflow-x-auto pb-2 -mx-3 px-4">
            {isLoading ? (
              // Varied widths (not one repeated size) so the placeholder row
              // reads as "state name chips" rather than a row of identical bars.
              [72, 96, 64, 88, 78].map((width, i) => (
                <Skeleton
                  key={i}
                  variant="rectangular"
                  width={width}
                  height={32}
                  borderRadius={"999px"}
                  className="shrink-0"
                />
              ))
            ) : error ? (
              <p className="text-sm text-red-500">Failed to load exams.</p>
            ) : (
              <Filters
                titleFont="body-small !font-semibold text-surface-gray-subtle"
                badgeFont="body-medium"
                paddingX="px-4"
                title={t("examType.selectState")}
                borderRadius="full"
                marginX="-mx-3 px-3"
                FilterItem={stateTabs2}
                onClick={setSelectedState2}
              />
            )}
          </div>
        </div>

        {/* 🔹 Exam Cards */}
        <div role="radiogroup" aria-label={t("Onboarding.exam.select_exam")} className="bg-white px-3 py-4 mb-3.5 md:mb-0">
          {isLoading ? (
            // Mirrors the real card 1:1 (same padding/radius/border, logo + two lines + radio) so nothing shifts
            // height when the real data swaps in, and enough of them (6) to fill a 2-row grid on desktop.
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Card key={i} padding={"10px 12px"} borderRadius={8} bgcolor="white" bordercolor="#eee">
                  <div className="flex items-center gap-3">
                    <Skeleton variant="circular" width={40} height={40} />
                    <div className="flex flex-1 flex-col gap-1.5 py-0.5">
                      <Skeleton variant="rectangular" width={90} height={18} borderRadius={4} />
                      <Skeleton variant="rectangular" width={120} height={14} borderRadius={4} />
                      <Skeleton variant="rectangular" width={70} height={18} borderRadius={999} />
                    </div>
                    <Skeleton variant="circular" width={20} height={20} />
                  </div>
                </Card>
              ))}
            </div>
          ) : error ? (
            <p className="text-sm text-red-500">Failed to load exams.</p>
          ) : (
            <div className="flex flex-col gap-5">
              {pinned && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  <ExamPickCard item={pinned.item} kind={pinned.kind} selected={data?.exam?.exam_id === pinned.item.exam.exam_id} onSelect={selectExam} />
                </div>
              )}
              {sections.map((sec) => (
                <section key={sec.key} aria-label={sec.title}>
                  <h3 className="mb-2 flex items-center gap-2 body-small !font-bold uppercase tracking-wide text-surface-gray-muted">
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${sec.kind === "soon" ? "bg-[var(--color-danger)]" : sec.kind === "later" ? "bg-brand" : "bg-surface-gray-muted"}`}
                    />
                    {sec.title}
                    <span className="font-normal normal-case tracking-normal">({sec.items.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {sec.items.map((it) => (
                      <ExamPickCard key={it.exam.exam_id ?? it.exam.id} item={it} kind={sec.kind} selected={data?.exam?.exam_id === it.exam.exam_id} onSelect={selectExam} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* 🔹 Bottom Button */}
        <div className="py-2 px-4 bg-white fixed bottom-0 left-0 right-0 md:static">
          <div className="flex flex-col gap-2 items-center">
            {enrollError && (
              <p role="alert" className="body-small text-center text-red-500 w-full max-w-[400px]">
                {errorT(enrollError)}
              </p>
            )}
           {/* The hint floats above the button (absolute), so showing it never moves the button. */}
           <div className="relative w-full">
            {pickHint && !data.exam && !enrollError && (
              <p role="status" className="absolute bottom-full left-0 right-0 pb-1 bg-white body-small !font-semibold text-center text-brand">
                {t("Onboarding.pickOption")}
              </p>
            )}
           <MainButton
              text={t("actions.continue")}
              fullWidth={true}
              showShimmer={
                buttonPhase === "shimmer" ||
                (buttonPhase === "icon" && !isSubmitting)
              }
              disabled={isSubmitting}
              notReady={!data.exam}
              onNotReadyTap={() => setPickHint(true)}
              onClick={handleEnroll}
              loading={isSubmitting} // ✅ loader support
            />
           </div>
            

            <RotatingBadge
              animationDuration={0.45}
              direction="up"
              items={["Videos", "Notes", "PDFs", "Tests"]}
            />
          </div>
        </div>
      </div>
    </MainContainer>
  );
}
