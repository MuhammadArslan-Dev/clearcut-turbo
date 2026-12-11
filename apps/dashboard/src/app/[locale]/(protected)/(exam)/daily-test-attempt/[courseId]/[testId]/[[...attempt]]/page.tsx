"use client";

import { OptionsGrid } from "@clearcut/ui/options-grid";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { toast } from "react-toastify";
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Crown,
  FileText,
  Lightbulb,
  ListChecks,
  Maximize,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { usePaywallsStore } from "@/components/features/PayWalls/usePaywallsStore";
import { parseFreeCreditsLock, type FreeCreditsLock } from "@/lib/api/freeCredits";
import { useFreeCreditsAbandonBeacon } from "@/components/features/free-credits/useFreeCreditsAbandonBeacon";
import { useEnrollmentForCourse } from "@/components/features/daily-tests/hooks/useEnrollmentForCourse";
import DailyTestReviewRow, { type ReviewStatus } from "@/components/features/daily-tests/DailyTestReviewRow";
import { getOutcome } from "@clearcut/motion/test/flow";
import { scoringToResultData } from "@/lib/api/scoring";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateCutoffMeterQueries } from "@/components/features/preparation/hooks/useProgressCapabilities";
import { SubmitOverlay } from "@/components/features/test-motion/SubmitOverlay";
import { NibNote } from "@clearcut/motion/test/mini-test";
import TestStartIntro, { useMotionLang } from "@/components/features/test-motion/TestStartIntro";
import { useDailyTestFlowNavigation } from "@/components/features/daily-tests/hooks/useDailyTestFlowNavigation";
import Text from "@clearcut/ui/text";
import { Button } from "@clearcut/ui/button";
import { Card } from "@clearcut/ui/card";
import CounterCard from "@/components/ui/cards/CounterCard";
import QOption from "@/components/ui/cards/QuestionMaterial/Qoption/QOption";
import QuestionMath from "@/components/features/mathjax/Math";
import TextMarkDown from "@/components/ui/widgets/TextMarkDown";
import AttemptTopbar from "@/components/features/attempt-ui/AttemptTopbar";
import AttemptSummaryStrip from "@/components/features/attempt-ui/AttemptSummaryStrip";
import LiveTimeLeft from "@/components/features/attempt-ui/LiveTimeLeft";
import AttemptProgress from "@/components/features/attempt-ui/AttemptProgress";
import TipCard from "@/components/features/attempt-ui/TipCard";
import QuestionMetaBar from "@/components/features/attempt-ui/QuestionMetaBar";
import InfoStrip from "@/components/features/attempt-ui/InfoStrip";
import InfoRow from "@/components/features/daily-tests/InfoRow";
import AttemptActionBar from "@/components/features/attempt-ui/AttemptActionBar";
import QuestionsDock from "@/components/features/attempt-ui/QuestionsDock";
import FullscreenButton from "@/components/features/attempt-ui/FullscreenButton";
import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import ModalHeader from "@/components/features/test-series/components/ModalHeader";
import DashboardShell from "@/components/layout/dasbboard/DashboardShell";
import MobilePageHeader from "@/components/layout/MobilePageHeader";
import DailyTestBand from "@/components/features/daily-tests/DailyTestBand";
import ScoreRing, { scoreTier, tierSurface } from "@/components/ui/ScoreRing";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import ContactUsModal from "@/components/modals/contact-us/ContactUsModal";
import { useModalStore } from "@/store/modal/useModalStore";
import { trackLiteTestAbandoned, trackLiteTestStarted, trackLiteTestSubmitted, watchTestAbandoned } from "@/lib/analytics/testFunnel";
import {
  ChevronIcon,
  LogoutDoorIcon,
  ClockIcon,
  LanguageIcon,
  ChartSuccessBarIcon,
  WarningCircleIcon,
  CrossIcon,
} from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import {
  startDailyTest,
  submitDailyTest,
  DailyTestQuestion,
  DailyTestResult,
} from "@/lib/api/dailyTests";
import { isApiError, isNetworkFailure } from "@/lib/api/api-error";
import { logger } from "@/lib/sentry/sentry-logger";
import { Link } from "@/i18n/navigation";
import {
  saveDailyTestState,
  loadDailyTestState,
  clearDailyTestState,
  clearStaleDailyTestState,
} from "@/lib/dashboard/dailyTestLocalState";
import { useInvalidateDailyTestExams } from "@/components/features/daily-tests/hooks/useDailyTestExams";
import { useInvalidateDailyTestHistory, useDailyTestHistory } from "@/components/features/daily-tests/hooks/useDailyTestHistory";
import { useInvalidateDailyTestAttempts } from "@/components/features/daily-tests/hooks/useDailyTestAttempts";
import { useDailyTestResult, useSetDailyTestResult } from "@/components/features/daily-tests/hooks/useDailyTestResult";
import { SECONDS_PER_QUESTION } from "@/components/features/daily-tests/constants";
import { isUsableDailyTestId } from "@/components/features/daily-tests/testId";

// Its own full-screen chrome (topbar, timer/progress/tip strip, Test
// Information + Quick Tips sidebar, question navigator) — a purpose-built
// layout for the "Daily Test" mockup rather than the multi-section
// real-exam ExamShell/Topbar (components/layout/exam/*), which assumes
// sections and a different sidebar shape this single flat question list
// doesn't have. "Mark for review" and "Report Question" are local-only
// (never sent to the backend): Daily Test has no per-question review or
// report endpoint, and neither affects scoring, so keeping them client-side
// (report just toasts a confirmation) matches the visual behavior without
// inventing backend support nothing else needs yet.

// Intl locale per app locale, so dates render in the user's language.
const DATE_LOCALES: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };

type QuestionStatus = "notVisited" | "answered" | "notAnswered" | "review";

type ViewState =
  | { phase: "loading" }
  | { phase: "locked"; creditsLock?: FreeCreditsLock }
  | { phase: "attempting"; attemptId: string; testDate: string; sectionName: string | null; adaptive: boolean; questions: DailyTestQuestion[] }
  | { phase: "result"; result: DailyTestResult }
  | { phase: "error"; message: "loadFailed" | "submitFailed" };

export default function DailyTestAttemptPage() {
  const flow = useDailyTestFlowNavigation();
  const t = useTranslations("DailyTests");
  const locale = useLocale();
  const params = useParams<{ courseId: string; testId: string; attempt?: string[] }>();
  const { courseId, testId } = params;
  // CC-190: a link built without a test id ends up here as /null or /undefined — see the redirect effect below.
  const testIdUsable = isUsableDailyTestId(testId);
  // Optional third segment: /new → start a new numbered attempt of this same
  // test; /<attemptId> → show that specific past attempt's result; absent →
  // resume/start (or the latest result of a completed test).
  const attemptSegment = params.attempt?.[0];
  const retake = attemptSegment === "new";
  const attemptParam = attemptSegment && !retake ? attemptSegment : null;
  const invalidateDailyTestAttempts = useInvalidateDailyTestAttempts();
  const invalidateDailyTestExams = useInvalidateDailyTestExams();
  const invalidateDailyTestHistory = useInvalidateDailyTestHistory();
  const openGlobalModal = useModalStore((s) => s.open);
  // Already fetched (and cached — see useDailyTestHistory) by the history
  // page the user just came from; reused here only for the exam's display
  // name/type, so this never triggers its own extra loading state on a
  // normal click-through.
  const { history, isLoading: historyLoading } = useDailyTestHistory(courseId);
  const setCachedResult = useSetDailyTestResult();
  const queryClient = useQueryClient();

  // A test the history already says is completed is read through the cached
  // result query instead of POSTing /start again — so re-opening it is
  // instant after the first load, and never re-creates/touches the attempt.
  const attemptedItem = history?.tests.find(
    (t) => String(t.test_id) === String(testId) && t.attempted && t.attempt_id != null,
  );
  const completedAttemptId = !testIdUsable || retake ? null : (attemptParam ?? attemptedItem?.attempt_id ?? null);
  const { result: cachedResult, isError: resultError } = useDailyTestResult(courseId, testId, completedAttemptId);

  const [state, setState] = useState<ViewState>({ phase: "loading" });
  // Bumped by the "Try again" button on the load-failed screen to run the start effect once more.
  const [loadTick, setLoadTick] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [visited, setVisited] = useState<Set<number>>(new Set());
  const [markedForReview, setMarkedForReview] = useState<Set<number>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftOption, setDraftOption] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [navSheetOpen, setNavSheetOpen] = useState(false);
  const [dismissedSavedBanners, setDismissedSavedBanners] = useState<Set<number>>(new Set());
  // Motion: 3-2-1-Go before a fresh attempt (the time-left clock only mounts after it), then the "checking your
  // answers" animation on submit, which hands over to the animated result view.
  const motionLang = useMotionLang();
  const [introDone, setIntroDone] = useState(false);
  const [submitPhase, setSubmitPhase] = useState<"idle" | "running">("idle");
  const [submitDone, setSubmitDone] = useState(false);
  const submitResultRef = React.useRef<DailyTestResult | null>(null);
  // null = whatever locale the question came back in first; set once the
  // user taps the language button.
  const [language, setLanguage] = useState<string | null>(null);

  // CC-190 (Sentry CLEARCUTOFF-NEXTJS-APP-BB): there is nothing to start without a test id, so go to the
  // course's daily-tests list instead of POSTing /tests/null/start and ending on a 404. The warning carries
  // the referrer so the page that built the link can be found.
  useEffect(() => {
    if (testIdUsable) return;
    logger.warn("Daily test opened without a test id", {
      tags: { module: "daily-test-attempt" },
      extra: { courseId, testId, referrer: typeof document !== "undefined" ? document.referrer : "" },
    });
    flow.replace(`/daily-tests/${courseId}`);
  }, [testIdUsable, courseId, testId, flow]);

  useEffect(() => {
    if (!testIdUsable) return;
    // Wait for history so a completed test isn't started (POST) needlessly;
    // it's read via the result query above instead. If the result query
    // fails, fall through to start(), which also returns a completed result.
    if (historyLoading) return;
    if (completedAttemptId != null && !resultError) return;
    // A response that arrives after this run was replaced (Retry tapped, deps changed, unmount) must not
    // overwrite the newer state.
    let cancelled = false;
    // One automatic retry for a network failure or a 5xx, never for a 4xx. Safe because the backend's
    // start resumes the in-progress attempt instead of creating a second one.
    const startWithRetry = async () => {
      try {
        return await startDailyTest(courseId, testId, { retake });
      } catch (err) {
        const retryable = isNetworkFailure(err) || (isApiError(err) && err.status >= 500);
        if (!retryable) throw err;
        await new Promise((resolve) => setTimeout(resolve, 1000));
        if (cancelled) throw err;
        return await startDailyTest(courseId, testId, { retake });
      }
    };
    startWithRetry()
      .then((res) => {
        if (cancelled) return;
        const data = res.data;
        if (data.status === "completed") {
          setState({ phase: "result", result: data });
        } else {
          setState({
            phase: "attempting",
            attemptId: data.attempt_id,
            testDate: data.test_date,
            sectionName: data.topic_meta?.section_name ?? null,
            adaptive: data.adaptive === true,
            questions: data.questions,
          });

          // Any OTHER saved attempt of this same test (abandoned mid-way,
          // then superseded by this one — a retake or a new day) is no
          // longer resumable; sweep it before touching this attempt's key.
          clearStaleDailyTestState(courseId, testId, data.attempt_id);

          // Resume in-progress local answers for THIS exact attempt (same
          // attempt_id the backend just handed back — see loadDailyTestState's
          // docblock for why that's a safe match). Deliberately NOT gated on
          // `retake`: the backend's resolveAttempt() checks "is the latest
          // attempt still in_progress?" BEFORE it even looks at the retake
          // flag, so a `/new` URL's refresh (retake=true is sent on every
          // load of that URL, not just the first) still resumes the SAME
          // attempt_id as long as it hasn't been submitted yet — matching
          // that exact behavior is why keying strictly off attempt_id (never
          // off the URL's retake segment) is correct here. Falls through to
          // the normal "first question visited" default when there's
          // nothing saved (first load of this attempt, or a genuine new
          // attempt row whose fresh attempt_id can't match an old key).
          const saved = loadDailyTestState(courseId, testId, data.attempt_id);
          const validIds = new Set(data.questions.map((q) => q.question_id));

          if (saved) {
            setAnswers(
              Object.fromEntries(
                Object.entries(saved.answers).filter(([qId]) => validIds.has(Number(qId))),
              ),
            );
            setVisited(new Set(saved.visited.filter((id) => validIds.has(id))));
            setMarkedForReview(new Set(saved.markedForReview.filter((id) => validIds.has(id))));
            setCurrentIndex(Math.min(Math.max(saved.currentIndex, 0), data.questions.length - 1));
            // An attempt that is already under way (refresh) resumes without the countdown.
            if (Object.keys(saved.answers).length > 0 || saved.currentIndex > 0) setIntroDone(true);
          } else {
            const first = data.questions[0];
            if (first) setVisited(new Set([first.question_id]));
          }
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (isApiError(err) && err.status === 403) {
          // CC-196: 403 free_credits_exhausted (a retake with no credits left) opens the credits lock screen.
          setState({ phase: "locked", creditsLock: parseFreeCreditsLock(err) ?? undefined });
        } else {
          // Report every load failure (CC-177) with the test, so "Failed to load test" can be counted in Sentry.
          // A dropped connection is expected on mobile networks: breadcrumb only, like the rest of the app.
          const options = {
            tags: { module: "daily-test-attempt" },
            extra: { courseId, testId, retake, ...(isApiError(err) ? err.toContext() : {}) },
          };
          if (isNetworkFailure(err)) logger.breadcrumb("Daily test failed to load (network)", options);
          else logger.error(err, options);
          setState({ phase: "error", message: "loadFailed" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, testId, testIdUsable, historyLoading, completedAttemptId, resultError, retake, loadTick]);

  const questions = state.phase === "attempting" ? state.questions : [];
  const currentQuestion = questions[currentIndex] ?? null;
  const activeAttemptId = state.phase === "attempting" ? state.attemptId : null;

  // Mirror progress to localStorage as the user answers/navigates — see
  // dailyTestLocalState's docblock. Runs only once the attempt is actually
  // restored/established (the restore above and this effect can never race:
  // the restore's setAnswers/setVisited/etc. are batched into the SAME
  // render that first flips `activeAttemptId` non-null, so this effect never
  // fires against the pre-restore empty defaults for an attempt that has
  // saved data). A no-op write when nothing changed since the last save is
  // harmless — localStorage, not a network call.
  useEffect(() => {
    if (!activeAttemptId) return;
    saveDailyTestState(courseId, testId, activeAttemptId, {
      answers,
      visited: Array.from(visited),
      markedForReview: Array.from(markedForReview),
      currentIndex,
    });
  }, [activeAttemptId, answers, visited, markedForReview, currentIndex, courseId, testId]);

  // Toggle between English and the test's other language — derived from the
  // translations the questions actually carry, so it never offers a locale
  // that doesn't exist (same failure the full-test button had with a
  // hardcoded "hi").
  const otherLocale = useMemo(() => {
    for (const q of questions) {
      const found = q.translations?.find((t) => t.locale !== "en");
      if (found) return found.locale;
    }
    return null;
  }, [questions]);
  const hasMultipleTranslations =
    otherLocale != null && questions.some((q) => q.translations?.some((t) => t.locale === "en"));
  const activeLocale = language ?? currentQuestion?.translations?.[0]?.locale ?? "en";
  const toggleLocale = activeLocale === "en" ? otherLocale : "en";

  // The current question in the selected language; a question missing that
  // locale falls back to its default (first) translation.
  const displayQuestion = useMemo(() => {
    if (!currentQuestion) return null;
    const t = currentQuestion.translations?.find((tr) => tr.locale === activeLocale);
    return t
      ? { question: t.question, question_image: t.question_image, options: t.options }
      : currentQuestion;
  }, [currentQuestion, activeLocale]);

  useEffect(() => {
    setDraftOption(currentQuestion ? (answers[currentQuestion.question_id] ?? null) : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.question_id]);

  // Test Started / Submitted / Abandoned: the test-series events with test_type "daily_test".
  const enrollment = useEnrollmentForCourse(courseId);
  const examShortName = history?.exam.short_name;
  const analyticsBase = useCallback(
    (attemptId: string, totalQuestions: number, sectionName: string | null, adaptive = false) => ({
      kind: "daily_test" as const,
      testId: String(testId),
      sessionId: attemptId,
      courseId: enrollment?.group_code ?? undefined,
      exam: examShortName,
      sectionName: sectionName ?? undefined,
      totalQuestions,
      // Phase 167: told apart in the A/B read-out (adaptive daily test vs the shared one).
      testMode: adaptive ? ("adaptive" as const) : ("standard" as const),
    }),
    [testId, enrollment?.group_code, examShortName],
  );
  // CC-196: the credits lock screen for a refused start (the modal itself is mounted in the locked view below).
  const lockedCreditsLock = state.phase === "locked" ? state.creditsLock : undefined;
  useEffect(() => {
    if (!lockedCreditsLock || !enrollment?.exam) return;
    usePaywallsStore.getState().open("credits-locked-modal", enrollment.exam, undefined, enrollment, {
      testType: "daily_test",
      surface: "test_start",
      lock: lockedCreditsLock,
    });
    // Once per refused start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedCreditsLock, enrollment?.uuid]);
  // However the credits lock screen is dismissed (Continue Free, X, backdrop, back gesture) the student
  // must not be left on this dead "locked" page: go back to the daily tests list. On a phone opening the
  // sheet pushed an extra history entry (usePaywallsStore.open); a dismiss that did not come from the back
  // gesture pops it first, so goUp() lands on the list and Back never returns to this page.
  const creditsModalOpen = usePaywallsStore((s) => s.isOpen && s.mode === "credits-locked-modal");
  const creditsWasOpenRef = React.useRef(false);
  const creditsMobileRef = React.useRef(false);
  const creditsPoppedRef = React.useRef(false);
  useEffect(() => {
    if (!lockedCreditsLock) return;
    if (creditsModalOpen) {
      creditsWasOpenRef.current = true;
      creditsMobileRef.current = window.matchMedia("(max-width: 768px)").matches;
      creditsPoppedRef.current = false;
      const onPop = () => {
        creditsPoppedRef.current = true;
      };
      window.addEventListener("popstate", onPop);
      return () => window.removeEventListener("popstate", onPop);
    }
    if (!creditsWasOpenRef.current) return;
    creditsWasOpenRef.current = false;
    const list = `/daily-tests/${courseId}`;
    if (creditsMobileRef.current && !creditsPoppedRef.current) {
      window.addEventListener("popstate", () => flow.goUp(list), { once: true });
      window.history.back();
    } else {
      flow.goUp(list);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creditsModalOpen, lockedCreditsLock]);
  // CC-196: a daily retake that took a credit and was left within ~2 minutes tells the server (it decides the refund).
  useFreeCreditsAbandonBeacon({
    active: state.phase === "attempting",
    attemptType: "daily_test_attempt",
    attemptId: state.phase === "attempting" ? String(state.attemptId) : null,
    testType: "daily_test",
    examShort: examShortName,
    paid: enrollment?.status === "active",
    submitting: submitPhase === "running",
  });
  // Wall-clock start of this page visit (a resumed attempt counts from the resume).
  const attemptStartedAtRef = React.useRef<number | null>(null);
  const answersRef = React.useRef(answers);
  answersRef.current = answers;
  useEffect(() => {
    if (state.phase !== "attempting" || !introDone) return;
    attemptStartedAtRef.current ??= Date.now();
    const base = analyticsBase(state.attemptId, state.questions.length, state.sectionName, state.adaptive);
    trackLiteTestStarted(base);
    return watchTestAbandoned((reason) => trackLiteTestAbandoned(base, reason, Object.keys(answersRef.current).length));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAttemptId, introDone]);

  const handleSubmit = useCallback(
    async (finalAnswers?: Record<number, number>, reason: "manual" | "time_up" = "manual") => {
      if (state.phase !== "attempting") return;
      setSubmitting(true);
      setSubmitDone(false);
      setSubmitPhase("running");
      try {
        const res = await submitDailyTest(courseId, testId, state.attemptId, finalAnswers ?? answers, activeLocale);
        const picked = Object.keys(finalAnswers ?? answers).length;
        trackLiteTestSubmitted(analyticsBase(state.attemptId, state.questions.length, state.sectionName, state.adaptive), {
          correct: res.data.score,
          unattempted: state.questions.length - picked,
          timeTakenSeconds: attemptStartedAtRef.current != null ? (Date.now() - attemptStartedAtRef.current) / 1000 : undefined,
          reason,
          language: activeLocale,
        });
        setCachedResult(state.attemptId, res.data);
        // Backend submission is the source of truth from here on — the
        // local draft for this attempt would otherwise sit in storage
        // forever (this test only ever reaches "completed" through this
        // call, never a separate "mark resumed as done" step).
        clearDailyTestState(courseId, testId, state.attemptId);
        invalidateDailyTestAttempts(courseId, testId);
        // The course list's "Attempted"/streak/avg-score, and this exam's
        // own history (score/best-score/avg-time), are now stale.
        invalidateDailyTestExams();
        invalidateDailyTestHistory(courseId);
        // Daily tests feed the Cutoff Meter too (client, 2026-11-12): the backend recalculated it.
        invalidateCutoffMeterQueries(queryClient, { test_type: "daily_test", test_id: testId, course_id: enrollment?.group_code ?? undefined });
        // The "checking your answers" animation plays out, then the result opens in place (see
        // onSubmitAnimationEnd). Its "Back to history" does the flow.goUp that used to run right here: it pops
        // back to this test's Attempt History when the attempt was opened from there, else swaps the attempt
        // entry - never stacks a second History entry.
        submitResultRef.current = res.data;
        setSubmitDone(true);
      } catch {
        setSubmitPhase("idle");
        setState({ phase: "error", message: "submitFailed" });
      } finally {
        setSubmitting(false);
      }
    },
    [state, answers, analyticsBase, activeLocale, invalidateDailyTestExams, invalidateDailyTestHistory, invalidateDailyTestAttempts, setCachedResult, courseId, testId, queryClient, enrollment?.group_code],
  );

  const onSubmitAnimationEnd = useCallback(() => {
    const result = submitResultRef.current;
    if (!result) return;
    submitResultRef.current = null;
    setSubmitPhase("idle");
    setState({ phase: "result", result });
  }, []);

  const goToIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= questions.length) return;
      setCurrentIndex(index);
      const q = questions[index];
      if (q) setVisited((prev) => new Set(prev).add(q.question_id));
    },
    [questions],
  );

  const handleSaveAndNext = useCallback(() => {
    if (!currentQuestion || draftOption == null) return;
    const nextAnswers = { ...answers, [currentQuestion.question_id]: draftOption };
    setAnswers(nextAnswers);
    if (currentIndex === questions.length - 1) {
      handleSubmit(nextAnswers);
    } else {
      goToIndex(currentIndex + 1);
    }
  }, [currentQuestion, draftOption, currentIndex, questions.length, answers, goToIndex, handleSubmit]);

  const handleClear = useCallback(() => {
    setDraftOption(null);
    if (!currentQuestion) return;
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[currentQuestion.question_id];
      return next;
    });
  }, [currentQuestion]);

  // A plain toggle — the mockup shows it as a "Mark for Review" pill beside
  // the question, not a bottom action-bar button, so it doesn't advance to
  // the next question the way the old "mark for review & next" button did.
  const handleToggleMarkForReview = useCallback(() => {
    if (!currentQuestion) return;
    if (draftOption != null) {
      setAnswers((prev) => ({ ...prev, [currentQuestion.question_id]: draftOption }));
    }
    setMarkedForReview((prev) => {
      const next = new Set(prev);
      if (next.has(currentQuestion.question_id)) next.delete(currentQuestion.question_id);
      else next.add(currentQuestion.question_id);
      return next;
    });
  }, [currentQuestion, draftOption]);

  const handleReportQuestion = useCallback(() => {
    toast.success(t("attempt.reported"));
  }, [t]);

  const handleEndTest = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(t("attempt.endConfirm"))
    ) {
      return;
    }
    handleSubmit();
  }, [handleSubmit, t]);

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }, []);

  // "Press F to toggle fullscreen" (footer hint) — wired for real rather
  // than left as decorative copy.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "f") handleToggleFullscreen();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [handleToggleFullscreen]);

  const getStatus = useCallback(
    (q: DailyTestQuestion): QuestionStatus => {
      if (markedForReview.has(q.question_id)) return "review";
      if (answers[q.question_id] != null) return "answered";
      if (visited.has(q.question_id)) return "notAnswered";
      return "notVisited";
    },
    [markedForReview, answers, visited],
  );

  const counts = useMemo(() => {
    const c = { notVisited: 0, answered: 0, notAnswered: 0, review: 0 };
    questions.forEach((q) => {
      c[getStatus(q)]++;
    });
    return c;
  }, [questions, getStatus]);

  const handleReviewLater = useCallback(() => {
    const firstMarkedIndex = questions.findIndex((q) => markedForReview.has(q.question_id));
    if (firstMarkedIndex !== -1) goToIndex(firstMarkedIndex);
  }, [questions, markedForReview, goToIndex]);

  const totalDuration = questions.length * SECONDS_PER_QUESTION;
  const totalMinutes = Math.round(totalDuration / 60);

  const testDateLabel = useMemo(() => {
    if (state.phase !== "attempting") return "";
    return new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? "en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(state.testDate));
  }, [state, locale]);

  // Submit in flight (also time-up and End Test): the "checking your answers" animation sits over the test screen and
  // fades out as the result renders. Same keyed slot in every branch below so the fade survives the swap.
  const submitOverlay = (
    <SubmitOverlay
      key="submit-overlay"
      open={submitPhase === "running"}
      type="daily"
      total={questions.length}
      done={submitDone}
      lang={motionLang}
      onFinish={onSubmitAnimationEnd}
    />
  );

  if (state.phase === "loading") {
    // Cached result (from a previous visit or a just-finished submit) renders
    // straight away — no skeleton at all.
    if (cachedResult) {
      return <DailyTestResultView result={cachedResult} courseId={courseId} testId={testId} />;
    }
    // Already-attempted test: show the result page's own skeleton (inside the
    // sidebar shell) rather than the full-screen attempt one.
    return completedAttemptId != null ? <ResultPageSkeleton /> : <AttemptPageSkeleton />;
  }

  if (state.phase === "locked") {
    return (
      <div className="max-w-2xl mx-auto p-4 text-center flex flex-col items-center gap-4 py-12">
        <h2 className="heading-medium !font-semibold">{t("attempt.lockedTitle")}</h2>
        <p className="body-medium text-surface-gray-muted">
          {t("attempt.lockedDesc")}
        </p>
        <Button onClick={() => flow.goUp(`/daily-tests/${courseId}`)}>{t("attempt.backToHistory")}</Button>
        <LockedContentModal />
      </div>
    );
  }

  if (state.phase === "error") {
    return (
      <div className="max-w-2xl mx-auto p-4 text-center py-12 flex flex-col items-center gap-4">
        <p className="body-medium text-red-500">{t(`attempt.${state.message}`)}</p>
        {/* A failed submit is not retried from here (it would need the answers again): only a failed load. */}
        {state.message === "loadFailed" && (
          <>
            <Button
              onClick={() => {
                setState({ phase: "loading" });
                setLoadTick((n) => n + 1);
              }}
            >
              {t("attempt.retry")}
            </Button>
            <div className="flex items-center gap-4">
              <Link href="/dashboard" className="body-medium text-brand underline">
                {t("attempt.goDashboard")}
              </Link>
              <Button variant="plain" onClick={() => flow.goUp(`/daily-tests/${courseId}`)}>
                {t("attempt.backToHistory")}
              </Button>
            </div>
          </>
        )}
      </div>
    );
  }

  if (state.phase === "result") {
    return (
      <>
        <DailyTestResultView key="result" result={state.result} courseId={courseId} testId={testId} />
        {submitOverlay}
      </>
    );
  }

  // phase === "attempting"
  if (!currentQuestion) return null;

  // 3-2-1-Go before a fresh attempt. The attempt screen (and its time-left clock) mounts only after it.
  if (!introDone) {
    return (
      <TestStartIntro
        type="daily"
        title={t("attempt.headerTitle", { exam: history?.exam.short_name ?? t("list.defaultExam"), date: testDateLabel })}
        questions={questions.length}
        minutes={totalMinutes}
        onStart={() => setIntroDone(true)}
      />
    );
  }

  const currentQNo = currentIndex + 1;
  const percentComplete = Math.round((currentQNo / questions.length) * 100);
  const isMarked = markedForReview.has(currentQuestion.question_id);
  const answeredCount = counts.answered;
  const showSavedBanner =
    answers[currentQuestion.question_id] != null && !dismissedSavedBanners.has(currentQuestion.question_id);

  const questionGrid = (variant: "sidebar" | "sheet") => (
    <div className={variant === "sidebar" ? "grid grid-cols-5 gap-2" : "grid grid-cols-5 gap-3"}>
      {questions.map((q, index) => {
        const status = getStatus(q);
        const isActive = index === currentIndex;

        let bg = "!bg-white";
        let border = "!border-gray-200";
        let text: string | null = null;

        if (isActive) {
          bg = "!bg-brand";
          border = "!border-brand";
          text = "!text-white";
        } else if (status === "review") {
          bg = "!bg-[var(--icon-notice-subtle)]";
          border = "!border-[var(--icon-notice-subtle)]";
          text = "!text-white";
        } else if (status === "answered") {
          bg = "!bg-[var(--icon-positive-subtle)]";
          border = "!border-[var(--icon-positive-subtle)]";
          text = "!text-white";
        } else if (status === "notAnswered") {
          bg = "!bg-[var(--icon-negative-normal)]";
          border = "!border-[var(--icon-negative-normal)]";
          text = "!text-white";
        }

        return (
          <div
            key={q.question_id}
            onClick={() => {
              goToIndex(index);
              if (variant === "sheet") setNavSheetOpen(false);
            }}
            className="cursor-pointer"
          >
            <CounterCard
              value={String(index + 1)}
              border={`border-2 ${border}`}
              fontFamily="body-large"
              bgColor={bg}
              rounded="rounded-md"
              textClass={`!font-semibold ${text ?? ""}`}
            />
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="flex h-dvh flex-col overflow-hidden bg-[var(--background-gray-subtle)]">
        <AttemptTopbar
          title={t("attempt.headerTitle", { exam: history?.exam.short_name ?? t("list.defaultExam"), date: testDateLabel })}
          meta={t("attempt.headerMeta", { count: questions.length, minutes: totalMinutes, exam: history?.exam.short_name ?? "…" })}
          quote={t("attempt.quote")}
          actions={
            <>
              {hasMultipleTranslations && toggleLocale && (
                <button
                  onClick={() => setLanguage(toggleLocale)}
                  aria-label={t("attempt.changeLanguage")}
                  className="cursor-pointer"
                >
                  <LanguageIcon size={30} />
                </button>
              )}
              <Button sx={{ borderRadius: "10px" }} variant="soft" color="gray" size="sm" onClick={handleEndTest}>
                <div className="flex items-center gap-[6px]">
                  <span>{t("attempt.endTest")}</span>
                  <LogoutDoorIcon size={16} />
                </div>
              </Button>
              <FullscreenButton onClick={handleToggleFullscreen} label={t("attempt.toggleFullscreen")} />
            </>
          }
        />

        <div className="flex-1 overflow-y-auto">
          {/* Mobile: full width, flush against the screen edges (no side
              padding, square-cornered cards) — matching the full exam page.
              Desktop: unchanged, the inset centered column. */}
          <div className="mx-auto flex max-w-[1280px] flex-col gap-4 py-4 lg:px-4">
            {/* Time left / progress / focus-tip strip — shared with the full exam page */}
            <AttemptSummaryStrip
              className="max-lg:!rounded-none"
              time={
                <LiveTimeLeft
                  duration={totalDuration}
                  onComplete={() => {
                  if (submitPhase !== "running") void handleSubmit(undefined, "time_up");
                }}
                  labels={{
                    timeLeft: t("attempt.timeLeft"),
                    hours: t("attempt.hours"),
                    minutes: t("attempt.minutes"),
                    seconds: t("attempt.seconds"),
                  }}
                />
              }
              progress={<AttemptProgress position={currentQNo} total={questions.length} percent={percentComplete} />}
              tip={
                <TipCard
                  icon={
                    answeredCount > 0 ? <Lightbulb size={24} className="text-[var(--color-warning-strong)]" /> : undefined
                  }
                  title={answeredCount > 0 ? t("attempt.doingGreat") : t("attempt.stayFocused")}
                  body={answeredCount > 0 ? t("attempt.keepGoing") : t("attempt.completeTest")}
                />
              }
            />

            {/* Test Information + question + navigator, 3-column on desktop */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
              {/* Left sidebar — desktop only */}
              <aside className="hidden w-[260px] shrink-0 flex-col gap-4 lg:flex">
                <Card bgcolor="white" border="border-none" padding="16px" borderRadius={12}>
                  <div className="mb-3 flex items-center gap-2">
                    <FileText size={18} className="text-brand" />
                    <Text as="p" variant="body-medium" weight="semibold" color="gray-normal">
                      {t("attempt.testInformation")}
                    </Text>
                  </div>
                  <div className="flex flex-col gap-3">
                    <InfoRow compact icon={<FileText size={16} className="text-[var(--color-surface-gray-muted)]" />} label={t("attempt.exam")} value={history?.exam.short_name ?? "…"} />
                    <InfoRow compact icon={<ClockIcon size={16} color="var(--color-surface-gray-muted)" />} label={t("attempt.section")} value={state.sectionName ?? "—"} />
                    <InfoRow compact icon={<FileText size={16} className="text-[var(--color-surface-gray-muted)]" />} label={t("attempt.totalQuestions")} value={String(questions.length)} />
                    <InfoRow compact icon={<ChartSuccessBarIcon width={16} height={16} />} label={t("attempt.totalMarks")} value={String(questions.length)} />
                    <InfoRow compact icon={<ClockIcon size={16} color="var(--color-surface-gray-muted)" />} label={t("attempt.timeDuration")} value={t("attempt.minutesValue", { count: totalMinutes })} />
                  </div>
                </Card>
              </aside>

              {/* Center column */}
              <div className="flex flex-1 flex-col gap-4">
                <Card bgcolor="white" border="border-none" padding="16px" borderRadius={12} className="max-lg:!rounded-none">
                  <div className="mb-3">
                    <QuestionMetaBar
                      chip={`${history?.exam.short_name ?? t("list.defaultExam")} \u2022 ${t("list.defaultExam")}`}
                      isMarked={isMarked}
                      onToggleMark={handleToggleMarkForReview}
                      markLabel={t("attempt.markForReview")}
                      onReport={handleReportQuestion}
                      reportLabel={t("attempt.reportQuestion")}
                    />
                  </div>

                  <Text as="p" variant="heading-medium" weight="semibold" color="gray-normal" className="mb-2">
                    Question {currentQNo} /{" "}
                    <Text variant="body-medium" color="gray-subtle">
                      {questions.length}
                    </Text>
                  </Text>

                  <QuestionMath content={displayQuestion?.question ?? ""}>
                    <Text as="div" variant="body-large">
                      <TextMarkDown>{displayQuestion?.question ?? ""}</TextMarkDown>
                    </Text>
                  </QuestionMath>
                  {displayQuestion?.question_image && (
                    <div className="mt-3 flex justify-center">
                      <div className="relative h-[160px] w-[160px] overflow-hidden rounded-md">
                        <Image src={displayQuestion.question_image} alt="" fill />
                      </div>
                    </div>
                  )}

                  <OptionsGrid
                    options={(["1", "2", "3", "4"] as const).map((key) => displayQuestion?.options[key])}
                    breakpoint="lg"
                    className="mt-4 gap-3"
                  >
                    {(["1", "2", "3", "4"] as const).map((key) => {
                      const text = displayQuestion?.options[key];
                      if (!text) return null;
                      const optionIndex = Number(key) - 1;
                      const isSelected = draftOption === Number(key);
                      return (
                        <QOption
                          key={key}
                          value={{ text, index: optionIndex }}
                          mainContainer={{
                            borderwidth: 2,
                            bgcolor: isSelected ? "!bg-brand/9" : "",
                            bordercolor: isSelected ? "!border-brand" : "",
                          }}
                          counter={{
                            backgroundColor: isSelected ? "!bg-brand/9" : "",
                            borderColor: isSelected ? "!border-brand" : "",
                          }}
                          onClick={() =>
                            setDraftOption((prev) => (prev === Number(key) ? null : Number(key)))
                          }
                        />
                      );
                    })}
                  </OptionsGrid>

                  {draftOption != null && (
                    <div className="mt-4">
                      <NibNote
                        key={`${currentQuestion.question_id}-${draftOption}-${answers[currentQuestion.question_id] === draftOption}`}
                        title={t(answers[currentQuestion.question_id] === draftOption ? "attempt.nibSavedTitle" : "attempt.nibNotedTitle")}
                        detail={t(answers[currentQuestion.question_id] === draftOption ? "attempt.nibSavedBody" : "attempt.nibNotedBody")}
                      />
                    </div>
                  )}

                  {showSavedBanner && (
                    <div className="mt-4 flex items-center justify-between gap-2 rounded-lg bg-[var(--color-success-bg-soft)] p-3">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 size={16} className="text-[var(--icon-positive-normal)]" />
                        <Text as="p" variant="body-small" weight="semibold" className="text-[var(--icon-positive-normal)]">
                          {t("attempt.answerSaved")}
                        </Text>
                      </div>
                      <button
                        onClick={() =>
                          setDismissedSavedBanners((prev) => new Set(prev).add(currentQuestion.question_id))
                        }
                        aria-label={t("attempt.dismiss")}
                        className="text-surface-gray-muted"
                      >
                        <CrossIcon size={14} />
                      </button>
                    </div>
                  )}

                  <div className="mt-4">
                    <InfoStrip>{t("attempt.selectBest")}</InfoStrip>
                  </div>
                </Card>

                {/* Collapsed questions summary — mobile only, opens the same
                    navigator content in a bottom sheet instead of a sidebar.
                    Placed before the sticky action bar below so it scrolls
                    normally instead of ending up underneath the pinned bar. */}
                <button
                  onClick={() => setNavSheetOpen(true)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 lg:hidden"
                >
                  <div className="flex items-center gap-2">
                    <Bookmark size={16} className="text-brand" />
                    <div className="text-left">
                      <Text as="p" variant="body-medium" weight="semibold" color="gray-normal">
                        {t("attempt.questions")}
                      </Text>
                      <Text as="p" variant="body-small" color="gray-muted">
                        {t("attempt.answeredOf", { answered: answeredCount, total: questions.length })}
                      </Text>
                    </div>
                  </div>
                  <ChevronIcon size={16} variant="up" />
                </button>

              </div>

              {/* Right sidebar — desktop only */}
              <aside className="hidden w-[260px] shrink-0 flex-col gap-4 lg:flex">
                <Card bgcolor="white" border="border-none" padding="16px" borderRadius={12}>
                  <Text as="p" variant="body-medium" weight="semibold" color="gray-normal" className="mb-3">
                    {t("attempt.questions")}
                  </Text>

                  <div className="mb-3 flex flex-col gap-2">
                    <CountRow label={t("attempt.notVisited")} count={counts.notVisited} color="bg-gray-300" textColor="text-surface-gray-muted" />
                    <CountRow label={t("attempt.answered")} count={counts.answered} color="bg-[var(--icon-positive-subtle)]" textColor="text-[var(--icon-positive-normal)]" />
                    <CountRow label={t("attempt.notAnswered")} count={counts.notAnswered} color="bg-[var(--icon-negative-normal)]" textColor="text-[var(--icon-negative-normal)]" />
                    <CountRow label={t("attempt.markedForReview")} count={counts.review} color="bg-[var(--icon-notice-subtle)]" textColor="text-[var(--icon-notice-normal)]" />
                  </div>

                  {questionGrid("sidebar")}

                  <div className="mt-4">
                    <Button
                      variant="soft"
                      color="gray"
                      fullWidth
                      sx={{ borderRadius: "50px" }}
                      disabled={counts.review === 0}
                      onClick={handleReviewLater}
                    >
                      <div className="flex items-center gap-2">
                        <Bookmark size={16} />
                        <span>{t("attempt.reviewLater", { count: counts.review })}</span>
                      </div>
                    </Button>
                  </div>
                </Card>
              </aside>
            </div>
          </div>
        </div>

        {/* Bottom action bar (shared with the full exam page, same
            legacy/compactMobile button styling) — a real flex child AFTER the
            scroll area (see the "Footer" comment below for why), not `sticky`
            inside it. `sticky` was the original approach, but this page's
            scroll container wraps the ENTIRE content column (summary strip +
            both sidebars + question card), unlike the full exam page where
            only the question's own text scrolls inside an otherwise-static
            shell — so a `sticky` element in here only reaches the bottom of
            that (very tall) scrollable box after scrolling nearly all the way
            through it, reading as "the footer scrolls with the page" instead
            of staying pinned. Moving it out of the scroll area entirely (this
            page's shell is `h-dvh overflow-hidden`, same trick already
            used below for the QuestionsDock/"Need help?" bars) pins it
            unconditionally, on both mobile and desktop, with no sticky/fixed
            math needed. The two empty `w-[260px]` columns replicate the
            left/right sidebar gutters so the bar's card still lines up under
            the center question column on desktop, matching how it looked
            when it was still a flex child of that column. */}
        <div className="shrink-0 border-t border-gray-200 bg-white px-3 py-2 shadow-[0_-4px_10px_rgba(0,0,0,0.06)] lg:border-0 lg:bg-transparent lg:px-0 lg:py-0 lg:shadow-none">
          <div className="mx-auto flex max-w-[1280px] flex-col lg:flex-row lg:items-start lg:gap-4 lg:px-4">
            <div className="hidden w-[260px] shrink-0 lg:block" aria-hidden="true" />
            <div className="flex-1 lg:rounded-xl lg:border lg:border-gray-200 lg:bg-white lg:p-3">
              <AttemptActionBar
                legacy
                compactMobile
                onPrevious={() => goToIndex(currentIndex - 1)}
                previousDisabled={currentIndex === 0}
                onPrimary={handleSaveAndNext}
                primaryDisabled={draftOption == null || submitting}
                primaryLabel={currentIndex === questions.length - 1 ? t("attempt.saveAndSubmit") : t("attempt.saveAndNext")}
                onClear={handleClear}
                clearDisabled={draftOption == null}
                previousLabel={t("attempt.previous")}
                clearLabel={t("attempt.clearResponse")}
              />
            </div>
            <div className="hidden w-[260px] shrink-0 lg:block" aria-hidden="true" />
          </div>
        </div>

        {/* Collapsible questions dock — a real flex child (not sticky/inside
            the scroll area), placed between the action bar above and the
            "Need help?" bar below so it stops flush against both with no
            gap, same as before. */}
        <div className="shrink-0 border-t border-gray-200 bg-white lg:hidden">
          <QuestionsDock
            questions={questions.map((q, index) => ({ status: getStatus(q), isActive: index === currentIndex }))}
            onSelect={(index) => goToIndex(index)}
          />
        </div>

        {/* Footer — a normal flex child after the scrollable area (not inside
            it), so it stays pinned to the bottom of the viewport like the
            topbar is pinned to the top, instead of scrolling away with the
            question content. */}
        <div className="shrink-0 border-t border-gray-200 bg-white px-4 py-2">
          <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-2 sm:flex-row">
            <button
              onClick={() => openGlobalModal("helpsport")}
              className="body-small flex items-center gap-1.5 text-surface-gray-muted"
            >
              <WarningCircleIcon variant="help" size={16} />
              <span>
                {t("attempt.needHelp")} <span className="!font-semibold text-brand">{t("attempt.contactSupport")}</span>
              </span>
            </button>
            <div className="hidden items-center gap-1.5 body-small text-surface-gray-muted sm:flex">
              <Maximize size={14} />
              <span>{t("attempt.pressF")}</span>
            </div>
          </div>
        </div>

        {/* Mobile question palette — same BottomSheet used elsewhere
            (see QuestionNavigatorSheet.tsx), not a new modal. */}
        <BottomSheet isOpen={navSheetOpen} onClose={() => setNavSheetOpen(false)} isHeader={false}>
          <ModalHeader title={t("attempt.questions")} onClose={() => setNavSheetOpen(false)} />
          <div className="flex flex-col gap-4 px-4 pb-4">
            <div className="grid grid-cols-2 gap-2">
              <LegendItem label={t("attempt.notVisited")} color="bg-gray-300" />
              <LegendItem label={t("attempt.answered")} color="bg-[var(--icon-positive-subtle)]" />
              <LegendItem label={t("attempt.notAnswered")} color="bg-[var(--icon-negative-normal)]" />
              <LegendItem label={t("attempt.markedForReview")} color="bg-[var(--icon-notice-subtle)]" />
            </div>

            {questionGrid("sheet")}

            <Button
              variant="soft"
              color="gray"
              fullWidth
              sx={{ borderRadius: "50px" }}
              onClick={() => setNavSheetOpen(false)}
            >
              {t("attempt.close")}
            </Button>
          </div>
        </BottomSheet>

        {/* Global "Need help?" modal — already used for payment-failed/profile
            support; renders nothing until openGlobalModal("helpsport") above
            is called. */}
        <ContactUsModal />
      </div>
      {submitOverlay}
    </>
  );
}

// Mirrors the real "attempting" layout's shape (topbar, stats strip, 3-column
// Test Information / question / Questions sidebars, bottom action bar) so the
// page doesn't visibly jump/reflow once real data arrives — a generic 3-box
// skeleton was left over from an earlier, simpler version of this page.
const AttemptPageSkeleton = () => (
  <div className="flex h-dvh flex-col overflow-hidden bg-[var(--background-gray-subtle)]">
    <header className="border-b border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-4 px-6 py-2 lg:px-10">
        <div className="flex items-center gap-4">
          <Skeleton className="hidden h-8 w-[130px] sm:block" />
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-36" />
          </div>
        </div>
        <div className="hidden flex-1 justify-center lg:flex">
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-24 rounded-full" />
          <Skeleton className="hidden h-9 w-9 rounded-md sm:block" />
        </div>
      </div>
    </header>

    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-4 p-4">
        <Card bgcolor="white" border="border-none" padding="16px" borderRadius={12}>
          <div className="flex flex-col items-stretch gap-4 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3">
              <Skeleton className="h-11 w-11 rounded-full" />
              <div className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-7 w-40" />
              </div>
            </div>
            <div className="hidden h-10 w-px bg-gray-200 lg:block" />
            <div className="flex-1">
              <Skeleton className="mb-2 h-4 w-32" />
              <Skeleton className="h-2 w-full rounded-full" />
            </div>
            <div className="hidden h-10 w-px bg-gray-200 lg:block" />
            <Skeleton className="h-14 w-full rounded-lg lg:w-[340px]" />
          </div>
        </Card>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <aside className="hidden w-[260px] shrink-0 flex-col gap-4 lg:flex">
            <Card bgcolor="white" border="border-none" padding="16px" borderRadius={12}>
              <Skeleton className="mb-3 h-4 w-32" />
              <div className="flex flex-col gap-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Skeleton className="h-4 w-4 rounded" />
                    <div className="flex-1">
                      <Skeleton className="mb-1 h-3 w-16" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
            <Card bgcolor="var(--color-primary-soft)" padding="16px" borderRadius={12}>
              <Skeleton className="mb-2 h-4 w-24" />
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="mb-1.5 h-3 w-full" />
              ))}
            </Card>
          </aside>

          <div className="flex flex-1 flex-col gap-4">
            <Card bgcolor="white" border="border-none" padding="16px" borderRadius={12}>
              <div className="mb-4 flex items-center justify-between">
                <Skeleton className="h-6 w-40 rounded-md" />
                <div className="flex gap-4">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </div>
              <Skeleton className="mb-2 h-5 w-24" />
              <Skeleton className="mb-4 h-5 w-full" />
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-lg" />
                ))}
              </div>
            </Card>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3">
              <Skeleton className="h-11 w-28 rounded-full" />
              <Skeleton className="h-11 flex-1 rounded-full lg:max-w-[400px]" />
              <Skeleton className="h-11 w-36 rounded-full" />
            </div>
          </div>

          <aside className="hidden w-[260px] shrink-0 flex-col gap-4 lg:flex">
            <Card bgcolor="white" border="border-none" padding="16px" borderRadius={12}>
              <Skeleton className="mb-3 h-4 w-20" />
              <div className="mb-3 flex flex-col gap-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-3 w-full" />
                ))}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 10 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-9 rounded-md" />
                ))}
              </div>
              <Skeleton className="mt-4 h-9 w-full rounded-full" />
            </Card>
          </aside>
        </div>
      </div>
    </div>
  </div>
);

// Mirrors DailyTestResultView's shape (app bar / band, exam header, result hero,
// upsell or review card) inside the same DashboardShell so nothing pops in after loading.
function ResultPageSkeleton() {
  const t = useTranslations("DailyTests");
  return (
    <DashboardShell>
      <main className="flex-1 overflow-y-auto bg-[var(--background-gray-subtle)]">
        <MobilePageHeader title={t("result.pageTitle")} backLabel={t("result.backToHistory")} />
        <div className="mx-auto flex max-w-[1100px] flex-col gap-3 p-3 md:gap-4 md:p-6">
          <Skeleton className="hidden h-5 w-48 md:block" />
          <Skeleton className="hidden h-[108px] w-full rounded-lg md:block" />
          <Skeleton className="h-[70px] w-full rounded-lg md:h-[106px]" />
          <Skeleton className="h-[180px] w-full rounded-lg md:h-[200px]" />
          <Skeleton className="h-[260px] w-full rounded-lg md:h-[240px]" />
        </div>
      </main>
    </DashboardShell>
  );
}

const CountRow = ({
  label,
  count,
  color,
  textColor,
}: {
  label: string;
  count: number;
  color: string;
  textColor: string;
}) => (
  <div className="flex items-center justify-between gap-2">
    <div className="flex items-center gap-2">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} aria-hidden />
      <Text as="p" variant="body-small" color="gray-muted">
        {label}
      </Text>
    </div>
    <Text as="p" variant="body-small" weight="semibold" className={textColor}>
      {count}
    </Text>
  </div>
);

const LegendItem = ({ label, color }: { label: string; color: string }) => (
  <div className="flex items-center gap-1.5">
    <span className={`h-2.5 w-2.5 rounded-full ${color}`} aria-hidden />
    <Text as="p" variant="body-small" color="gray-muted" className="whitespace-nowrap">
      {label}
    </Text>
  </div>
);

type ReviewFilter = "all" | "correct" | "incorrect" | "skipped";
// Same lazy-loaded interstitial the preparation/test-series shells mount.
const LockedContentModal = dynamic(() => import("@/components/features/PayWalls/LockedContentModal"), { ssr: false });

// "YYYY-MM-DD" in the device's local time (the daily test's own date format).
function localDateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// One of the four result tiles (Correct / Wrong / Skipped / Accuracy): a soft
// tint of `color`, the value big in `valueColor` (default `color`), and a
// coloured dot + label under it. Phone: compact 16px value; from md: 24px.
function ResultStatTile({
  value,
  label,
  color,
  valueColor,
}: {
  value: string;
  label: string;
  color: string;
  valueColor?: string;
}) {
  return (
    <div
      className="flex min-w-0 flex-col items-center justify-center rounded-md px-1 py-1.5 text-center md:rounded-lg md:px-2 md:py-2.5"
      style={{ backgroundColor: `color-mix(in srgb, ${color} 11%, white)` }}
    >
      <span className="heading-small block !font-extrabold leading-tight md:hidden" style={{ color: valueColor ?? color }}>
        {value}
      </span>
      <span className="heading-large hidden !font-extrabold leading-tight md:block" style={{ color: valueColor ?? color }}>
        {value}
      </span>
      <span className="mt-0.5 flex max-w-full items-center gap-1 text-surface-gray-normal md:gap-1.5">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full md:h-2 md:w-2" style={{ backgroundColor: color }} aria-hidden="true" />
        <span className="body-small truncate md:!font-medium">{label}</span>
      </span>
    </div>
  );
}

function DailyTestResultView({
  result,
  courseId,
  testId,
}: {
  result: DailyTestResult;
  courseId: string;
  testId: string;
}) {
  const flow = useDailyTestFlowNavigation();
  const { history } = useDailyTestHistory(courseId);
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const t = useTranslations("DailyTests");
  const locale = useLocale();
  const course = useEnrollmentForCourse(courseId);
  const openPaywall = usePaywallsStore((s) => s.open);
  const openUnlockModal = () => {
    if (!course?.exam) return;
    openPaywall("daily-test-locked-modal", course.exam, "daily_test_result_clicked", course);
  };

  const total = result.total_questions;
  // Phase 103: counts, marks and cutoff from the backend scorer when it sent them.
  const scoring = result.scoring;
  const correct = scoring?.correct ?? result.score;

  const reviewed = useMemo(
    () =>
      (result.questions ?? []).map((q) => ({
        q,
        status: (q.selected_option == null ? "skipped" : q.is_correct ? "correct" : "incorrect") as ReviewStatus,
      })),
    [result.questions],
  );
  // The scorer's totals tell skipped from wrong for free users too (no per-question
  // data needed); an older backend without them keeps the old fallback.
  const skipped = scoring ? scoring.unanswered : reviewed.filter((r) => r.status === "skipped").length;
  const incorrect = scoring ? scoring.wrong : result.is_paid ? total - correct - skipped : total - correct;
  const resultData = scoring
    ? scoringToResultData(scoring)
    : { score: correct, maxScore: Math.max(1, total), cutoff: null, correct, wrong: incorrect, skipped: result.is_paid ? skipped : 0 };

  const testDate = history?.tests.find((t) => String(t.test_id) === String(testId))?.test_date;
  const dateLabel = testDate
    ? new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? "en-GB", { day: "2-digit", month: "long", year: "numeric" }).format(
        new Date(testDate),
      )
    : "";
  const examName = history?.exam.short_name ?? t("list.defaultExam");

  const filters: { key: ReviewFilter; label: string; count: number; icon?: React.ReactNode }[] = [
    { key: "all", label: t("result.all"), count: total },
    {
      key: "correct",
      label: t("result.correct"),
      count: correct,
      icon: <CheckCircle2 size={14} className="text-[var(--icon-positive-normal)]" />,
    },
    {
      key: "incorrect",
      label: t("result.incorrect"),
      count: incorrect,
      icon: <XCircle size={14} className="text-[var(--icon-negative-normal)]" />,
    },
    { key: "skipped", label: t("result.skipped"), count: skipped },
  ];

  // Pass / near / below against the real cutoff when there is one (phase 103). The
  // "Cutoff cleared" chip and the paid banner both read this, so they never disagree.
  const outcome = getOutcome(resultData);
  const bannerTitle =
    outcome === "pass" ? t("result.greatJob") : outcome === "near" ? t("result.goodEffort") : t("result.keepPracticing");
  const cutoff = resultData.cutoff;
  const cutoffCleared = cutoff != null && outcome === "pass";
  const cutoffLabel =
    cutoff != null
      ? t("result.cutoff", { n: new Intl.NumberFormat(DATE_LOCALES[locale] ?? "en-GB", { maximumFractionDigits: 1 }).format(cutoff) })
      : "";

  // Ring, tier tint, message and illustration: correct / total questions, the same
  // rule as Attempt History (ScoreRing derives the identical percent from score/total).
  const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
  const tier = scoreTier(percent);
  const surface = tierSurface(tier.key);

  const pageTitle = t("result.pageTitle");
  const isToday = testDate != null && testDate === localDateKey(new Date());
  const backToHistory = () => flow.goUp(`/daily-tests/${courseId}/${testId}`);

  const metaLine = [dateLabel, result.attempt_number ? t("result.attemptNumber", { number: result.attempt_number }) : ""]
    .filter(Boolean)
    .join(" • ");
  const examLine = `${examName} • ${t("list.defaultExam")}`;

  const statTiles = (
    <>
      <ResultStatTile value={String(correct)} label={t("result.correct")} color="var(--color-success)" />
      <ResultStatTile value={String(incorrect)} label={t("result.wrong")} color="var(--color-danger)" />
      <ResultStatTile
        value={String(skipped)}
        label={t("result.skipped")}
        color="var(--color-surface-gray-muted)"
        valueColor="var(--color-surface-gray-normal)"
      />
      <ResultStatTile value={`${percent}%`} label={t("result.accuracy")} color="var(--color-brand)" />
    </>
  );

  const cutoffChips =
    cutoff != null ? (
      <div className="flex flex-col items-center gap-1">
        <StatusChip label={cutoffLabel} variant="soft" tone="neutral" size="sm" className="!bg-white/80" />
        {cutoffCleared && (
          <StatusChip
            label={t("result.cutoffCleared")}
            variant="soft"
            tone="success"
            size="sm"
            iconLeft={<CheckCircle2 size={12} />}
          />
        )}
      </div>
    ) : null;

  return (
    <DashboardShell>
      <main className="flex-1 overflow-y-auto bg-[var(--background-gray-subtle)]">
        <MobilePageHeader title={pageTitle} onBack={backToHistory} backLabel={t("result.backToHistory")} />
        <div className="mx-auto flex max-w-[1100px] flex-col gap-3 p-3 md:gap-4 md:p-6">
          {/* Desktop: back link above the blue band (phones use the app bar above). */}
          <button
            type="button"
            onClick={backToHistory}
            className="body-medium hidden w-fit cursor-pointer items-center gap-2 !font-semibold text-brand md:flex"
          >
            <ArrowLeft size={16} />
            {t("result.backToHistory")}
          </button>
          <DailyTestBand title={pageTitle} subtitle={isToday ? t("result.bandSubtitle") : t("result.bandSubtitlePast")} />

          {/* Exam header: logo + "{exam} • Daily Test" + "{date} • Attempt N". */}
          <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="12px" borderRadius={8} className="!h-auto md:!p-5">
            <div className="flex items-center gap-3 md:gap-4">
              {history?.exam.logo_url ? (
                <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full md:h-16 md:w-16">
                  <Image src={history.exam.logo_url} alt="" fill className="object-contain" unoptimized />
                </div>
              ) : (
                <div className="h-11 w-11 shrink-0 rounded-full bg-gray-100 md:h-16 md:w-16" />
              )}
              <span className="h-10 w-px shrink-0 bg-surface-gray-muted/20 md:h-12" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="!font-bold leading-tight text-surface-gray-normal">
                  <span className="heading-small block truncate md:hidden">{examLine}</span>
                  <span className="heading-medium hidden truncate md:block">{examLine}</span>
                </h2>
                {metaLine && (
                  <p className="mt-0.5 text-surface-gray-muted">
                    <span className="body-small block truncate md:hidden">{metaLine}</span>
                    <span className="body-medium hidden truncate md:block">{metaLine}</span>
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* RESULT HERO: tier-tinted ring + message + illustration + the four stat tiles. */}
          <Card
            bgcolor="white"
            bordercolor={surface.borderColor}
            padding="12px"
            borderRadius={8}
            className="!h-auto md:!p-5"
            style={{ backgroundImage: surface.backgroundImage }}
          >
            <div className="flex items-center gap-3 md:gap-5">
              <div className="flex shrink-0 flex-col items-center gap-1.5 md:gap-2">
                {/* ~88px ring on phones, ~156px from md (same as Attempt History). */}
                <div className="h-[88px] w-[88px] md:h-[156px] md:w-[156px]">
                  <ScoreRing score={correct} total={total} fill />
                </div>
                {cutoffChips}
              </div>
              <span className="w-px shrink-0 self-stretch bg-surface-gray-muted/20" aria-hidden="true" />

              <div className="min-w-0 flex-1">
                {/* Floated so the message wraps beside it, then uses the full width below it. */}
                <Image
                  src={tier.illustration}
                  alt=""
                  width={140}
                  height={140}
                  aria-hidden="true"
                  priority
                  unoptimized
                  className="pointer-events-none float-right -mr-1 -mt-1 ml-1 h-20 w-20 object-contain md:-mr-2 md:-mt-2 md:ml-3 md:h-[100px] md:w-[100px]"
                />
                <div className="flex items-center gap-1.5">
                  <Target size={16} style={{ color: tier.color }} />
                  <span className="body-small !font-bold uppercase tracking-wider text-surface-gray-muted">{t("history.resultEyebrow")}</span>
                </div>
                <h3 className="mt-1 !font-bold leading-tight text-surface-gray-normal">
                  <span className="body-medium block !font-bold md:hidden">{t(`history.${tier.message}`)}</span>
                  <span className="heading-large hidden md:inline">{t(`history.${tier.message}`)}</span>
                </h3>
                {/* Desktop: the four tiles under the message, beside the ring. */}
                <div className="mt-4 hidden clear-both grid-cols-4 gap-3 md:grid">{statTiles}</div>
              </div>
            </div>
            {/* Phone: the four tiles as one full-width row under ring + message. */}
            <div className="mt-3 grid grid-cols-4 gap-2 md:hidden">{statTiles}</div>

            {/* Free user: compact notice that the detailed analysis is locked. */}
            {!result.is_paid && (
              <button
                type="button"
                onClick={openUnlockModal}
                className="mt-3 flex w-full cursor-pointer items-center gap-2.5 rounded-md bg-[var(--color-primary-bg-soft)] px-3 py-2 text-left md:mt-4 md:gap-3 md:px-4 md:py-2.5"
              >
                <Crown className="h-[18px] w-[18px] shrink-0 text-[var(--color-warning-strong)] md:h-5 md:w-5" />
                <span className="min-w-0 flex-1">
                  <span className="body-medium block !font-bold text-surface-gray-normal">{t("result.lockedTitle")}</span>
                  <span className="body-small block text-surface-gray-muted">{t("result.lockedDesc")}</span>
                </span>
              </button>
            )}
          </Card>

          {/* LOCKED: the gold-cream upsell (same treatment as the Premium banner on the Daily Tests list). */}
          {!result.is_paid && (
            <Card
              bgcolor="white"
              bordercolor="color-mix(in srgb, var(--color-gold) 38%, white)"
              padding="12px"
              borderRadius={8}
              className="!h-auto md:!p-6"
              style={{
                backgroundImage:
                  "linear-gradient(135deg, color-mix(in srgb, var(--color-gold) 10%, white), color-mix(in srgb, var(--color-gold) 16%, white))",
              }}
            >
              <div className="flex items-start gap-3 md:flex-col md:items-center md:gap-2 md:text-center">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md md:h-10 md:w-10"
                  style={{ backgroundColor: "color-mix(in srgb, var(--color-gold) 24%, white)" }}
                >
                  <Crown className="h-5 w-5 text-[var(--color-gold)] md:h-[22px] md:w-[22px]" />
                </span>
                <div className="min-w-0">
                  <p className="!font-bold leading-tight text-[var(--color-highlight-yellow-text)]">
                    <span className="body-large block !font-bold md:hidden">{t("result.wantToSee")}</span>
                    <span className="heading-medium hidden md:block">{t("result.wantToSee")}</span>
                  </p>
                  <p className="mt-1 text-surface-gray-muted">
                    <span className="body-small block md:hidden">{t("result.wantToSeeDesc")}</span>
                    <span className="body-medium hidden md:block">{t("result.wantToSeeDesc")}</span>
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 md:mx-auto md:mt-5 md:max-w-[860px] md:grid-cols-3 md:gap-6">
                {[
                  { icon: <ListChecks className="h-4 w-4 md:h-5 md:w-5" />, title: t("result.feature1Title"), body: t("result.feature1Body") },
                  { icon: <BookOpen className="h-4 w-4 md:h-5 md:w-5" />, title: t("result.feature2Title"), body: t("result.feature2Body") },
                  { icon: <BarChart3 className="h-4 w-4 md:h-5 md:w-5" />, title: t("result.feature3Title"), body: t("result.feature3Body") },
                ].map((f) => (
                  <div key={f.title} className="flex items-start gap-2.5 md:gap-3">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--color-highlight-yellow-text)] md:h-10 md:w-10"
                      style={{ backgroundColor: "color-mix(in srgb, var(--color-gold) 22%, white)" }}
                    >
                      {f.icon}
                    </span>
                    <div className="min-w-0">
                      <p className="body-medium !font-bold leading-tight text-surface-gray-normal">{f.title}</p>
                      <p className="body-small mt-0.5 text-surface-gray-muted">{f.body}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex justify-center md:mt-5">
                <Button
                  size="lg"
                  sx={{ borderRadius: "50px", paddingX: "32px" }}
                  rightIcon={<ChevronIcon size={16} variant="right" color="white" />}
                  disabled={!course?.exam}
                  onClick={openUnlockModal}
                  className="min-h-[40px] w-full text-sm sm:w-auto md:min-h-[44px] md:text-base"
                >
                  {t("result.upgrade")}
                </Button>
              </div>
            </Card>
          )}

          {/* UNLOCKED: soft green "on the right track" banner. */}
          {result.is_paid && (
            <div
              className="flex items-center gap-3 rounded-lg border px-3 py-2.5 md:gap-4 md:px-5 md:py-3"
              style={{
                backgroundImage:
                  "linear-gradient(90deg, color-mix(in srgb, var(--color-success) 6%, white), color-mix(in srgb, var(--color-success) 14%, white))",
                borderColor: "color-mix(in srgb, var(--color-success) 22%, white)",
              }}
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md md:h-11 md:w-11"
                style={{ backgroundColor: "color-mix(in srgb, var(--color-success) 14%, white)" }}
              >
                <Trophy className="h-5 w-5 text-[var(--icon-positive-normal)] md:h-6 md:w-6" />
              </span>
              <span className="h-8 w-px shrink-0 bg-surface-gray-muted/20" aria-hidden="true" />
              <div className="min-w-0">
                <p className="!font-bold leading-tight text-[var(--color-success-strong)]">
                  <span className="body-large block !font-bold md:hidden">{bannerTitle}</span>
                  <span className="heading-medium hidden md:block">{bannerTitle}</span>
                </p>
                <p className="text-[var(--color-success-strong)]">
                  <span className="body-small block md:hidden">{t("result.rightTrack")}</span>
                  <span className="body-medium hidden md:block">{t("result.rightTrack")}</span>
                </p>
              </div>
            </div>
          )}

          {/* Question Review: internals unchanged (heading, filter pills, DailyTestReviewRow list); only the card shell matches the new cards. */}
          {result.is_paid && result.questions && (
            <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="12px" borderRadius={8} className="!h-auto md:!p-5">
              <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="heading-small !font-semibold">{t("result.reviewTitle")}</h2>
                  <p className="body-medium text-surface-gray-muted">{t("result.reviewDesc")}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {filters.map((f) => (
                    <button
                      key={f.key}
                      onClick={() => setFilter(f.key)}
                      disabled={f.count === 0}
                      className={`body-small flex items-center gap-1.5 rounded-full px-4 py-2 !font-medium ${
                        f.count === 0
                          ? "cursor-not-allowed bg-gray-100 text-surface-gray-muted opacity-50"
                          : filter === f.key
                            ? "cursor-pointer bg-brand text-white"
                            : "cursor-pointer bg-gray-100 text-surface-gray-normal"
                      }`}
                    >
                      {filter !== f.key && f.icon}
                      {f.label} ({f.count})
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {reviewed.map(({ q, status }, index) =>
                  filter === "all" || filter === status ? (
                    <DailyTestReviewRow key={q.question_id} index={index} total={total} q={q} status={status} />
                  ) : null,
                )}
              </div>
            </Card>
          )}

          <Button
            size="lg"
            variant={result.is_paid ? undefined : "soft"}
            color={result.is_paid ? undefined : "gray"}
            sx={{ borderRadius: "50px" }}
            fullWidth
            onClick={backToHistory}
            className="min-h-[40px] text-sm md:min-h-[44px] md:text-base"
          >
            <div className="flex items-center gap-2">
              <ArrowLeft size={16} />
              <span>{t("result.backToHistory")}</span>
            </div>
          </Button>
        </div>
      </main>
      <LockedContentModal />
    </DashboardShell>
  );
}
