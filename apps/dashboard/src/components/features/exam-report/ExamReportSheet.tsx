import { OptionsGrid } from "@clearcut/ui/options-grid";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useExamModalStore } from "../exam/store/useExamModalStore";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Modal } from "@/components/features/Sheets/Modal";
import { AnimatePresence } from "framer-motion";
import { Button } from "@clearcut/ui/button";
import {
  ArrowIcon,
  ChevronIcon,
  CrossIcon,
  FireIcon,
  LanguageIcon,
  StarBadge,
} from "@/components/ui/icons";
import QuestionExplanation from "./QuestionExplanation";
import WarningCirleIcon from "@/components/ui/icons/warning-circle-icon";

import { motion } from "framer-motion";
import Text from "@clearcut/ui/text";
import { trackReportOpened } from "@/lib/analytics/testFunnel";
import SectionSwitchInExamReport from "./SectionSwitchInExamReport";
import Image from "next/image";
import clsx from "clsx";
import { useGetExamReport } from "./hook/useGetExamReport";
import { useScrollHideBars } from "./hook/useScrollHideBars";
import { useExamReportStore } from "./store/useExamReportStore";
import { AttemptQuestion } from "../exam/types/exam";
import QuestionText from "@/components/ui/cards/QuestionMaterial/Question/QuestionText";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import { DrawerSheet } from "../Sheets/DrawerSheet";
import { useBackHandler } from "@/hooks/Global/useBackHandler";
import ReportSummary from "./ReportSummary";
import { isNotAttemptedServer, NOT_ATTEMPTED_LOCAL_INDEX, toNotAttemptedLang, withNotAttemptedOption } from "../exam/notAttempted";
import { useTranslations } from "next-intl";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";
import OptionCard from "./OptionCard";
import type { ResultData } from "@clearcut/motion/test/flow";

type QuestionFilter = "all" | "correct" | "incorrect" | "skipped" | "notAttempted";

// One bucket per question. Option 5 ("Not attempted", CC-210) has is_correct null, so it never counts as incorrect.
function questionKind(q: any): Exclude<QuestionFilter, "all"> {
  if (Number(q?.is_correct) === 1 && q?.is_correct !== null) return "correct";
  if (isNotAttemptedServer(q?.user_option)) return "notAttempted";
  if (q?.user_option !== null && q?.user_option !== undefined && q?.is_correct !== null && q?.is_correct !== undefined) return "incorrect";
  return "skipped";
}

export default function ExamReportSheet() {
  const { isOpen, examId, closeModal, stack } = useExamModalStore();
  const [language, setLanguage] = useState("hi");
  const [questionFilter, setQuestionFilter] = useState<QuestionFilter>("all");
  // Set when a filter with zero questions is tapped; clears itself after a moment.
  const [emptyFilterNotice, setEmptyFilterNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!emptyFilterNotice) return;
    const timer = setTimeout(() => setEmptyFilterNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [emptyFilterNotice]);
  // Header title: "Performance Report" until the Analysis part reaches the header, then "Analysis".
  const [atAnalysis, setAtAnalysis] = useState(false);
  const analysisRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const t = useTranslations("modals.performanceReport");
  const tMotion = useTranslations("modals.examMotion");

  const { isLoading, isError } = useGetExamReport({
    examId: examId!,
  });

  const { exam, getExamContext, currentSection: sectionIndex } = useExamReportStore();

  // CC-103: the existing report events — Performance Report Viewed when the
  // report opens (once its data is in), Tab Viewed on every tab change.
  const reportOpen = isOpen && stack[stack.length - 1] === "exam-report";
  const reportExamLoaded = Boolean(exam);
  useEffect(() => {
    if (reportOpen && examId != null && reportExamLoaded) trackReportOpened(String(examId), exam);
    // once per opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reportOpen, examId, reportExamLoaded]);

  const result = useMemo(() => exam?.result || {}, [exam]);

  const { currentSection, sections } = getExamContext();

  const questions = useMemo(
    () => currentSection?.questions ?? [],
    [currentSection],
  );


  // Filter chips (restored 2026-12-30): All / Correct / Incorrect / Skipped, plus "Not attempted" on exams with the 5th option.
  const notAttemptedOn = !!exam?.settings?.not_attempted_option;
  const filterKeys = useMemo<QuestionFilter[]>(
    () => (notAttemptedOn ? ["all", "correct", "incorrect", "skipped", "notAttempted"] : ["all", "correct", "incorrect", "skipped"]),
    [notAttemptedOn],
  );
  const filterCounts = useMemo(() => {
    const counts: Record<QuestionFilter, number> = { all: questions.length, correct: 0, incorrect: 0, skipped: 0, notAttempted: 0 };
    questions.forEach((q: any) => {
      const kind = questionKind(q);
      if (kind) counts[kind] += 1;
    });
    return counts;
  }, [questions]);
  const filteredQuestions = useMemo(
    () => (questionFilter === "all" ? questions : questions.filter((q: any) => questionKind(q) === questionFilter)),
    [questions, questionFilter],
  );
  const emptyMessages: Record<QuestionFilter, string> = {
    all: t("filters.emptyAll"),
    correct: t("filters.emptyCorrect"),
    incorrect: t("filters.emptyIncorrect"),
    skipped: t("filters.emptySkipped"),
    notAttempted: t("filters.emptyNotAttempted"),
  };

  const hasMultipleTranslations = useMemo(
    () => questions.some((q: any) => (q?.question?.translations?.length ?? 0) > 1),
    [questions],
  );

  const active = stack[stack.length - 1];

  const Container = useMemo(() => (isMobile ? DrawerSheet : Modal), [isMobile]);

  const handleClose = useCallback(() => {
    closeModal("exam-report");
  }, [closeModal]);

  useBackHandler({
    isOpen: isOpen && active === "exam-report",
    onClose: () => closeModal("exam-report"),
  });

  // The footer slides away with the scroll and comes back by the same amount; the header stays and the tabs are sticky
  // under it (user request 2026-12-12).
  const bars = useScrollHideBars(isOpen && active === "exam-report" && !isLoading, `${sectionIndex}`);
  const { onScroll: barsOnScroll, headerRef: barsHeaderRef } = bars;
  const handleBodyScroll = useCallback(() => {
    barsOnScroll();
    const el = analysisRef.current;
    const header = barsHeaderRef.current;
    if (!el || !header) return;
    setAtAnalysis(el.getBoundingClientRect().top <= header.getBoundingClientRect().bottom + 1);
  }, [barsOnScroll, barsHeaderRef]);

  // Data for the Summary tab (ReportSummary, redesign 2026-12-11). Chapter test = the "topic"
  // result, sectional + full = the "full" result (per-section marks). Marks, max marks, cutoff and section marks come
  // from the backend scorer (phase 103, `result.marks`/`max_marks`/`cutoff`/`sections`); attempts submitted before it
  // have none of these, so they keep the old count view without a cutoff.
  const resultKind = exam?.type === "chapter" ? "chapter" : exam?.type === "sectional" ? "sectional" : "full";
  const scored = result?.max_marks != null;
  const resultData = useMemo<(ResultData & { notAttempted?: number }) | null>(() => {
    const total = Number(result?.total_questions ?? 0);
    if (!exam || !total) return null;
    const used = Number(exam.time_used_seconds);
    const minutes = Number(result?.time);
    const timeTakenSec = used > 0 ? used : minutes > 0 ? Math.round(minutes * 60) : undefined;
    return {
      score: scored ? Number(result.marks) : Number(result?.correct ?? 0),
      maxScore: scored ? Number(result.max_marks) : total,
      cutoff: scored && result.cutoff != null ? Number(result.cutoff) : null,
      correct: Number(result?.correct ?? 0),
      wrong: Number(result?.wrong ?? 0),
      // `unanswered` is Blank (nothing marked). Exams with the 5th option also report `not_attempted` (CC-210); for
      // every other exam it stays undefined so the screen looks exactly as before.
      skipped: Number(result?.unanswered ?? 0),
      notAttempted: exam?.settings?.not_attempted_option || Number(result?.not_attempted ?? 0) > 0 ? Number(result?.not_attempted ?? 0) : undefined,
      timeTakenSec,
    };
  }, [exam, result, resultKind, scored]);

  // Moved below every hook in this component (see git history/blame if this
  // looks odd) — an early return here BEFORE the hooks that used to follow
  // it violated the Rules of Hooks: if `isError` was ever true on one
  // render and false on the next (e.g. a query retry that succeeds), this
  // component called fewer hooks on the first render than the second,
  // which React reports as "Rendered more hooks than during the previous
  // render." All hooks must run unconditionally on every render; only the
  // returned JSX may vary.
  if (isError) {
    return <div>Something went wrong</div>;
  }

  return (
    <AnimatePresence>
      {isOpen && active === "exam-report" && (
        <Container
          isHeader={false}
          isOpen={isOpen}
          maxWidth="md:max-w-[720px]"
          maxHeight="md:max-h-[97dvh]"
          onClose={() => handleClose()}
        >

          {isLoading ? (
            <div className="flex justify-center items-center">
              <DotLottieReact
                style={{
                  width: 300,
                  height: 300,
                }}
                src="/lotifiles/search-processing.lottie"
                loop
                autoplay
              />
            </div>
          ) : (
            <div ref={bars.rootRef} className="relative bg-white h-full md:h-auto">
              {/* Header: a fixed overlay (it does not hide); the body below reserves its height (useScrollHideBars) */}
              <div ref={bars.headerRef} className="absolute inset-x-0 top-0 z-10 flex px-3 py-4 bg-white justify-between">
                <div className="w-full">
                  <div className="w-full flex items-center justify-between">
                    <div className="flex gap-5" >
                      <Text variant="heading-medium" weight="semibold">
                        {atAnalysis ? t("analysisTitle") : t("title")}
                      </Text>
                      {hasMultipleTranslations && (
                        <button
                          onClick={() => setLanguage((prev) => (prev === "en" ? "hi" : "en"))}
                          className="flex items-center gap-1 px-2 py-1 rounded-full border border-[var(--color-brand-dark)] text-[var(--color-brand-dark)] hover:bg-[var(--color-brand-dark)]/10 transition-colors cursor-pointer"
                        >
                          <LanguageIcon size={20} />
                          <span className="body-small font-semibold uppercase">{language}</span>
                        </button>
                      )}
                    </div>

                    <button className="cursor-pointer" onClick={handleClose}>
                      <CrossIcon />
                    </button>
                  </div>

                </div>
              </div>

              {/* main content: scrolls under the header / footer overlays (padding = their measured height) */}
              <div
                ref={bars.bodyRef}
                onScroll={handleBodyScroll}
                className="h-full overflow-y-auto md:h-auto md:min-h-[20dvh] md:max-h-[calc(73dvh+var(--hdr-h,0px)+var(--ftr-h,0px))] flex flex-col gap-2"
                style={{
                  // The header height is reserved by the spacer below (not by padding: a sticky child's `top` is then
                  // exactly the header height, so the tabs sit right under the header with no gap, scrolled or not).
                  paddingBottom: "calc(var(--ftr-h, 0px) + 12px)",
                }}
              >
                <div aria-hidden="true" className="shrink-0" style={{ height: "var(--hdr-h, 0px)", marginBottom: "-0.5rem" }} />
                {/* One scroll: the summary first, the question-by-question analysis right below it (no tabs). */}
                {resultData && (
                  <>
                    <ReportSummary
                      data={resultData}
                      label={tMotion(resultKind)}
                      totalMinutes={Number(exam?.total_duration_seconds) > 0 ? Number(exam?.total_duration_seconds) / 60 : null}
                    />
                  </>
                )}

                <div ref={analysisRef} className="w-full flex flex-col bg-white">
                  <div className="px-4 pt-1 pb-2 md:px-6">
                    <span className="heading-small !font-bold">{t("tabs.analysis")}</span>
                  </div>
                  {/* Filter chips + section switch stick under the header while the analysis is on screen. */}
                  <div className="sticky z-[5] flex flex-col bg-white" style={{ top: "var(--hdr-h, 0px)" }}>
                  <div className="px-3 pb-2 flex flex-col gap-2">
                    <div className="flex flex-wrap gap-2">
                      {filterKeys.map((f) => {
                        const count = filterCounts[f];
                        const isEmpty = count === 0;
                        const isActive = questionFilter === f;
                        return (
                          <button
                            key={f}
                            type="button"
                            aria-disabled={isEmpty}
                            aria-pressed={isActive}
                            title={isEmpty ? emptyMessages[f] : undefined}
                            onClick={() => {
                              if (isEmpty) {
                                setEmptyFilterNotice(emptyMessages[f]);
                                return;
                              }
                              setEmptyFilterNotice(null);
                              setQuestionFilter(f);
                            }}
                            className={clsx(
                              "px-3 py-1 cursor-pointer rounded-full body-small !font-bold transition-colors",
                              isEmpty
                                ? "text-gray-400 border-2 border-gray-200 bg-gray-50"
                                : isActive
                                  ? "border-2 border-blue-400 text-[var(--color-brand-dark)] bg-blue-100"
                                  : "text-gray-500 border-2 border-gray-300",
                            )}
                          >
                            {f === "all" ? t("filters.all") : t(`legend.${f}`)} ({count})
                          </button>
                        );
                      })}
                    </div>
                    <AnimatePresence>
                      {emptyFilterNotice && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.2 }}
                          className="flex items-center gap-1.5 rounded-md bg-[#006bd1]/8 px-2.5 py-1.5"
                        >
                          <WarningCirleIcon size={16} />
                          <Text as="p" variant="body-small" weight="normal" color="gray-muted">
                            {emptyFilterNotice}
                          </Text>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                    {sections.length > 1 ? <SectionSwitchInExamReport /> : <div className="w-full h-1 bg-[var(--color-brand-dark)]" />}
                  </div>
                  <div className="flex flex-col gap-2 pt-2">
                    {filteredQuestions.map((q: any, index: number) => (
                      <QuestionItem
                        key={q.id}
                        language={language}
                        index={index}
                        total={filteredQuestions.length || 0}
                        data={q}
                        notAttemptedOption={!!exam?.settings?.not_attempted_option}
                        onStartLearning={() => { }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer: an overlay that slides down with the scroll */}
              <div ref={bars.footerRef} className="absolute inset-x-0 bottom-0 z-10 will-change-transform">
                <Footer
                  retakeTest={() => {
                    closeModal("end-exam");
                  }}
                  close={() => handleClose()}
                />
              </div>
            </div>
          )}
        </Container>
      )
      }
    </AnimatePresence >
  );
}

const Footer = ({
  retakeTest,
  close,
}: {
  retakeTest: () => void;
  close: () => void;
}) => {
  const t = useTranslations("modals.performanceReport");
  const { exam } = useGetCurrentCourseStore();

  return (
    <div className="sticky bottom-0 shrink-0 bg-white px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="flex flex-col gap-2 max-w-[336px] mx-auto">
        <div className="flex flex-col gap-1 items-center">
          <div className="max-w-[336px] w-full">
            <Button
              onClick={() => close()}
              fullWidth
              size="lg"
              sx={{ borderRadius: "50px" }}
            >
              <div className="flex items-center gap-2">
                <span className="">{t("buttons.continueSeries")}</span>
                <ChevronIcon size={20} type="double" variant="right" />{" "}
              </div>
            </Button>
          </div>

          <div className="flex items-center gap-1">
            <FireIcon
              color="var(--icon-gray-muted)"
              variant="outline"
              size={20}
            />

            <Text
              as="p"
              variant="body-small"
              weight="normal"
              color="gray-muted"
            >
              {t("info.coverage", { exam: exam?.short_name ?? exam?.name ?? "" })}
            </Text>
          </div>
        </div>

        {/* "Go back" — temporarily hidden. It did the same thing as
            "Continue Test Series" above. Uncomment to restore.

        <div>
          <Button
            variant="soft"
            color="gray"
            fullWidth
            onClick={() => close()}
            sx={{ borderRadius: "50px" }}
          >
            <div className="flex items-center gap-1">
              <ArrowIcon size={20} variant="left" />{" "}
              <span className="">{t("buttons.goBack")}</span>
            </div>
          </Button>
        </div>
        */}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                               QUESTION ITEM                                */
/* -------------------------------------------------------------------------- */

const QuestionItem = React.memo(function QuestionItem({
  index,
  total,
  data,
  onStartLearning,
  language,
  notAttemptedOption,
}: {
  index: number;
  total: number;
  data: AttemptQuestion;
  onStartLearning: () => void;
  language: string;
  /** Exam-level switch (CC-210): add the fixed 5th "Not attempted" row under the options. */
  notAttemptedOption: boolean;
}) {
  const t2 = useTranslations("");
  const t = useTranslations("modals.performanceReport");
  const tNotAttempted = useTranslations("modals.examNotAttempted");

  const [isOpen, setIsOpen] = useState(() => index === 0);
  const [isExplanation, setIsExplanation] = useState(false);

  const toggle = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const toggleExplanation = useCallback(() => {
    setIsExplanation((prev) => !prev);
  }, []);
  const { getExamContext } = useExamReportStore();

  const { course } = useGetCurrentCourseStore();

  // const language = course?.language === "english" ? "en" : "hi";
  const lang = language ?? "en";

  const { currentSection } = getExamContext();


  const question = useMemo(() => data?.question, [data]);

  const translation = useMemo(
    () =>
      currentSection?.section?.type === "subject"
        ? question?.translations.find((t: any) => t.locale === lang)
        : question?.translations[0],
    [data, lang, currentSection],
  );

  // The 5th row reads in the language of the question text being shown (same rule as the attempt screen).
  const notAttemptedLang = toNotAttemptedLang(translation?.locale ?? lang);
  const shownOptions = withNotAttemptedOption(
    translation?.options ?? [],
    notAttemptedOption,
    notAttemptedLang === "hi" ? tNotAttempted("optionHi") : notAttemptedLang === "mr" ? tNotAttempted("optionMr") : tNotAttempted("optionEn"),
  );
  return (
    <div className={clsx("flex flex-col  w-full justify-between gap-2")}>
      {/* Question Header */}
      <div
        onClick={toggle}
        className={clsx(
          "flex justify-between items-center gap-2 px-3 py-2 bg-[#006bd1]/9 cursor-pointer",
          isOpen && "border-l-4 border-brand",
        )}
      >
        <div className="flex flex-col gap-0.5">
          <Text
            as="p"
            variant="heading-medium"
            weight="semibold"
            color="gray-normal"
          >
            {t2("common.questions")} {index + 1}/{total}
          </Text>

          <div className="flex gap-3 items-center">
            <div className="flex gap-1 items-center">
              <StarBadge size={20} />
              <Text
                as="p"
                variant="body-small"
                weight="semibold"
                color="gray-muted"
                className="!text-[#00A251]"
              >
                Easy
              </Text>
            </div>
            {data?.time_spent != null && data.time_spent > 0 && (
              <div className="flex gap-1 items-center">
                <Image src="/images/timer-clock.png" alt="time spent" width={16} height={16} />
                <Text as="p" variant="body-small" color="gray-muted">
                  {(() => {
                    const m = Math.floor(data.time_spent / 60);
                    const s = data.time_spent % 60;
                    if (m === 0) return t("time.seconds", { count: s });
                    if (s === 0) return t("time.minutes", { count: m });
                    return t("time.minutesSeconds", { minutes: m, seconds: s });
                  })()}
                </Text>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex gap-2 items-center flex-wrap justify-end">
            {data?.marked_for_review && (
              <StatusChip
                variant="outline"
                tone="success"
                className="!text-white !bg-orange-400 !border-orange-400 body-small !font-semibold"
                label={t("badges.reviewed")}
              />
            )}
            {Number(data?.is_correct) === 1 ? (
              <StatusChip
                variant="outline"
                tone="success"
                className="!text-white !bg-[var(--icon-positive-subtle)] !border-[var(--icon-positive-subtle)] body-small !font-semibold"
                label={t("legend.correct")}
              />
            ) : data?.user_option !== null && data?.user_option !== undefined && data?.is_correct !== null && data?.is_correct !== undefined && Number(data?.is_correct) === 0 ? (
              <StatusChip
                variant="outline"
                tone="success"
                className="!text-white !bg-[var(--icon-negative-normal)] !border-[var(--icon-negative-normal)] body-small !font-semibold"
                label={t("legend.incorrect")}
              />
            ) : isNotAttemptedServer(data?.user_option) ? (
              <StatusChip
                variant="outline"
                tone="success"
                className="!text-white !bg-[var(--icon-notice-normal)] !border-[var(--icon-notice-normal)] body-small !font-semibold"
                label={t("legend.notAttempted")}
              />
            ) : (
              <StatusChip
                variant="outline"
                tone="success"
                className="!text-white !bg-[var(--icon-gray-muted)] !border-[var(--icon-gray-muted)] body-small !font-semibold"
                label={t("legend.skipped")}
              />
            )}
          </div>

          <div className="bg-[#6c849d]/12 w-9 h-9 flex items-center justify-center rounded-full">
            <motion.div
              animate={{ rotate: isOpen ? 180 : 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
            >
              <ChevronIcon size={16} variant="down" color="#192839" />
            </motion.div>
          </div>
        </div>
      </div>

      {/* Toggle Content */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-3 flex flex-col gap-3">
              {/* Question */}
              <div className="px-3">
                <QuestionText
                  question={translation?.text!}
                  image={translation?.image!}
                />
              </div>

              {/* Options — tapping one opens the answer + explanation, the
                  same panel as the button below (CC-102 dead taps; same
                  rule as CC-105's PreviousModal/ExamInstanceModal). */}
              <OptionsGrid options={shownOptions} breakpoint="md" className="gap-3" onClick={() => setIsExplanation(true)}>
                {shownOptions.map((opt: any, i: number) => (
                  <OptionCard
                    key={i}
                    index={i}
                    value={opt}
                    correctOption={translation?.correct_option != null ? Number(translation.correct_option) - 1 : -1}
                    userOption={data?.user_option !== null && data?.user_option !== undefined && !isNotAttemptedServer(data.user_option) ? Number(data.user_option) - 1 : null}
                    isQuestionAnswered={data?.is_correct !== null && data?.is_correct !== undefined}
                    selected={i === NOT_ATTEMPTED_LOCAL_INDEX && isNotAttemptedServer(data?.user_option)}
                  />
                ))}
              </OptionsGrid>

              {/* Explanation */}
              <AnimatePresence mode="wait" initial={false}>
                {isExplanation && (
                  <QuestionExplanation
                    correctOption={translation?.correct_option != null ? Number(translation.correct_option) : null}
                    explanation={translation?.explanation}
                    incorrectExplanation={translation?.incorrect_explanation}
                  />
                )}
              </AnimatePresence>

              {/* Button */}
              <div className="pb-2">
                <Button
                  onClick={toggleExplanation}
                  sx={{ borderRadius: "50px" }}
                  fullWidth
                  variant="outlined"
                  size="md"
                >
                  <div className="flex gap-2 items-center">
                    <p>
                      {" "}
                      {isExplanation ? t("explanation.hide") : t("explanation.show")}
                    </p>
                    <motion.div
                      animate={{ rotate: isExplanation ? 180 : 0 }}
                      transition={{ duration: 0.25, ease: "easeInOut" }}
                    >
                      <ChevronIcon size={16} variant="down" color="#0083ff" />
                    </motion.div>
                  </div>
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
