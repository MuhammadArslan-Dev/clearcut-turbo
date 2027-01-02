"use client";

import TopicComingSoon from "@/components/features/preparation/components/TopicComingSoon";
import { Button } from "@clearcut/ui/button";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TestCard from "../cards/TestCard";
import Text from "@clearcut/ui/text";
import SectionHeaderCard from "@/components/ui/cards/preparation/chapter-list/SectionHeaderCard";
import { useTranslations } from "next-intl";
import { useFlowNavigation } from "@/hooks/navigation/useFlowNavigation";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import { useTestSeriesModalStore } from "../../store/useTestSeriesModalStore";
import { useTestListDataStore } from "../../store/useTestListDataStore";
import { useQuery } from "@tanstack/react-query";
import {
  SectionalTestItem,
  SectionalTestV2Data,
  ChapterItem,
} from "@/lib/tests/getExam";
import { chapterTestExplicitPaperId, chapterTestQueryOptions } from "./chapterTestQuery";
import { ChevronIcon, LockIcon } from "@/components/ui/icons";
import { ChangePaperButton } from "./FullTest";
import AnimatedCollapse from "@/components/ui/AnimatedCollapse";
import CounterCard from "@/components/ui/cards/CounterCard";
import { getPriceForVariant } from "@/lib/payment/examPriceOverrides";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";
import { trackEvent } from "@/lib/analytics/browser";
import { usePaywallsStore, type PaywallMeta } from "@/components/features/PayWalls/usePaywallsStore";
import FreeCreditChip from "@/components/features/free-credits/FreeCreditChip";
import { useFreeCredits } from "@/components/features/free-credits/useFreeCredits";

import SectionSwitchUI from "@/components/ui/tabs/SectionSwitchUI";
import { TabItem } from "@/components/ui/tabs/TabSwitch";
import { ArrowRightIcon } from "lucide-react";
import { useQueryParams } from "@/hooks/useQueryParams/useQueryParam";
import { getLocalizedName } from "@/components/features/preparation/util/getLocalizedName";
import { courseLanguageToLocale } from "@/utils/text/contentLocale";
import { useSlowLoad } from "@/hooks/useSlowLoad";
import SlowLoadNotice from "@/components/ui/SlowLoadNotice";
import { useIsMobile } from "@/hooks/useIsMobile";
import ChapterTestDesktop, {
  CHAPTER_TEST_MINUTES,
  ChapterUpNextCard,
  pendingUpNext,
  scrollToChapter,
  TestListSkeleton,
  type UpNextView,
} from "./ChapterTestDesktop";

interface ChapterTestProps {
  courseId?: string | number;
}

// CC-196: what the free-credits lock screen needs to know about a locked card tap.
const LOCK_META: PaywallMeta = { testType: "chapter", surface: "test_card" };

export default React.memo(function ChapterTest({ courseId }: ChapterTestProps) {
  const t = useTranslations();
  const cardT = useTranslations("testListContent");
  const flow = useFlowNavigation();
  // Desktop (md and up) gets the grid layout of phase 193; phones keep the original list below.
  const isMobile = useIsMobile();

  const { course: courseData } = useGetCurrentCourseStore();
  // Reward animation nudges free/trial users on tests they can already
  // attempt — once the course is purchased ("active"), it stays hidden.
  const isFreeUser = courseData?.status !== "active";
  const contentLocale = courseLanguageToLocale(courseData?.language);
  const open = useTestSeriesModalStore((s) => s.open);
  const openPaywall = usePaywallsStore((s) => s.open);
  // CC-196: free-credits status (also keeps the cache warm for the lock screen). Inactive = no chip.
  const { credits: freeCredits } = useFreeCredits(courseData?.exam?.short_name, { skip: courseData?.status === "active" });
  const showCreditChip = freeCredits.active && freeCredits.limit > 0;
  const {
    paper,
    setData,
    setPaper,
    setPapers,
    defaultPaperIdByEndpoint,
    setDefaultPaperId,
    setIndexSections,
    selectedSectionId,
    setSelectedSectionId,
  } = useTestListDataStore();
  const { set: setQueryParam, get: getQueryParam } = useQueryParams();
  // The effects below must not list the query helpers as dependencies: they change identity on every URL
  // write, which is the loop the comment further down describes. A ref keeps them current without that.
  const queryRef = useRef({ set: setQueryParam, get: getQueryParam });
  queryRef.current = { set: setQueryParam, get: getQueryParam };

  /* ================= QUERY ================= */

  // Passing paper_id vs. omitting it returns byte-identical data as long as
  // paper_id is the same paper the backend would've defaulted to anyway
  // (verified directly against the API). So only pass it through once the
  // user has genuinely picked a DIFFERENT paper than that default — not
  // whenever `paper` merely mirrors this response's own default, which
  // would otherwise turn every load into fetch-with-no-paper_id followed
  // by an identical fetch-with-paper_id. This has to live in the shared
  // store, not a local ref: switching tabs unmounts this component, and a
  // ref would reset on remount, computing a different query key than this
  // tab's first visit did and missing the cache (a fresh reload) every time
  // you switch back.
  const defaultPaperId = defaultPaperIdByEndpoint["chapter-test"] ?? null;
  const explicitPaperId = chapterTestExplicitPaperId(paper?.id, defaultPaperId);

  // Same key/fn TestListPage prefetches while this chunk downloads.
  const { data, isLoading, error, refetch } = useQuery<SectionalTestV2Data>({
    ...chapterTestQueryOptions(courseId, explicitPaperId),
    enabled: !!courseId,
    refetchOnWindowFocus: false,
    retry: 1,
  });

  /* ================= DATA INIT ================= */

  useEffect(() => {
    if (!data?.papers?.length) return;
    setPapers(data.papers);
    // Only record this response's paper as "the endpoint's default" when
    // the request itself didn't already override the paper — otherwise,
    // once the user picks paper 2, this fetch (made WITH paper_id=2)
    // reports back paper.id=2, which gets stored as the new default,
    // which flips explicitPaperId to undefined next render, which fetches
    // the REAL default (paper 1) and stores THAT as the default instead,
    // flipping explicitPaperId back to 2 — an unbounded ping-pong between
    // two query keys ("Maximum update depth exceeded", CLEARCUTOFF-NEXTJS-APP-7A).
    if (explicitPaperId === undefined) {
      setDefaultPaperId("chapter-test", data.paper?.id ?? null);
    }
    if (!paper) setPaper(data.paper);
  }, [data, paper, setPaper, setPapers, setDefaultPaperId, explicitPaperId]);

  // Reset to null when paper changes; auto-select below will pick first section
  useEffect(() => {
    setSelectedSectionId(null);
  }, [paper?.id, setSelectedSectionId]);

  /* ================= DERIVED DATA ================= */

  const sections = useMemo(() => data?.sections ?? [], [data]);

  const selectedSection = useMemo(
    () => sections.find((s) => s.id === selectedSectionId) ?? null,
    [sections, selectedSectionId],
  );

  // Shared store so the shell-level Index modal can list/jump between
  // sections — this component has no other way to expose its data to it.
  // Cleared on unmount so switching to a tab with no sections (or nothing
  // loaded yet) doesn't leave the Index button showing stale data.
  useEffect(() => {
    setIndexSections(sections.length ? sections : null);
    return () => setIndexSections(null);
  }, [sections, setIndexSections]);

  // Auto-switch to sectional-tests if chapter test data is empty after loading.
  // Bug history: this used to set testType back to "chapter-tests" — the
  // same value already active (this component only renders when it is) —
  // which is a no-op query-param write in intent but not in practice:
  // useQueryParams.set() calls router.replace() unconditionally, which
  // changes useSearchParams()'s identity, which recreates setQueryParam,
  // which re-triggers this effect (it's in the dependency array), forever.
  // Setting the actually-different value here is what stops that loop —
  // once testType flips to "sectional-tests", this component unmounts.
  useEffect(() => {
    if (!isLoading && !error && data && sections.length === 0) {
      setQueryParam({ testType: "sectional-tests" });
    }
  }, [isLoading, error, data, sections.length, setQueryParam]);

  // Auto-select first section once sections load
  // A subject named in the URL (?subject=<id>, written below) wins over the first one, so a reload or a
  // shared link opens the same subject.
  useEffect(() => {
    if (sections.length > 0 && !selectedSectionId) {
      const fromUrl = queryRef.current.get("subject");
      const wanted = fromUrl
        ? sections.find((s) => subjectSlug(s) === fromUrl || String(s.id) === fromUrl)
        : undefined;
      setSelectedSectionId((wanted ?? sections[0]).id);
    }
  }, [sections, selectedSectionId, setSelectedSectionId]);

  // Keep the chosen subject in the URL. router.replace (the hook's default), so the browser history gets no
  // extra entries. Skipped when the URL already says the same thing, so it cannot loop.
  const selectedSlug = selectedSection ? subjectSlug(selectedSection) : null;
  useEffect(() => {
    if (!selectedSlug) return;
    if (queryRef.current.get("subject") !== selectedSlug) {
      queryRef.current.set({ subject: selectedSlug }, { replace: true });
    }
  }, [selectedSlug]);

  // The tapped subject tab, shown as active until its list has rendered.
  const [pendingSectionTab, setPendingSectionTab] = useState<string | null>(null);
  // Phone layout: open/closed choices the learner made, by chapter id. With no choice, only the first
  // chapter of the subject is open.
  const [openChoice, setOpenChoice] = useState<Record<string, boolean>>({});

  const sectionItems = useMemo<TabItem[]>(
    () =>
      sections.map((s) => ({
        id: String(s.id),
        label: getLocalizedName(s, contentLocale),
      })),
    [sections, contentLocale],
  );

  const activeChapters = useMemo(
    () =>
      selectedSection
        ? selectedSection.chapters.filter((c) => c.total_tests > 0 || c.tests.length > 0)
        : [],
    [selectedSection],
  );

  /* ================= RECOMMENDED TEST (scoped to selected section) ================= */

  const sectionRecommendedTest = useMemo(() => {
    if (!selectedSection) return null;
    for (const chapter of selectedSection.chapters) {
      const pending = chapter.tests.find((t) => t.is_mandatory && !t.is_attempted);
      if (pending) return { chapter, test: pending };
    }
    for (const chapter of selectedSection.chapters) {
      const first = chapter.tests.find((t) => t.is_mandatory);
      if (first) return { chapter, test: first };
    }
    return null;
  }, [selectedSection]);

  const pendingNext = pendingUpNext(sectionRecommendedTest);
  const nextChapterId = pendingNext?.chapter.id ?? null;
  // What the Up next card shows (phones and desktop).
  const upNextView: UpNextView | null = pendingNext
    ? {
        groupId: pendingNext.chapter.id,
        title: `${getLocalizedName(pendingNext.chapter, contentLocale)}, ${cardT("testCard.chapterTitle", { number: pendingNext.test.test_number })}`,
        questions: pendingNext.test.number_of_questions,
        minutes: CHAPTER_TEST_MINUTES,
        resume: !pendingNext.test.locked && !!pendingNext.test.resume_attempt_uuid,
      }
    : null;

  const sectionTotalChapters = useMemo(
    () => selectedSection?.chapters.length ?? 0,
    [selectedSection],
  );

  const sectionCompletedChapters = useMemo(
    () =>
      selectedSection?.chapters.filter(
        (c) => c.mandatory_count > 0 && c.attempted_count >= c.mandatory_count,
      ).length ?? 0,
    [selectedSection],
  );

  /* ================= STORE DATA (sidebar) ================= */

  useEffect(() => {
    if (!sectionRecommendedTest || !selectedSection) return;
    setData(
      {
        id: sectionRecommendedTest.test.id,
        title: `${getLocalizedName(sectionRecommendedTest.chapter, contentLocale)} - ${cardT("testCard.chapterTitle", { number: sectionRecommendedTest.test.test_number })}`,
        paperId: data?.paper?.id ?? 0,
        courseId: courseId ?? 0,
        test: sectionRecommendedTest.test as any,
        totalQuestions: sectionRecommendedTest.test.number_of_questions,
      },
      {
        title: cardT("progress.chapterTestCount", {
          completed: sectionCompletedChapters,
          total: sectionTotalChapters,
        }),
        subtitle: getLocalizedName(selectedSection, contentLocale),
        total: sectionTotalChapters,
        completed: sectionCompletedChapters,
        testType: "chapter",
      },
    );
  }, [
    sectionRecommendedTest,
    selectedSection,
    sectionCompletedChapters,
    sectionTotalChapters,
    data?.paper?.id,
    courseId,
    setData,
    contentLocale,
    cardT,
  ]);

  /* ================= ACTION HANDLERS ================= */

  const handleStartTest = useCallback(
    (test: SectionalTestItem, chapter: ChapterItem, track = true) => {
      open("pre-test-confirmation", {
        test: {
          ...test,
          order: String(test.test_number),
          st_status: test.is_mandatory ? "mandatory" : "optional",
          // The pre-test modal shows the chapter name as its subtitle.
          metadata: {
            ...((test as any).metadata ?? {}),
            section_name: selectedSection ? getLocalizedName(selectedSection, contentLocale) : "",
            chapter_name: getLocalizedName(chapter, contentLocale),
          },
        } as any,
        sectionId: chapter.id,
      });
      if (track) {
        trackEvent("Test Card Clicked", {
          test_id: test.id.toString(),
          test_name: "Chapter Test " + test.test_number,
          test_status: test.is_mandatory ? "mandatory" : "optional",
        });
      }
    },
    [open, selectedSection, contentLocale],
  );

  // "Up next" card (desktop): same three outcomes as the old sidebar's Recommended Next and the card's own
  // button: locked -> paywall, unfinished attempt -> resume, else the pre-test sheet. No "Test Card Clicked":
  // the sidebar never sent it for this entry point either.
  const handleUpNext = useCallback(
    (test: SectionalTestItem, chapter: ChapterItem) => {
      if (test.locked) {
        openPaywall("test-locked-modal", courseData?.exam!, "full_test_card_clicked", courseData, LOCK_META);
        return;
      }
      if (test.resume_attempt_uuid) {
        flow.push(`/exam/${test.resume_attempt_uuid}`);
        return;
      }
      handleStartTest(test, chapter, false);
    },
    [openPaywall, courseData, flow, handleStartTest],
  );

  const handleViewHistory = useCallback(
    (test: SectionalTestItem, chapter: ChapterItem) => {
      open("attempt-history", {
        test: {
          ...test,
          order: String(test.test_number),
          st_status: test.is_mandatory ? "mandatory" : "optional",
          metadata: {
            ...((test as any).metadata ?? {}),
            section_name: selectedSection ? getLocalizedName(selectedSection, contentLocale) : "",
            chapter_name: getLocalizedName(chapter, contentLocale),
          },
        } as any,
        sectionId: chapter.id,
      });
      trackEvent("Test Details Viewed", {
        test_id: test.id.toString(),
        test_name: "Chapter Test " + test.test_number,
        source: "test_dashboard",
        test_type: "chapter",
        test_status: test.is_mandatory ? "mandatory" : "optional",
        attempt_number: 1,
        is_retake: false,
      });
    },
    [open, selectedSection, contentLocale],
  );

  /* ================= RENDER TEST CARD ================= */

  const renderTestCard = useCallback(
    (test: SectionalTestItem, chapter: ChapterItem, tile = false) => {
      const isCompleted = test.is_attempted;
      const isLocked = !!test.locked;
      // Left without End (phase 171): the card offers Resume on that attempt instead of a fresh start.
      const resumeUuid = !isLocked ? test.resume_attempt_uuid : null;
      const isRecommended =
        sectionRecommendedTest?.test.id === test.id &&
        sectionRecommendedTest?.chapter.id === chapter.id;
      const durationMin = CHAPTER_TEST_MINUTES;

      return (
        <TestCard
          key={test.id}
          layout={tile ? "compact" : "row"}
          highlight={tile && isRecommended}
          // Required tests get a light blue tile, extra practice stays grey.
          tileBgClassName={test.is_mandatory ? "bg-[var(--color-primary-subtle)]" : undefined}
          badge={
            !tile ? undefined : isRecommended ? (
              <StatusChip
                variant="filled"
                tone="info"
                label={cardT("chapterPage.nextBadge")}
                className="!bg-brand !text-white"
              />
            ) : (
              // Same slot as "Next": every tile says whether it is required or extra practice, so the tiles
              // keep one height and the learner can tell them apart at a glance.
              <StatusChip
                variant="soft"
                // Required tests get a light blue chip, extra practice stays grey.
                tone={test.is_mandatory ? "info" : "neutral"}
                className="h-5 body-small !font-normal"
                label={cardT(test.is_mandatory ? "testCard.mustAttempt" : "testCard.extraPractice")}
              />
            )
          }
          title={cardT("testCard.chapterTitle", { number: test.test_number })}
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
                className="h-5 !text-brand !bg-brand/9 body-small !font-normal"
                label={resumeUuid ? cardT("sectionalTestAttempts.inProgress") : cardT("testCard.mustAttempt")}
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
              test.test_number
            ),
            custom: isLocked,
            colorKey: isCompleted ? "success" : "info",
            variant: isCompleted ? "filled" : "simple",
          }}
          time={{ value: cardT("testCard.duration", { time: durationMin }) }}
          score={
            isCompleted && test.attempt
              ? {
                value: cardT("testCard.score", {
                  score:
                    test.attempt?.correct_answers ?? test.attempt?.result?.correct ?? 0,
                  total: test.attempt?.total_questions ?? test.number_of_questions,
                }),
              }
              : undefined
          }
          marks={{
            value: cardT("testCard.questionsInfo", {
              count: test.number_of_questions,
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
            // Tile: a finished test shows score + View report instead of a second Start button (a re-attempt
            // is offered inside the attempt history); only an unfinished attempt keeps its Resume button.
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
                  : handleStartTest(test, chapter),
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
                : handleViewHistory(test, chapter),
          }}
          announcement={!tile && isRecommended ? cardT("testCard.nextRecommendedChapter") : undefined}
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
    [cardT, courseData, handleStartTest, handleViewHistory, sectionRecommendedTest, openPaywall, showCreditChip, isFreeUser],
  );

  // Still loading after 10 s: "Taking longer than usual" + Try again (CC-152).
  const { slow: testsSlow, retry: retryTests } = useSlowLoad(isLoading, "test_series", [
    chapterTestQueryOptions(courseId, explicitPaperId).queryKey,
  ]);

  /* ================= LOADING / ERROR STATES ================= */

  if (isLoading)
    return (
      <>
        {testsSlow && (
          <div className="px-3 pb-3">
            <SlowLoadNotice onRetry={retryTests} />
          </div>
        )}
        <ChapterTestSkeleton />
      </>
    );

  if (error)
    return (
      <div className="py-8 text-center space-y-3">
        <p>Failed to load tests.</p>
        <Button size="sm" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    );

  if (!data) return <div>No data found</div>;
  if (
    !sections.length ||
    sections.every((s) => s.chapters.every((c) => c.total_tests === 0 && c.tests.length === 0))
  )
    return <div className="px-3 py-4"><TopicComingSoon kind="tests" /></div>;

  /* ================= UI ================= */

  // CC-104: rendering the new subject's chapter list kept the main thread busy before anything moved, so
  // the tapped tab looked dead for seconds on slow phones. Move the tab now, swap the list right after
  // that frame has painted.
  const changeSectionTab = (id: string) => {
    const section = sections.find((s) => String(s.id) === id);
    if (!section) return;
    setPendingSectionTab(id);
    requestAnimationFrame(() =>
      setTimeout(() => {
        setSelectedSectionId(section.id);
        setPendingSectionTab(null);
      }, 0),
    );
  };

  if (!isMobile) {
    return (
      <ChapterTestDesktop
        sectionItems={sectionItems}
        activeTab={pendingSectionTab ?? selectedSection?.id?.toString() ?? null}
        onTabChange={changeSectionTab}
        selectedSectionId={selectedSectionId}
        subjectName={selectedSection ? getLocalizedName(selectedSection, contentLocale) : ""}
        groups={activeChapters}
        groupName={(c) => getLocalizedName(c, contentLocale)}
        listTitle={cardT("chapterPage.yourChapters")}
        upNextView={upNextView}
        onUpNext={() => pendingNext && handleUpNext(pendingNext.test, pendingNext.chapter)}
        showFreeCredits={showCreditChip}
        renderTestCard={(test, chapter) => renderTestCard(test, chapter, true)}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 md:pb-16">

      {/* ── Up next + ring (same card as desktop; replaces the old progress box on phones) ── */}
      {activeChapters.length > 0 && (
        <div className="px-3">
          <ChapterUpNextCard
            view={upNextView}
            subjectName={selectedSection ? getLocalizedName(selectedSection, contentLocale) : ""}
            done={activeChapters.reduce((n, c) => n + c.tests.filter((x) => x.is_attempted).length, 0)}
            total={activeChapters.reduce((n, c) => n + c.tests.length, 0)}
            onStart={() => pendingNext && handleUpNext(pendingNext.test, pendingNext.chapter)}
            onLocate={(id) => {
              setOpenChoice((prev) => ({ ...prev, [String(id)]: true }));
              scrollToChapter(id);
            }}
          />
        </div>
      )}

      {/* ── Section Tabs ── */}
      <div className="sticky top-0 z-20 w-full border-b border-gray-200 bg-white px-1">
        <SectionSwitchUI
          appearance="underline"
          layoutId="chapter-test-section-tab"
          items={sectionItems}
          active={pendingSectionTab ?? selectedSection?.id?.toString() ?? null}
          changeSection={changeSectionTab}
        />
      </div>

      {/* ── Chapter list for selected section ── */}
      {!activeChapters.length ? (
        <div className="px-3 py-4"><TopicComingSoon kind="tests" /></div>
      ) : (
        <>
          {activeChapters.map((chapter, chapterIndex) => {
            const mandatoryTests = chapter.tests.filter((t) => t.is_mandatory);
            const optionalTests = chapter.tests.filter((t) => !t.is_mandatory);
            const isFolded = !(openChoice[String(chapter.id)] ?? chapterIndex === 0);
            const toggleFolded = (id: string) =>
              setOpenChoice((prev) => ({ ...prev, [id]: isFolded }));

            return (
              <React.Fragment key={chapter.id}>
                <div className="h-0.5 bg-gray-200" />

                <div id={`test-series-chapter-${chapter.id}`} className="flex flex-col gap-2 scroll-mt-28">
                  <SectionHeaderCard
                    trailingIcon={<div className="flex cursor-pointer items-center gap-2">
                      <CounterCard
                        width="w-[100px]"
                        height="h-8"
                        borderColor="border-[#0083ff] border-2"
                        value={
                          <div className="flex items-center gap-2">
                            <Text
                              as="p"
                              variant="body-medium"
                              weight="normal"
                              color="primary-normal"
                            >
                              {chapter.tests.length} Tests
                            </Text>
                          </div>
                        }
                      />
                      <button
                        type="button"
                        aria-expanded={!isFolded}
                        aria-controls={`test-series-chapter-tests-${chapter.id}`}
                        aria-label={getLocalizedName(chapter, contentLocale)}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFolded(String(chapter.id));
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-full"
                      >
                        <span
                          className={`flex transition-transform duration-300 motion-reduce:transition-none ${isFolded ? "" : "rotate-180"}`}
                        >
                          <ChevronIcon size={20} variant="down" color="var(--icon-gray-normal)" />
                        </span>
                      </button>
                    </div>}
                    breadcrumb={
                      <div className="flex gap-1">
                        <Text
                          as="p"
                          variant="body-medium"
                          weight="normal"
                          className="!font-normal text-surface-gray-muted"
                        >
                          {t("common.section")} {chapterIndex + 1}
                        </Text>
                        <Text
                          as="p"
                          variant="body-small"
                          weight="normal"
                          className="!font-normal text-surface-gray-muted"
                        >
                          • {chapter.attempted_count} / {chapter.mandatory_count}{" "}
                          {t("course.courseStatus.completed")}
                        </Text>
                      </div>
                    }
                    title={
                      <span className="flex items-center gap-2">
                        {getLocalizedName(chapter, contentLocale)}
                        {chapter.id === nextChapterId && (
                          <StatusChip
                            variant="filled"
                            tone="info"
                            label={cardT("chapterPage.nextBadge")}
                            className="!bg-brand !text-white"
                          />
                        )}
                      </span>
                    }
                    cursor="cursor-pointer"
                    // The header looked tappable but did nothing (CC-104: ~755 dead taps). It now folds or
                    // opens this chapter's tests.
                    onClick={() => toggleFolded(String(chapter.id))}
                    titleClassName="!heading-small !font-semibold text-surface-gray-normal"
                    breadcrumbClassName="body-medium !font-normal text-surface-gray-muted"
                    radiusClassName="md:rounded-md"
                    bgClassName="bg-white"
                    containerClassName="px-4 py-3 sticky top-[44px] md:top-[46px] z-10"
                  />

                  <AnimatedCollapse open={!isFolded} id={`test-series-chapter-tests-${chapter.id}`}>
                  <div className="space-y-2">
                    {mandatoryTests.length > 0 && (
                      <div className="grid xl:grid-cols-2 px-3 py-3 md:rounded-md gap-y-3 gap-x-8 bg-brand/12">
                        {mandatoryTests.map((test) => renderTestCard(test, chapter))}
                      </div>
                    )}

                    {optionalTests.length > 0 && (
                      <div className="grid xl:grid-cols-2 px-3 gap-y-3 gap-x-8">
                        {optionalTests.map((test) => renderTestCard(test, chapter))}
                      </div>
                    )}
                  </div>
                  </AnimatedCollapse>
                </div>
              </React.Fragment>
            );
          })}

          <div className="sticky md:flex hidden bottom-2 z-20 justify-center w-full">
            <ChangePaperButton />
          </div>
        </>
      )}
    </div>
  );
});

/* ================= SKELETON ================= */

/** Readable URL value for a subject: its English name, e.g. "General Awareness" -> "general-awareness". */
function subjectSlug(section: { id: number; name: string }): string {
  return (
    section.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || String(section.id)
  );
}

const ChapterTestSkeleton = () => <TestListSkeleton tabs />;
