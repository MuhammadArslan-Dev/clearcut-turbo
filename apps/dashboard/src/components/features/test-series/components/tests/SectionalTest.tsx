import { Button } from "@clearcut/ui/button";
import TopicComingSoon from "@/components/features/preparation/components/TopicComingSoon";
import React, { useCallback, useEffect, useMemo, useRef } from "react";
import TestCard from "../cards/TestCard";
import Text from "@clearcut/ui/text";
import SectionHeaderCard from "@/components/ui/cards/preparation/chapter-list/SectionHeaderCard";
import { useTranslations } from "next-intl";
import { useFlowNavigation } from "@/hooks/navigation/useFlowNavigation";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import { useTestSeriesModalStore } from "../../store/useTestSeriesModalStore";
import { useTestListDataStore } from "../../store/useTestListDataStore";
import { useQueryParams } from "@/hooks/useQueryParams/useQueryParam";
import { useSectionalTestHook } from "../../hooks/useSectionalTestHook";
import { Skeleton } from "@/components/ui/skeleton";
import { LockIcon } from "@/components/ui/icons";
import useLanguageSwitch from "@/hooks/useLanguageSwitch";
import { ChangePaperButton } from "./FullTest";
import CounterCard from "@/components/ui/cards/CounterCard";
import { getPriceForVariant } from "@/lib/payment/examPriceOverrides";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";
import { trackEvent } from "@/lib/analytics/browser";
import { SectionalTestItem, SectionalSection } from "@/lib/tests/getExam";
import { usePaywallsStore, type PaywallMeta } from "@/components/features/PayWalls/usePaywallsStore";
import FreeCreditChip from "@/components/features/free-credits/FreeCreditChip";
import { useFreeCredits } from "@/components/features/free-credits/useFreeCredits";

import { getLocalizedName } from "@/components/features/preparation/util/getLocalizedName";
import { courseLanguageToLocale } from "@/utils/text/contentLocale";

interface SectionalTestProps {
  courseId?: string | number;
}

// CC-196: what the free-credits lock screen needs to know about a locked card tap.
const LOCK_META: PaywallMeta = { testType: "sectional", surface: "test_card" };

export default React.memo(function SectionalTest({ courseId }: SectionalTestProps) {
  const t = useTranslations();
  const cardT = useTranslations("testListContent");
  const flow = useFlowNavigation();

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
  } = useTestListDataStore();
  const { get, set } = useQueryParams();
  const testType = get("testType");
  // Deep link from the Target tab's Today's goals (phase 111): ?paper=&section=&startTest=<test id>.
  const urlPaper = Number(get("paper")) || undefined;
  const startTestParam = get("startTest");

  // Passing paper_id vs. omitting it returns byte-identical data as long as
  // paper_id is the same paper the backend would've defaulted to anyway
  // (verified directly against the API) — see ChapterTest.tsx for the full
  // rationale, including why this lives in the shared store rather than a
  // local ref (a ref would reset on every tab switch remount, missing the
  // cache and reloading on every revisit).
  const defaultPaperId = defaultPaperIdByEndpoint["sectional-test"] ?? null;
  const wantedPaper = urlPaper ?? paper?.id;
  const explicitPaperId =
    wantedPaper && wantedPaper !== defaultPaperId ? wantedPaper : undefined;

  const { data, isLoading, error, refetchData } = useSectionalTestHook(courseId, explicitPaperId);

  /* ================= DATA INIT ================= */

  useEffect(() => {
    if (!data?.papers?.length) return;
    setPapers(data.papers);
    // Only record this response's paper as "the endpoint's default" when
    // the request itself didn't already override the paper — see the same
    // guard (and full explanation) in ChapterTest.tsx's DATA INIT effect;
    // this is the exact same ping-pong (CLEARCUTOFF-NEXTJS-APP-7A) on the
    // sectional-test endpoint.
    if (explicitPaperId === undefined) {
      setDefaultPaperId("sectional-test", data.paper?.id ?? null);
    }
    // A deep link names its paper: that selection wins over the one left in the shared store.
    if (!paper || (urlPaper && data.paper?.id === urlPaper && paper.id !== urlPaper)) setPaper(data.paper);
  }, [data, paper, setPaper, setPapers, setDefaultPaperId, explicitPaperId, urlPaper]);

  /* ================= DERIVED DATA ================= */

  const sections = useMemo(() => data?.sections ?? [], [data]);

  // Shared store so the shell-level Index modal can list sections and
  // scroll to one — SectionalTest has no tabs (all sections render inline),
  // so "jumping" here means scrolling, unlike ChapterTest's tab switch.
  // Cleared on unmount so switching to a tab with no sections (or nothing
  // loaded yet) doesn't leave the Index button showing stale data.
  useEffect(() => {
    setIndexSections(sections.some((s) => s.tests.length > 0) ? sections : null);
    return () => setIndexSections(null);
  }, [sections, setIndexSections]);

  const totalSections = sections.length;

  const completedSections = useMemo(
    () =>
      sections.filter(
        (s) => s.mandatory_count > 0 && s.attempted_count >= s.mandatory_count,
      ).length,
    [sections],
  );

  /* ================= RECOMMENDED TEST ================= */

  const recommendedTest = useMemo(() => {
    for (const section of sections) {
      const pending = section.tests.find((t) => t.is_mandatory && !t.is_attempted);
      if (pending) return { section, test: pending };
    }

    // All mandatory done — return first mandatory test of first section
    for (const section of sections) {
      const first = section.tests.find((t) => t.is_mandatory);
      if (first) return { section, test: first };
    }

    return null;
  }, [sections]);

  /* ================= STORE DATA ================= */

  useEffect(() => {
    if (!recommendedTest) return;

    setData(
      {
        id: recommendedTest.test.id,
        title: `${getLocalizedName(recommendedTest.section, contentLocale)} - ${cardT("testCard.sectionalTitle", { number: recommendedTest.test.test_number })}`,
        paperId: data?.paper?.id ?? 0,
        sectionId: recommendedTest.section.id,
        courseId: courseId ?? 0,
        test: recommendedTest.test as any,
        totalQuestions: recommendedTest.test.number_of_questions,
      },
      {
        title: cardT("progress.sectionalTestCount", {
          completed: completedSections,
          total: totalSections,
        }),
        subtitle: "Weekly",
        total: totalSections,
        completed: completedSections,
        testType: "mock",
      },
    );
  }, [recommendedTest, completedSections, totalSections, data?.paper?.id, courseId, setData, testType, contentLocale, cardT]);

  /* ================= ACTION HANDLERS ================= */

  const handleStartTest = useCallback(
    (test: SectionalTestItem, section: SectionalSection) => {
      open("pre-test-confirmation", {
        test: {
          ...test,
          order: String(test.test_number),
          st_status: test.is_mandatory ? "mandatory" : "optional",
          // The pre-test modal shows the section name as its subtitle.
          metadata: {
            ...((test as any).metadata ?? {}),
            section_name: getLocalizedName(section, contentLocale),
          },
        } as any,
        sectionId: section.id,
      });

      trackEvent("Test Card Clicked", {
        test_id: test.id.toString(),
        test_name: "Sectional Test " + test.test_number,
        test_status: test.is_mandatory ? "mandatory" : "optional",
      });
    },
    [open, contentLocale],
  );

  /* ================= DEEP LINK: START THE NAMED TEST ================= */

  // Today's goals → "Sectional test": open exactly that test (the same pre-test sheet a card tap opens), or the
  // paywall when the plan does not include it. Runs once; the params are removed so a refresh does not reopen it.
  const deepLinkDone = useRef(false);
  useEffect(() => {
    if (!startTestParam || deepLinkDone.current || !sections.length) return;
    if (urlPaper && data?.paper?.id !== urlPaper) return; // wait for the named paper's list
    deepLinkDone.current = true;
    const section = sections.find((s) => s.tests.some((tt) => String(tt.id) === startTestParam));
    const test = section?.tests.find((tt) => String(tt.id) === startTestParam);
    set({ startTest: null, section: null, paper: null });
    if (!section || !test) return;
    if (test.locked) {
      openPaywall("test-locked-modal", courseData?.exam!, "sectional_test_card_clicked", courseData, LOCK_META);
    } else {
      handleStartTest(test, section);
    }
  }, [startTestParam, sections, urlPaper, data?.paper?.id, set, openPaywall, courseData, handleStartTest]);

  const handleViewHistory = useCallback(
    (test: SectionalTestItem, section: SectionalSection) => {
      open("attempt-history", {
        test: {
          ...test,
          order: String(test.test_number),
          st_status: test.is_mandatory ? "mandatory" : "optional",
          metadata: {
            ...((test as any).metadata ?? {}),
            section_name: getLocalizedName(section, contentLocale),
          },
        } as any,
        sectionId: section.id,
      });

      trackEvent("Test Details Viewed", {
        test_id: test.id.toString(),
        test_name: "Sectional Test " + test.test_number,
        source: "test_dashboard",
        test_type: "sectional",
        test_status: test.is_mandatory ? "mandatory" : "optional",
        attempt_number: 1,
        is_retake: false,
      });
    },
    [open, contentLocale],
  );

  /* ================= RENDER CARD ================= */

  const renderTestCard = useCallback(
    (test: SectionalTestItem, section: SectionalSection) => {
      const isCompleted = test.is_attempted;
      const isLocked = !!test.locked;
      // Left without End (phase 171): the card offers Resume on that attempt instead of a fresh start.
      const resumeUuid = !isLocked ? test.resume_attempt_uuid : null;

      const isRecommended =
        recommendedTest?.test.id === test.id &&
        recommendedTest?.section.id === section.id;

      const durationMin = Math.round(test.total_time / 60);

      return (
        <TestCard
          key={test.id}
          title={cardT("testCard.sectionalTitle", { number: test.test_number })}
          chip={
            (!isCompleted || resumeUuid) && (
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
                    score: test.attempt?.correct_answers ?? test.attempt?.result?.correct ?? 0,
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
                "sectional_test_card_clicked",
                courseData, LOCK_META,
              ),
          }}
          startTest={{
            text: resumeUuid ? cardT("sectionalTestAttempts.resume") : cardT("testCard.startTest"),
            isShow: !isLocked,
            variant: isRecommended || resumeUuid ? "solid" : "outlined",
            onClick: () =>
              isLocked
                ? openPaywall(
                    "test-locked-modal",
                    courseData?.exam!,
                    "sectional_test_card_clicked",
                    courseData, LOCK_META,
                  )
                : resumeUuid
                  ? flow.push(`/exam/${resumeUuid}`)
                  : handleStartTest(test, section),
          }}
          viewReport={{
            text: cardT("testCard.viewReport"),
            isShow: isCompleted,
            onClick: () =>
              isLocked
                ? openPaywall(
                    "test-locked-modal",
                    courseData?.exam!,
                    "sectional_test_card_clicked",
                    courseData, LOCK_META,
                  )
                : handleViewHistory(test, section),
          }}
          announcement={isRecommended ? cardT("testCard.nextRecommended") : undefined}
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
    [cardT, courseData, handleStartTest, handleViewHistory, recommendedTest, openPaywall, showCreditChip, isFreeUser],
  );

  /* ================= STATES ================= */

  if (isLoading) return <SectionalTestSkeleton />;

  if (error)
    return (
      <div className="py-8 text-center space-y-3">
        <p>Failed to load tests.</p>
        <Button size="sm" onClick={refetchData}>
          Retry
        </Button>
      </div>
    );

  if (!data) return <div>No data found</div>;
  // No sections, or sections that have no test yet (they used to show as empty blue blocks).
  if (!sections.length || sections.every((s) => s.tests.length === 0))
    return <div className="px-3 py-4"><TopicComingSoon kind="tests" /></div>;

  /* ================= UI ================= */

  return (
    <div className="flex flex-col gap-4">
      {sections.map((section, sectionIndex) => {
        const mandatoryTests = section.tests.filter((t) => t.is_mandatory);
        const optionalTests = section.tests.filter((t) => !t.is_mandatory);

        return (
          <React.Fragment key={section.id}>
            <div className="h-0.5 bg-gray-200" />

            <div
              id={`test-series-section-${section.id}`}
              className="flex flex-col gap-2 scroll-mt-20"
            >
              <SectionHeaderCard
                breadcrumb={
                  <div className="flex gap-1">
                    <Text
                      as="p"
                      variant="body-medium"
                      weight="normal"
                      className="!font-normal text-surface-gray-muted"
                    >
                      {t("common.section")} {sectionIndex + 1}
                    </Text>

                    <Text
                      as="p"
                      variant="body-small"
                      weight="normal"
                      className="!font-normal text-surface-gray-muted"
                    >
                      • {section.attempted_count} / {section.mandatory_count}{" "}
                      {t("course.courseStatus.completed")}
                    </Text>
                  </div>
                }
                title={getLocalizedName(section, contentLocale)}
                cursor="cursor-pointer"
                // Looked tappable but did nothing (CC-104 dead taps): brings
                // this section's tests into view.
                onClick={() =>
                  document
                    .getElementById(`test-series-section-${section.id}`)
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                titleClassName="!heading-small !font-semibold text-surface-gray-normal"
                breadcrumbClassName="body-medium !font-normal text-surface-gray-muted"
                radiusClassName="md:rounded-md"
                bgClassName="bg-white"
                containerClassName="px-4 py-3 sticky top-0 md:top-2 z-10"
              />

              <div className="space-y-2">
                <div className="grid xl:grid-cols-2 px-3 py-3 md:rounded-md gap-y-3 gap-x-8 bg-brand/12">
                  {mandatoryTests.map((test) => renderTestCard(test, section))}
                </div>

                {optionalTests.length > 0 && (
                  <div className="grid xl:grid-cols-2 px-3 gap-y-3 gap-x-8">
                    {optionalTests.map((test) => renderTestCard(test, section))}
                  </div>
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}

      <div className="sticky md:flex hidden bottom-2 z-20 justify-center w-full">
        <ChangePaperButton />
      </div>
    </div>
  );
});

/* ================= SKELETON ================= */

const SectionalTestSkeleton = () => (
  <div className="flex flex-col gap-5 animate-pulse px-4">
    {[1, 2].map((section) => (
      <div key={section} className="space-y-4">
        <Skeleton className="h-12 rounded-md" />
        <div className="grid xl:grid-cols-2 gap-4">
          {[1, 2].map((item) => (
            <Skeleton key={item} className="h-24 rounded-md" />
          ))}
        </div>
      </div>
    ))}
  </div>
);
