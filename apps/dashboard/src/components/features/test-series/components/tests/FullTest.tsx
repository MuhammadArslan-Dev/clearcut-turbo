"use client";

import TopicComingSoon from "@/components/features/preparation/components/TopicComingSoon";
import SectionHeaderCard from "@/components/ui/cards/preparation/chapter-list/SectionHeaderCard";
import Text from "@clearcut/ui/text";
import {
  FullLengthTestListData,
  getFullLengthTestList,
} from "@/lib/tests/getExam";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useFlowNavigation } from "@/hooks/navigation/useFlowNavigation";
import React, { useEffect, useMemo, useCallback, useRef } from "react";
import TestCard from "../cards/TestCard";
import { Button } from "@clearcut/ui/button";
import { useTestSeriesModalStore } from "../../store/useTestSeriesModalStore";
import { useTestListDataStore } from "../../store/useTestListDataStore";
import { useQueryParams } from "@/hooks/useQueryParams/useQueryParam";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import { CircleIcon } from "@/components/ui/icons";
import { highlightTextUtil } from "@/utils/text/highlightTextUtil";
import { ParsedPaperName } from "@/components/layout/preparation/BottomBar";
import useLanguageSwitch from "@/hooks/useLanguageSwitch";
import CounterCard from "@/components/ui/cards/CounterCard";
import { LockIcon } from "lucide-react";
import { getPriceForVariant } from "@/lib/payment/examPriceOverrides";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";
import {
  PaywallSource,
  usePaywallsStore,
  type PaywallMeta,
} from "@/components/features/PayWalls/usePaywallsStore";
import FreeCreditChip from "@/components/features/free-credits/FreeCreditChip";
import { useFreeCredits } from "@/components/features/free-credits/useFreeCredits";
import { trackEvent } from "@/lib/analytics/browser";
import { toContentLocale } from "@/utils/text/contentLocale";
import { useIsMobile } from "@/hooks/useIsMobile";
import ChapterTestDesktop, { ChapterUpNextCard, TestListSkeleton, type UpNextView } from "./ChapterTestDesktop";

interface FullTestProps {
  courseId?: string | number;
}

// CC-196: what the free-credits lock screen needs to know about a locked card tap.
const LOCK_META: PaywallMeta = { testType: "full-length", surface: "test_card" };

export default function FullTest({ courseId }: FullTestProps) {
  const t = useTranslations();
  const cardT = useTranslations("testListContent");
  const flow = useFlowNavigation();
  const isMobile = useIsMobile();

  const { get, set } = useQueryParams();
  const testType = get("testType");
  // Deep link from the Target tab's Today's goals (phase 111): ?paper=&startTest=<test id>.
  const urlPaper = Number(get("paper")) || undefined;
  const startTestParam = get("startTest");

  const open = useTestSeriesModalStore((s) => s.open);
  const { paper, setData, setPaper, setPapers } = useTestListDataStore();

  const { course: courseData } = useGetCurrentCourseStore();
  // Reward animation nudges free/trial users on tests they can already
  // attempt — once the course is purchased ("active"), it stays hidden.
  const isFreeUser = courseData?.status !== "active";
  const openPaywall = usePaywallsStore((s) => s.open);
  // CC-196: free-credits status (also keeps the cache warm for the lock screen). Inactive = no chip.
  const { credits: freeCredits } = useFreeCredits(courseData?.exam?.short_name, { skip: courseData?.status === "active" });
  const showCreditChip = freeCredits.active && freeCredits.limit > 0;

  /* ======================= QUERY ======================= */

  const { data, isLoading, error } = useQuery<FullLengthTestListData>({
    queryKey: ["full-test", courseId],
    enabled: !!courseId,
    queryFn: async () => (await getFullLengthTestList(courseId)).data,
    // Without this, staleTime defaults to 0 — every tab switch back to
    // Full-length Papers re-fetches in the background (invisible here since
    // cached data still renders first, but still a wasted request each time).
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  /* ======================= INIT PAPERS ======================= */

  // Only seed `paper` the FIRST time (when nothing is selected yet) — `paper`
  // is one shared, cross-tab selection (PaperSwitch/ChangePaperModal already
  // treat it that way), so it shouldn't get reset to this tab's own default
  // just because the user switched to it after picking a paper elsewhere.
  useEffect(() => {
    if (!data?.paper?.length) return;

    setPapers(data.paper);
    // A deep link names its paper: that selection wins over the one left in the shared store.
    const named = urlPaper ? data.paper.find((p: any) => p.id === urlPaper) : undefined;
    if (named && paper?.id !== named.id) setPaper(named);
    else if (!paper) setPaper(data.activePaper);
  }, [data, paper, setPapers, setPaper, urlPaper]);

  /* ======================= DERIVED DATA ======================= */

  const tests = useMemo(
    () => (paper?.id ? (data?.tests?.[paper.id] ?? []) : []),
    [data, paper?.id],
  );

  const attempts = useMemo(() => data?.attempts ?? [], [data]);

  // Unfinished attempts that still have time left (phase 171): the card offers Resume on them.
  const resumeAttempts = useMemo(() => (data as any)?.resume_attempts ?? [], [data]);

  const mandatoryTests = useMemo(
    () => tests.filter((t) => t.st_status === "mandatory"),
    [tests],
  );

  const optionalTests = useMemo(
    () => tests.filter((t) => t.st_status === "optional"),
    [tests],
  );

  /* ======================= HELPERS ======================= */

  const isTestAttempted = useCallback(
    (testId: number, paperId?: number) =>
      attempts.some((a: any) => a.test_id === testId && a.paper_id === paperId),
    [attempts],
  );

  const getTestAttemptScore = useCallback(
    (testId: number) => {
      if (!Array.isArray(attempts)) return null;
      const attempt = attempts.find(
        (a: any) => a.test_id === testId && a.paper_id === paper?.id,
      );
      if (!attempt) return null;
      return {
        score: attempt.correct_answers ?? attempt.result?.correct ?? 0,
        total: attempt.total_questions ?? 150,
      };
    },
    [attempts, paper?.id],
  );

  /* ======================= RECOMMENDED TEST ======================= */

  const recommendedTest = useMemo(() => {
    if (!mandatoryTests.length || !paper?.id) return null;

    const index = mandatoryTests.findIndex(
      (t) => !isTestAttempted(t.id, paper.id),
    );

    return {
      index: index !== -1 ? index : 0,
      test: mandatoryTests[index !== -1 ? index : 0],
    };
  }, [mandatoryTests, paper?.id, isTestAttempted]);

  /* ======================= DEEP LINK: START THE NAMED TEST ======================= */

  // Today's goals → "Full-length test": open exactly that test (the sheet a card tap opens), or the paywall when
  // the plan does not include it. Runs once; the params are removed so a refresh does not reopen it.
  const deepLinkDone = useRef(false);
  useEffect(() => {
    if (!startTestParam || deepLinkDone.current || !data?.tests) return;
    if (urlPaper && paper?.id !== urlPaper) return; // wait for the named paper to be selected
    deepLinkDone.current = true;
    const test = (data.tests[paper?.id ?? 0] ?? []).find((tt: any) => String(tt.id) === startTestParam);
    set({ startTest: null, paper: null });
    if (!test) return;
    if ((test as any).locked) {
      openPaywall("test-locked-modal", courseData?.exam!, "full_test_card_clicked", courseData, LOCK_META);
    } else {
      open("pre-test-confirmation", { test });
    }
  }, [startTestParam, data, paper?.id, urlPaper, set, open, openPaywall, courseData]);

  /* ======================= PROGRESS ======================= */

  const completedMandatoryCount = useMemo(
    () => mandatoryTests.filter((t) => isTestAttempted(t.id, paper?.id)).length,
    [mandatoryTests, paper?.id, isTestAttempted],
  );

  /* ======================= UP NEXT (phase 194) ======================= */

  const recommendedResumeUuid: string | null =
    recommendedTest?.test && !(recommendedTest.test as any).locked
      ? (resumeAttempts.find((a: any) => a.test_id === recommendedTest.test.id && a.paper_id === paper?.id)?.uuid ??
        null)
      : null;
  // Only while there is something left to do (or an attempt to resume).
  const upNextPending =
    recommendedTest?.test &&
    (!isTestAttempted(recommendedTest.test.id, paper?.id) || !!recommendedResumeUuid)
      ? recommendedTest.test
      : null;
  const upNextView: UpNextView | null = upNextPending
    ? {
        groupId: null,
        title: cardT("testCard.fullLengthTitle", { number: (upNextPending as any).order }),
        questions: 150,
        minutes: 150,
        resume: !!recommendedResumeUuid,
      }
    : null;
  const startUpNext = () => {
    if (!upNextPending) return;
    if ((upNextPending as any).locked) {
      openPaywall("test-locked-modal", courseData?.exam!, "full_test_card_clicked", courseData, LOCK_META);
    } else if (recommendedResumeUuid) {
      flow.push(`/exam/${recommendedResumeUuid}`);
    } else {
      open("pre-test-confirmation", { test: upNextPending });
    }
  };
  const doneTests = useMemo(
    () => tests.filter((t) => isTestAttempted(t.id, paper?.id)).length,
    [tests, paper?.id, isTestAttempted],
  );

  /* ======================= STORE DATA ======================= */

  useEffect(() => {
    if (!tests.length) return;

    setData(
      {
        id: recommendedTest?.test?.id ?? 0,
        title: cardT("testCard.fullLengthTitle", { number: recommendedTest?.index! + 1 }),
        paperId: paper?.id ?? 0,
        courseId: courseId ?? 0,
        test: recommendedTest?.test
          ? ({
              ...recommendedTest.test,
              resume_attempt_uuid:
                resumeAttempts.find((a: any) => a.test_id === recommendedTest.test.id && a.paper_id === paper?.id)?.uuid ?? null,
            } as any)
          : null,
        totalQuestions: 150,
      },
      {
        title: cardT("progress.fullLengthTestCount", {
          completed: completedMandatoryCount,
          total: mandatoryTests.length,
        }),
        subtitle: "Weekly",
        total: mandatoryTests.length,
        completed: completedMandatoryCount,
        testType: "mock",
      },
    );
  }, [
    tests,
    recommendedTest,
    mandatoryTests.length,
    completedMandatoryCount,
    paper?.id,
    courseId,
    setData,
    testType,
    cardT,
    resumeAttempts,
  ]);

  /* ======================= PAYWALL ======================= */

  // const handleOpenPaywall = useCallback(
  //   (source: PaywallSource) => {
  //     openPaywall("preparation-paywall", courseData?.exam!, source);

  //     trackEvent("Purchase Intent Initiated", {
  //       entry_point: source,
  //       product_id: courseData?.exam?.short_name!,
  //     });
  //   },
  //   [openPaywall, courseData],
  // );

  /* ======================= CARD RENDER ======================= */

  const renderTestCard = useCallback(
    (test: any, tile = false) => {
      const isCompleted = isTestAttempted(test.id, paper?.id);
      const isMandatory = test.st_status === "mandatory";
      const isLocked = !!test.locked;
      const isRecommended = recommendedTest?.test?.id === test.id;
      const resumeUuid: string | null = isLocked
        ? null
        : (resumeAttempts.find((a: any) => a.test_id === test.id && a.paper_id === paper?.id)?.uuid ?? null);

      return (
        <TestCard
          key={test.id}
          layout={tile ? "compact" : "row"}
          highlight={tile && isRecommended}
          // Required tests get a light blue tile, extra practice stays grey.
          tileBgClassName={isMandatory ? "bg-[var(--color-primary-subtle)]" : undefined}
          badge={
            !tile ? undefined : isRecommended ? (
              <StatusChip
                variant="filled"
                tone="info"
                label={cardT("chapterPage.nextBadge")}
                className="!bg-brand !text-white"
              />
            ) : (
              <StatusChip
                variant="soft"
                tone={isMandatory ? "info" : "neutral"}
                className="h-5 body-small !font-normal"
                label={cardT(isMandatory ? "testCard.mustAttempt" : "testCard.extraPractice")}
              />
            )
          }
          title={cardT("testCard.fullLengthTitle", {
            number: test.order,
          })}
          chip={
            tile ? (
              resumeUuid ? (
                <StatusChip
                  variant="outline"
                  tone="info"
                  className="h-5 !text-brand !bg-brand/9 body-small !font-normal"
                  label={cardT("sectionalTestAttempts.inProgress")}
                />
              ) : undefined
            ) : (!isCompleted || resumeUuid) && (
              <StatusChip
                variant="outline"
                tone="info"
                className={
                  isMandatory
                    ? "h-5 !text-brand !bg-brand/9 body-small !font-normal"
                    : "h-5 !bg-[var(--icon-positive-normal)]/9 !text-[var(--icon-positive-normal)] !border-[var(--icon-positive-normal)] body-small !font-normal"
                }
                label={
                  resumeUuid
                    ? cardT("sectionalTestAttempts.inProgress")
                    : isMandatory
                    ? cardT("testCard.mustAttempt")
                    : cardT("testCard.extraPractice")
                }
              />
            )
          }
          showReward={isFreeUser && !isLocked}
          counter={{
            value: isLocked ? (
              <CounterCard
                width="w-8"
                height="h-8"
                borderColor="border-[#0083ff] border-2"
                value={<LockIcon size={20} color="#0083ff" />}
              />
            ) : (
              test.order
            ),
            custom: isLocked,
            colorKey: isCompleted ? "success" : "info",
            variant: isCompleted ? "filled" : "simple",
          }}
          time={{ value: cardT("testCard.duration", { time: 150 }) }}
          score={(() => {
            if (!isCompleted) return undefined;
            const s = getTestAttemptScore(test.id);
            if (!s) return undefined;
            return { value: cardT("testCard.score", { score: s.score, total: s.total }) };
          })()}
          marks={{
            value: cardT("testCard.questionsInfo", {
              count: 150,
              marks: 1,
            }),
          }}
          unlock={{
            text: cardT("testCard.startTest"),
            isShow: isLocked,
            variant: isRecommended ? "solid" : "outlined",
            onClick: () =>
              openPaywall(
                "test-locked-modal",
                courseData?.exam!,
                "full_test_card_clicked",
                courseData, LOCK_META,
              ),
          }}
          startTest={{
            text: resumeUuid ? cardT("sectionalTestAttempts.resume") : cardT("testCard.startTest"),
            // Tile: a finished test shows score + View report instead of a second Start button; only an
            // unfinished attempt keeps its Resume button.
            isShow: !isLocked && (!tile || !isCompleted || !!resumeUuid),
            variant: isRecommended || resumeUuid ? "solid" : "outlined",
            onClick: () =>
              isLocked
                ? openPaywall(
                    "test-locked-modal",
                    courseData?.exam!,
                    "full_test_card_clicked",
                    courseData, LOCK_META,
                  )
                : resumeUuid
                  ? flow.push(`/exam/${resumeUuid}`)
                  : open("pre-test-confirmation", { test }),
          }}
          viewReport={{
            text: cardT("testCard.viewReport"),
            isShow: isCompleted,
            onClick: () =>
              isLocked
                ? openPaywall(
                    "test-locked-modal",
                    courseData?.exam!,
                    "full_test_card_clicked",
                    courseData, LOCK_META,
                  )
                : open("attempt-history", { test }),
          }}
          // CC-104 (user 2026-10-23): a locked test says which plan has it,
          // with this exam's monthly price.
          note={
            isLocked
              ? cardT("testCard.includedInPlan", {
                  price: getPriceForVariant("1month", null, courseData?.exam?.short_name),
                })
              : showCreditChip && !isCompleted
                ? <FreeCreditChip exam={courseData?.exam?.short_name} paid={!isFreeUser} />
                : undefined
          }
        />
      );
    },
    [
      cardT,
      courseData,
      getTestAttemptScore,
      isTestAttempted,
      open,
      openPaywall,
      showCreditChip,
      isFreeUser,
      paper?.id,
      recommendedTest,
    ],
  );

  /* ======================= STATES ======================= */

  if (isLoading) return <FullTestSkeleton />;
  if (error) return <div>Error</div>;
  if (!mandatoryTests.length && !optionalTests.length) return <div className="px-3 py-4"><TopicComingSoon kind="tests" /></div>;

  /* ======================= UI ======================= */

  if (!isMobile) {
    return (
      <ChapterTestDesktop
        groups={[]}
        groupName={() => ""}
        listTitle={cardT("chapterPage.yourPapers")}
        upNextView={upNextView}
        onUpNext={startUpNext}
        showFreeCredits={showCreditChip}
        renderTestCard={() => null}
        flat={{
          tiles: [...mandatoryTests, ...optionalTests].map((test) => renderTestCard(test, true)),
          done: doneTests,
          total: tests.length,
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* ── Up next + ring (same card as desktop; replaces the old progress box on phones) ── */}
      <div className="px-3">
        <ChapterUpNextCard view={upNextView} done={doneTests} total={tests.length} onStart={startUpNext} />
      </div>
      <div className="h-0.5 bg-gray-200" />
      <div className="flex flex-col gap-2">
       

        <div className="space-y-2">
          <div className="grid xl:grid-cols-2 px-3 py-3 md:rounded-md gap-y-3 gap-x-8 bg-brand/12">
            {mandatoryTests.map((test) => renderTestCard(test))}
          </div>

          <div className="grid xl:grid-cols-2 px-3 gap-y-3 gap-x-8">
            {optionalTests.map((test) => renderTestCard(test))}
          </div>
        </div>

        <div className="sticky md:flex hidden bottom-2 z-20 justify-center w-full">
          <ChangePaperButton />
        </div>
      </div>
    </div>
  );
}

export const ChangePaperButton = () => {
  const { paper } = useTestListDataStore();
  const { locale } = useLanguageSwitch();
  const changeP = useTranslations("modals.changePaper");
  const open = useTestSeriesModalStore((s) => s.open);

  const parsedName = useMemo<ParsedPaperName>(() => {
    if (!paper?.name) return {};

    if (typeof paper.name === "object") return paper.name;

    try {
      return JSON.parse(paper.name);
    } catch {
      return {};
    }
  }, [paper?.name]);

  const localizedName = parsedName?.[toContentLocale(locale)]?.name ?? paper?.name ?? "";

  // Outer white/border-brand card kept (that's the intended look) — only the
  // extra empty space around the inner pill is gone. The old middle wrapper
  // (`flex items-center justify-between w-full`) had a single child, so
  // `w-full` just stretched it out to the outer's max-w-[400px], leaving
  // blank white space beside the pill inside the border. Dropping that
  // wrapper lets the outer card shrink-wrap to the inner pill's actual
  // width. `hidden 2md:flex` moved onto the outer card so the border/bg-white
  // frame doesn't render on its own (empty) between the md and 2md
  // breakpoints, when previously only the inner pill hid there.
  return (
    // w-fit (not max-w-[400px]): "Current Paper : <long paper name>" plus the
    // button is wider than 400px, and the pill overflowed the bordered card.
    <div className="hidden 2md:flex w-fit max-w-full items-center p-2 md:rounded-lg md:border md:border-brand bg-white">
      <div className="flex items-center gap-3 bg-[var(--color-primary-subtle)] rounded px-4 py-2">
        <Text
          as="span"
          variant="body-large"
          weight="normal"
          color="gray-muted"
          className="hidden 2lg:block truncate"
        >
          {highlightTextUtil(
            `${changeP("title")} : ${localizedName}`,
            [localizedName],
            "body-large text-surface-gray-subtle !font-semibold",
          )}
        </Text>

        <Button
          size="sm"
          variant="outlined"
          sx={{ borderRadius: "8px" }}
          onClick={() => open("change-paper-modal")}
        >
          <div className="flex items-center gap-2">
            <span className="body-small !font-semibold hidden lg:block">
              {changeP("change_paper")}
            </span>
            <CircleIcon size={20} color="#0083ff" />
          </div>
        </Button>
      </div>
    </div>
  );
};
/* -------------------------------------------------------------------------- */
/*                               SKELETON UI                                  */
/* -------------------------------------------------------------------------- */

const FullTestSkeleton = () => <TestListSkeleton grouped={false} />;
