"use client";

import { OptionsGrid } from "@clearcut/ui/options-grid";
import React, { memo, useEffect, useRef, useState, useCallback } from "react";

import { Card } from "@clearcut/ui/card";
import Text from "@clearcut/ui/text";
import MathJax from "../../mathjax/Math";
import TextMarkDown from "@/components/ui/widgets/TextMarkDown";
import QOption from "@/components/ui/cards/QuestionMaterial/Qoption/QOption";

import { useGetExam } from "../hooks/useGetExam";
import { useExamStore } from "../store/useExamStore";
import { useSingleTab } from "../hooks/useSingleTab";
import { submitAnswer } from "@/lib/exam";
import { apiFetch } from "@/lib/api/client";
import { useRouter } from "@/i18n/navigation";
import { useExamFinishNavigation } from "@/components/features/exam/hooks/useExamFinishNavigation";
import CounterCard from "@/components/ui/cards/CounterCard";
import { useExamModalStore } from "../store/useExamModalStore";
import { useExamMarkActionStore } from "../store/useExamMarkActionStore";
import ExamSkeleton from "./ExamSkeleton";
import useExamTimer from "../hooks/useExamTimer";
import Image from "next/image";
import { toast } from "react-toastify";
import { Maximize } from "lucide-react";
import QuestionMetaBar from "@/components/features/attempt-ui/QuestionMetaBar";
import QuestionTransition from "@/components/features/attempt-ui/QuestionTransition";
import InfoStrip from "@/components/features/attempt-ui/InfoStrip";
import AttemptActionBar from "@/components/features/attempt-ui/AttemptActionBar";
import { WarningCircleIcon } from "@/components/ui/icons";
import { useModalStore } from "@/store/modal/useModalStore";
import ContactUsModal from "@/components/modals/contact-us/ContactUsModal";
import QuestionsDock, { type QuestionDockItem } from "@/components/features/attempt-ui/QuestionsDock";
import type { AttemptQuestion } from "../types/exam";
import { trackTestAbandoned, trackTestSubmitted } from "@/lib/analytics/testFunnel";
import { useFreeCreditsAbandonBeacon } from "@/components/features/free-credits/useFreeCreditsAbandonBeacon";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";
import { useLocale, useTranslations } from "next-intl";
import { useMyActiveCourses } from "@/hooks/course/useMyActiveCourses";
import { questionContentLocale } from "@/utils/text/contentLocale";
import { NibNote } from "@clearcut/motion/test/mini-test";
import { SubmitOverlay } from "@/components/features/test-motion/SubmitOverlay";
import { useMotionLang } from "@/components/features/test-motion/TestStartIntro";
import { useExamSubmitStore } from "../store/useExamSubmitStore";
import { toNotAttemptedLang, withNotAttemptedOption } from "../notAttempted";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateCutoffMeterQueries } from "@/components/features/preparation/hooks/useProgressCapabilities";

export default function MainContent({ examId }: { examId: string }) {
  const [draftAnswer, setDraftAnswer] = useState<string | null>(null);
  const [direction, setDirection] = useState(0);

  const timerRef          = useRef<NodeJS.Timeout | null>(null);
  const isFirstRender     = useRef(true);
  // Per-question seconds. A ref (not state) so the once-a-second tick doesn't
  // re-render the whole page — <ElapsedClock/> polls it for display, and the
  // save/mark handlers read the latest value without stale closures.
  const elapsedRef        = useRef(0);
  // Per-question elapsed map: question.id → seconds spent (pause/resume across navigation)
  const elapsedMapRef     = useRef<Map<number, number>>(new Map());
  const prevQuestionIdRef = useRef<number | null>(null);

  const router = useRouter();
  const goToReport = useExamFinishNavigation();
  const tMotion = useTranslations("modals.examMotion");
  const tNotAttempted = useTranslations("modals.examNotAttempted");
  const motionLang = useMotionLang();
  const submitPhase = useExamSubmitStore((s) => s.phase);
  const submitDone = useExamSubmitStore((s) => s.done);
  const submitTotal = useExamSubmitStore((s) => s.total);

  useSingleTab(examId);
  const { isLoading } = useGetExam({ examId });

  // ===============================
  // ZUSTAND SELECTORS (IMPORTANT)
  // ===============================

  const exam = useExamStore((s) => s.exam);
  const next = useExamStore((s) => s.next);
  const prev = useExamStore((s) => s.prev);
  const clear = useExamStore((s) => s.clear);
  const answer = useExamStore((s) => s.answer);
  const toggleReview = useExamStore((s) => s.toggleReview);
  const jumpTo = useExamStore((s) => s.jumpTo);
  const getExamContext = useExamStore((s) => s.getExamContext);
  // Subscribed for re-render only — `getExamContext()` below reads the
  // language itself, but nothing else in this selector list changes when the
  // Topbar's translate button calls `setLanguage`, so without this the
  // component never re-renders and the shown translation stays stale.
  const language = useExamStore((s) => s.language);

  const { open } = useExamModalStore();
  const queryClient = useQueryClient();

  // CC-103: test_abandoned once per attempt, when the page is closed or the
  // student does nothing for 30 minutes while the test is in progress.
  // Submitting navigates in-app (no pagehide), so a finished test never
  // counts; trackTestAbandoned also ignores anything not "in_progress".
  const examUuid = exam?.uuid;
  const examStatus = exam?.status;
  useEffect(() => {
    if (!examUuid || examStatus !== "in_progress") return;
    const answered = () => useExamStore.getState().getStats().answered;
    const IDLE_MS = 30 * 60 * 1000;
    let idleTimer = window.setTimeout(() => trackTestAbandoned(useExamStore.getState().exam, "idle_30m", answered()), IDLE_MS);
    const onActivity = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => trackTestAbandoned(useExamStore.getState().exam, "idle_30m", answered()), IDLE_MS);
    };
    const onPageHide = () => trackTestAbandoned(useExamStore.getState().exam, "page_closed", answered());
    window.addEventListener("pointerdown", onActivity, { passive: true });
    window.addEventListener("keydown", onActivity);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearTimeout(idleTimer);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [examUuid, examStatus]);
  // CC-196: get-exam's `course` carries no exam name (only id/group_code/status...), so the exam short name
  // comes from the course the student opened the test from. Same course only; after a reload the store is
  // empty, no refund call is made and the backend's own sweep settles an unanswered attempt instead.
  const currentCourse = useGetCurrentCourseStore((s) => s.course);
  const creditExamShort =
    exam?.course?.exam?.short_name ??
    exam?.course?.short_name ??
    (currentCourse && currentCourse.group_code === exam?.course?.group_code ? currentCourse.exam?.short_name : null);
  // CC-196: a credited test left within ~2 minutes tells the server so it can refund the credit.
  useFreeCreditsAbandonBeacon({
    active: !!examUuid && examStatus === "in_progress",
    attemptType: "exam_attempt",
    attemptId: examUuid,
    testType: exam?.type,
    examShort: creditExamShort,
    paid: exam?.course?.status === "active",
    startedAtMs: exam?.started_at ? Date.parse(exam.started_at) : null,
    submitting: submitPhase === "running",
  });
  const openGlobalModal = useModalStore((s) => s.open);

  // ===============================
  // ALREADY ATTEMPTED GUARD
  // ===============================

  useEffect(() => {
    if (!exam) return;
    if (exam.status === "submitted" || exam.status === "expired") {
      const testTypeParam =
        exam.type === "chapter"   ? "chapter-tests"    :
        exam.type === "sectional" ? "sectional-tests"  :
        "full-length-papers";
      router.replace(
        `/test-series/${exam.course?.group_code}?showReport=true&examId=${exam.uuid}&testType=${testTypeParam}`
      );
    }
  }, [exam?.status]);

  // ===============================
  // EXAM TIMER AUTO-SUBMIT
  // ===============================

  const handleAutoExpire = useCallback(async () => {
    if (!exam) return;
    // Same "checking your answers" animation as a manual End Test; begin() also refuses a second submit when the
    // learner already tapped End Test.
    const stats = useExamStore.getState().getStats();
    const started = useExamSubmitStore
      .getState()
      .begin({ courseCode: exam.course?.group_code, examId: exam.uuid, type: exam.type }, stats.total);
    if (!started) return;
    // Same reasoning as ExamEndConfirmationSheet's endExam(): prefer the
    // type end-exam's own response reports for this exam over exam?.type
    // from the store, which is the authoritative source rather than
    // whatever happened to be in the store at this exact moment.
    let examType: string | null | undefined = exam.type;
    try {
      const res = await apiFetch<{ data: { exam: { type: string | null }; result?: Record<string, number> | null } }>(
        `/v2/exam/end-exam/${exam.uuid}`,
        { method: "POST", cache: "no-store" },
      );
      examType = res.data.exam.type;
      trackTestSubmitted(exam, res, "time_up", language);
      invalidateCutoffMeterQueries(queryClient, { test_type: exam.type ?? undefined, test_id: exam.uuid, course_id: exam.course?.group_code });
    } catch (error) {
      console.error(error);
    }
    useExamSubmitStore.getState().settle(examType);
  }, [exam, language, queryClient]);

  // The animation ends -> open the report (what the End Test sheet / timer expiry used to do straight away).
  const onSubmitAnimationEnd = useCallback(() => {
    const target = useExamSubmitStore.getState().target;
    if (!target) return;
    goToReport(target.courseCode, target.examId, target.type);
  }, [goToReport]);

  // Leaving the exam page (report opened, back, refresh) clears the hand-off so the next exam can submit.
  useEffect(() => () => useExamSubmitStore.getState().reset(), []);

  const examKind = exam?.type === "chapter" ? "chapter" : exam?.type === "sectional" ? "sectional" : "full";
  const submitOverlay = (
    <SubmitOverlay
      key="submit-overlay"
      open={submitPhase === "running"}
      type={examKind === "chapter" ? "topic" : "full"}
      total={submitTotal}
      done={submitDone}
      lang={motionLang}
      note={tMotion(`${examKind}Submitted`)}
      onFinish={onSubmitAnimationEnd}
    />
  );

  // The exam countdown + server heartbeat now live in <ExamTimerWatcher />
  // (rendered first in both return paths below). Its `remaining` state ticks
  // every second; called here, that re-rendered this whole question — markdown
  // and all four options — every second, while the value was never read.
  const examTimer = <ExamTimerWatcher examId={examId} onExpire={handleAutoExpire} />;

  // ===============================
  // CONTEXT (recalculates when exam or language changes)
  // ===============================

  const ctx = getExamContext();
  const question = ctx.currentQuestion;
  const section = ctx.currentSection;
  const translation = ctx.translation;

  // CC-210: some exams (HSSC) add a fixed 5th row "Not attempted" after the question's own options. It comes from
  // the exam setting, never from question data, and is worded in the language the question is shown in.
  const notAttemptedLang = toNotAttemptedLang(translation?.locale ?? language);
  const notAttemptedLabel = tNotAttempted(
    notAttemptedLang === "hi" ? "optionHi" : notAttemptedLang === "mr" ? "optionMr" : "optionEn",
  );
  const shownOptions = withNotAttemptedOption(
    translation?.options ?? [],
    !!exam?.settings?.not_attempted_option,
    notAttemptedLabel,
  );
  const selectedOption = question?.user_option ?? null;

  // ===============================
  // SYNC DRAFT ANSWER + PAUSE/RESUME QUESTION TIMER
  // ===============================

  useEffect(() => {
    const prevId = prevQuestionIdRef.current;
    const newId  = question?.id ?? null;

    // Save elapsed for the question we're leaving
    if (prevId !== null && prevId !== newId) {
      elapsedMapRef.current.set(prevId, elapsedRef.current);
    }

    // Track current question
    prevQuestionIdRef.current = newId;

    // Restore elapsed for the question we're entering (0 on first visit)
    const saved = newId != null ? (elapsedMapRef.current.get(newId) ?? 0) : 0;
    elapsedRef.current = saved;

    setDraftAnswer(question?.user_option ?? null);
    // question?.id: the attempt loads after the first render (a Resume or a refresh opens at Q1 with the
    // exam still empty), and the position does not change then, so the saved answer was never picked up.
  }, [ctx.sectionIndex, ctx.questionIndex, question?.id]);

  // ===============================
  // TIMER (PRODUCTION SAFE)
  // ===============================

  const handleSaveAndNext = useCallback(() => {
    if (!draftAnswer || !question || !exam) return;

    const option     = String(Number(draftAnswer) + 1);
    const timeSpent  = elapsedRef.current;

    answer(draftAnswer);

    const answerPayload = { exam_id: exam.uuid, question_id: question.id, user_option: option as any, time_spent: timeSpent };

    submitAnswer(answerPayload).catch((err) => {
      console.error("[submit-answer] FAILED:", err);
      // answer() above already marked this question as answered in local
      // state regardless of whether the network call succeeds, so a failed
      // submission was previously silent — the UI showed the question as
      // saved while the backend never actually recorded it. Surface it so
      // the user has a chance to go back and re-save it during the exam,
      // rather than only discovering the loss after grading.
      toast.error("Your answer couldn't be saved. Please check it again before submitting.");
    });

    setDirection(1);
    next();
  }, [draftAnswer, question, exam, answer, next]);

  useEffect(() => {
    if (!question) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [question]);

  // ===============================
  // NAVIGATION
  // ===============================

  const goNext = useCallback(() => {
    setDirection(1);
    next();
  }, [next]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    prev();
  }, [prev]);

  // ===============================
  // SAVE & END
  // ===============================

  const handleSaveAndEndTest = useCallback(() => {
    if (!draftAnswer || !question || !exam) return;

    const option    = String(Number(draftAnswer) + 1);
    const timeSpent = elapsedRef.current;

    answer(draftAnswer);

    // Deliberately not awaited — end-exam shouldn't wait on this network
    // call to open the confirmation sheet. But it must still be caught:
    // this was previously a bare fire-and-forget call, so a failure here
    // (the exact "API unreachable POST /v2/exam/answer" case Sentry
    // reported "Unhandled" — an uncaught promise rejection) silently lost
    // the last answer with no diagnostic and no user-facing signal.
    submitAnswer({
      exam_id:     exam.uuid,
      question_id: question.id,
      user_option: option as any,
      time_spent:  timeSpent,
    }).catch((err) => {
      console.error("[submit-answer] FAILED:", err);
      toast.error("Your last answer couldn't be saved. Please check it again before submitting.");
    });

    open("end-exam");
  }, [draftAnswer, question, exam, answer, open]);

  // ===============================
  // CLEAR RESPONSE
  // ===============================

  // Client-side only for now (same as the Daily Test): there is no exam
  // question-report endpoint yet, so this just acknowledges the tap.
  const handleReportQuestion = useCallback(() => {
    toast.success("Question reported. Our team will review it.");
  }, []);

  const handleClearResponse = useCallback(() => {
    if (!question || !exam) return;

    const wasSaved = !!question.user_option;

    setDraftAnswer(null);
    clear();

    if (wasSaved) {
      apiFetch("/v2/exam/clear-answer", {
        method: "POST",
        body: JSON.stringify({
          exam_id: exam.uuid,
          question_id: question.id,
        }),
      }).catch(console.error);
    }
  }, [question, exam, clear]);

  // ===============================
  // MARK FOR REVIEW AND NEXT
  // ===============================

  const handleMarkForReviewAndNext = useCallback(() => {
    if (!question || !exam) return;

    if (draftAnswer) {
      answer(draftAnswer);
    }

    toggleReview();

    const option    = draftAnswer ? String(Number(draftAnswer) + 1) : null;
    const timeSpent = elapsedRef.current;

    const payload = {
      exam_id:     exam.uuid,
      question_id: question.id,
      user_option: option,
      time_spent:  timeSpent,
    };
    apiFetch("/v2/exam/mark-review", {
      method: "POST",
      body: JSON.stringify(payload),
    }).catch((err) => {
      console.error("[mark-review] FAILED:", err);
    });

    setDirection(1);
    next();
  }, [draftAnswer, question, exam, answer, toggleReview, next]);

  // Publish the current question's mark state + toggle for the compact phone header (layout/exam/Topbar).
  const setMarkAction = useExamMarkActionStore((s) => s.setAction);
  const questionIsMarked = !!question?.marked_for_review;
  const hasQuestion = !!question;
  useEffect(() => {
    setMarkAction(hasQuestion ? { isMarked: questionIsMarked, toggle: handleMarkForReviewAndNext } : null);
    return () => setMarkAction(null);
  }, [hasQuestion, questionIsMarked, handleMarkForReviewAndNext, setMarkAction]);

  // Open the exam in the learner's CONTENT language (the enrollment's language, else the site language) instead
  // of a fixed default. A tap on the language button still wins for this exam (store: languageChosen).
  const appLocale = useLocale();
  const { courses: myCourses } = useMyActiveCourses();
  const examCourseCode = exam?.course?.group_code as string | undefined;
  const courseLanguage = [myCourses?.active_course, ...(myCourses?.courses ?? [])].find(
    (c) => c?.group_code === examCourseCode,
  )?.language;
  const setDefaultLanguage = useExamStore((s) => s.setDefaultLanguage);
  const hasExam = !!exam;
  useEffect(() => {
    if (hasExam) setDefaultLanguage(questionContentLocale(courseLanguage, appLocale));
  }, [hasExam, examCourseCode, courseLanguage, appLocale, setDefaultLanguage]);

  // ===============================
  // KEYBOARD (STABLE)
  // ===============================

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (useExamSubmitStore.getState().phase === "running") return;
      if (e.key === "Enter") handleSaveAndNext();
      if (e.key === "ArrowLeft") goPrev();
      if (e.key === "ArrowRight") goNext();
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleSaveAndNext, goPrev, goNext]);

  useEffect(() => {
    isFirstRender.current = false;
  }, []);

  // ===============================
  // GUARDS
  // ===============================

  // The watcher is the first child of a fragment in BOTH returns, so React
  // keeps the same instance (timer + heartbeat) across skeleton ↔ content.
  if (isLoading || !exam || !question || !section || !translation) {
    return (
      <>
        {examTimer}
        <ExamSkeleton />
        {submitOverlay}
      </>
    );
  }
  const currentQNo = ctx.questionIndex + 1;
  const totalInSection = section.questions.length;

  const isLastInSection = currentQNo === totalInSection;
  const isFirstInSection = currentQNo === 1;
  const isVeryLast = isLastInSection && ctx.sectionIndex === ctx.sections.length - 1;
  // Whole-test numbering ("Question 31 / 150"), matching the progress strip;
  // the navigator grid keeps per-section numbers.
  let totalQuestions = 0;
  let questionsBefore = 0;
  ctx.sections.forEach((s, i) => {
    totalQuestions += s.questions.length;
    if (i < ctx.sectionIndex) questionsBefore += s.questions.length;
  });
  const overallQNo = questionsBefore + currentQNo;

  // Active-section questions for the mobile QuestionsDock — plain (not
  // memoized): this runs after the early-return guard above, so a hook here
  // would violate the Rules of Hooks (see the comment on that guard).
  const dockQuestions: QuestionDockItem[] = section.questions.map((q: AttemptQuestion, index: number) => ({
    status: q.marked_for_review ? "review" : q.user_option ? "answered" : q.visited ? "notAnswered" : "notVisited",
    isActive: index === ctx.questionIndex,
  }));

  // ===============================
  // RENDER
  // ===============================

  return (
    <>
    {examTimer}
    {submitOverlay}
    <div className="flex h-full flex-col gap-3 py-3 lg:p-3 lg:pl-3">
      {/* Question card — mobile: full width, flush against the screen edges
          (no side padding on the wrapper, square corners); desktop: the
          inset rounded card, unchanged. */}
      <Card
        bgcolor="white"
        border="border-none"
        padding={0}
        borderRadius={12}
        className="relative flex flex-1 flex-col !h-auto !min-h-0 max-lg:!rounded-none max-lg:!mb-3"
      >
        {/* Scrolling question area (bottom padding clears the fixed action bar below `lg`) */}
        {/* pb-40 clears the fixed footer's three stacked rows (action bar +
            collapsed QuestionsDock header + "Need help?"). */}
        <div className="flex-1 overflow-y-auto pb-32 lg:pb-0">
          <QuestionTransition
            questionKey={`${ctx.sectionIndex}-${ctx.questionIndex}`}
            direction={direction || 1}
            canPrev={!(isFirstInSection && ctx.sectionIndex === 0)}
            canNext={!isVeryLast}
            onSwipePrev={goPrev}
            onSwipeNext={goNext}
            wrapperClassName="min-h-full"
            className="flex min-h-full w-full flex-col gap-4 p-4 lg:p-5"
          >
              <QuestionMetaBar
                chip={section.section?.name}
                hideChipOnMobile
                isMarked={!!question.marked_for_review}
                onToggleMark={handleMarkForReviewAndNext}
                hideMarkBelowMd
                onReport={handleReportQuestion}
                trailing={
                  <QuestionStats elapsedRef={elapsedRef} resetKey={`${ctx.sectionIndex}-${ctx.questionIndex}`} />
                }
              />

              <Text as="p" variant="heading-large" weight="semibold" color="gray-normal">
                Question {overallQNo}{" "}
                <Text as="span" variant="body-large" color="gray-subtle">
                  / {totalQuestions}
                </Text>
              </Text>

              <MathJax content={translation?.text}>
                <Text as="div" variant="body-large">
                  <TextMarkDown>{translation?.text ?? ""}</TextMarkDown>
                </Text>
              </MathJax>
              {translation?.image && (
                <div className="flex w-full justify-center">
                  <div className="relative aspect-video h-[160px] w-[160px] overflow-hidden rounded-md">
                    <Image src={translation.image} alt="" fill />
                  </div>
                </div>
              )}

              <OptionsGrid options={shownOptions} breakpoint="lg" className="gap-2">
                {shownOptions.map((opt: any, index: number) => {
                  const value = String(index);
                  const isSelected = draftAnswer === value;

                  return (
                    <QOption
                      key={index}
                      value={{
                        text: opt.text,
                        index,
                        image: opt.image,
                      }}
                      mainContainer={{
                        borderwidth: 2,
                        padding: "8px 12px",
                        bgcolor: isSelected ? "!bg-brand/9" : "",
                        bordercolor: isSelected ? "!border-brand" : "",
                      }}
                      counter={{
                        backgroundColor: isSelected ? "!bg-brand/9" : "",
                        borderColor: isSelected ? "!border-brand" : "",
                      }}
                      onClick={() => setDraftAnswer(value)}
                    />
                  );
                })}
              </OptionsGrid>

              {/* Neutral Nibbu note (graded test: the right answer stays hidden until submit). */}
              {draftAnswer != null && (
                <NibNote
                  key={`${ctx.sectionIndex}-${ctx.questionIndex}-${draftAnswer}-${question.user_option === draftAnswer}`}
                  title={tMotion(question.user_option === draftAnswer ? "savedTitle" : "notedTitle")}
                  detail={tMotion(question.user_option === draftAnswer ? "savedBody" : "notedBody")}
                />
              )}

              <InfoStrip>Select the best answer from the options above. Tap the selected option again to clear it.</InfoStrip>
          </QuestionTransition>
        </div>

      </Card>

      {/* Footer. Below `lg` it's a flush, full-width fixed block at the very
          bottom — the action-bar row and the "Need help?" row stacked in one
          fixed container (not two independently-fixed bars) so they touch
          with zero gap between them regardless of either row's exact height.
          The question card above reserves a small bottom margin
          (`max-lg:!mb-3`) so the page's gray background shows as a real gap
          above this block instead of the card butting straight into it. */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex flex-col lg:static lg:inset-auto lg:z-auto lg:shrink-0 lg:gap-3">
        <div className="border-t border-gray-200 bg-white px-3 py-2 shadow-[0_-4px_10px_rgba(0,0,0,0.06)] lg:rounded-xl lg:border-0 lg:px-5 lg:py-4 lg:shadow-none">
          <AttemptActionBar
            legacy
            compactMobile
            onPrevious={goPrev}
            previousDisabled={isFirstInSection && ctx?.sectionIndex === 0}
            onPrimary={isVeryLast ? handleSaveAndEndTest : handleSaveAndNext}
            primaryDisabled={!draftAnswer}
            primaryLabel={isVeryLast ? "Save and End Test" : "Save and Next"}
            onClear={handleClearResponse}
            clearDisabled={!selectedOption && !draftAnswer}
          />
        </div>

        {/* Collapsible questions dock — between the action bar and "Need
            help?", not a bottom-sheet modal. Shows the ACTIVE SECTION's
            questions only. */}
        <div className="border-t border-gray-200 bg-white lg:hidden">
          <QuestionsDock
            questions={dockQuestions}
            onSelect={(index) => jumpTo(ctx.sectionIndex, index)}
            footer={
              <button
                type="button"
                onClick={() => openGlobalModal("helpsport")}
                className="body-small flex items-center gap-1.5 text-surface-gray-muted"
              >
                <WarningCircleIcon variant="help" size={16} />
                <span>
                  Need help? <span className="!font-semibold text-brand">Contact Support</span>
                </span>
              </button>
            }
          />
        </div>

        {/* "Need help?" bar — desktop only; on phones the link lives inside the Questions dock above. */}
        <div className="hidden border-t border-gray-200 bg-white px-4 py-2 lg:block lg:rounded-xl lg:border-0 lg:shadow-none">
          <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => openGlobalModal("helpsport")}
              className="body-small flex items-center gap-1.5 text-surface-gray-muted"
            >
              <WarningCircleIcon variant="help" size={16} />
              <span>
                Need help? <span className="!font-semibold text-brand">Contact Support</span>
              </span>
            </button>
            <div className="hidden items-center gap-1.5 body-small text-surface-gray-muted sm:flex">
              <Maximize size={14} />
              <span>Press F to toggle fullscreen</span>
            </div>
          </div>
        </div>
      </div>
      <ContactUsModal />
    </div>
    </>
  );
}

/**
 * Owns useExamTimer (1s countdown + 60s server heartbeat, auto-submit on
 * expiry) so its per-second state updates re-render only this null component.
 */
const ExamTimerWatcher = memo(function ExamTimerWatcher({
  examId,
  onExpire,
}: {
  examId: string;
  onExpire: () => void;
}) {
  useExamTimer({ examId, initialRemaining: 0, onExpire });
  return null;
});

/* -------------------------------------------------------------------------- */
/* Question header: subject chip · Mark for Review · per-question clock · marks */
/* -------------------------------------------------------------------------- */

const formatClock = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

// The per-question clock ticks in the ref owned by MainContent; this small
// component polls it, so the once-a-second update re-renders ONLY this text —
// not the question, options or panels (it used to re-render the whole page).
const ElapsedClock = memo(function ElapsedClock({
  elapsedRef,
  resetKey,
}: {
  elapsedRef: React.MutableRefObject<number>;
  resetKey: string;
}) {
  const [secs, setSecs] = useState(elapsedRef.current);

  useEffect(() => {
    setSecs(elapsedRef.current);
    const id = setInterval(() => setSecs(elapsedRef.current), 500);
    return () => clearInterval(id);
  }, [resetKey, elapsedRef]);

  return <>{formatClock(secs)}</>;
});

// Per-question clock + the (+1 / -0) marking chips.
const QuestionStats = memo(function QuestionStats({
  elapsedRef,
  resetKey,
}: {
  elapsedRef: React.MutableRefObject<number>;
  resetKey: string;
}) {
  return (
    <div className="flex items-center gap-4">
      <div className="hidden h-6 w-px bg-gray-200 sm:block" />

      <Text as="p" variant="body-medium" color="primary-normal">
        <ElapsedClock elapsedRef={elapsedRef} resetKey={resetKey} />
      </Text>

      <div className="flex items-center gap-1">
        <CounterCard
          textClass="!text-[var(--icon-positive-normal)] !font-semibold"
          value="+1"
          fontFamily="body-medium"
          rounded="rounded-sm"
          border="border-none"
          bgColor="!bg-[var(--icon-positive-subtle)]/12"
          width="w-9"
          height="h-6"
        />
        <CounterCard
          textClass="!text-[var(--icon-negative-normal)] !font-semibold"
          value="-0"
          fontFamily="body-medium"
          rounded="rounded-sm"
          border="border-none"
          bgColor="!bg-[var(--icon-negative-normal)]/12"
          width="w-9"
          height="h-6"
        />
      </div>
    </div>
  );
});
