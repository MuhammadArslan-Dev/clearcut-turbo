"use client";
import { ChevronIcon, CircleIcon, LockIcon } from "@/components/ui/icons";
import CounterCard from "@/components/ui/cards/CounterCard";
import { useIsMobile } from "@/hooks/useIsMobile";
import { usePreparationModalStore } from "@/components/features/preparation/store/usePreparationModalStore";
import { Button } from "@clearcut/ui/button";
import Skeleton from "@clearcut/ui/skeleton";
import React, { useMemo } from "react";
import { Play } from "lucide-react";
import {
  getNextTopic,
  getPrevTopic,
  isAtFirstTopicOverall,
  isNextTopicLocked,
  usePreparationStore,
} from "@/components/features/preparation/store/usePreparationDataStore";
import { usePaywallsStore } from "@/components/features/PayWalls/usePaywallsStore";
import { highlightTextUtil } from "@/utils/text/highlightTextUtil";
import { limitChars } from "@clearcut/utils/text-limit";
import Text from "@clearcut/ui/text";
import { useTranslations } from "next-intl";
import { useMiniTestAvailability } from "@/components/features/preparation/hooks/useMiniTestAvailability";
import { useAddPaper } from "@/components/features/preparation/hooks/useAddPaper";
import { courseLanguageToLocale, toContentLocale } from "@/utils/text/contentLocale";
import { getLocalizedName } from "@/components/features/preparation/util/getLocalizedName";
import { useSectionNoContent } from "@/components/features/preparation/hooks/useSectionNoContent";
import { PREP_TOUR } from "@/components/features/preparation/components/startGuideIds";
import { TOUR_LOADING } from "@/components/features/tour/tourTargets";

// `px: 2` was Joy `sx` shorthand (2 x Joy's 8px spacing unit = 16px inline
// padding). The shared Button's sx supports paddingX/paddingY but not Joy's `px`,
// which would be dropped as an unknown inline-style key. Converted explicitly.
const pillButtonSx = {
  borderRadius: "999px",
  paddingX: "16px",
};

export type ParsedPaperName = Record<string, { name: string }>;

type BottomBarProps = {
  /** V2's phone tweak: Previous shows only its icon on mobile (no "Prev"). Default keeps V1. */
  iconOnlyPrev?: boolean;
  /** V2's phone tweak: play icon inside the Topic Test button. Default keeps V1. */
  testButtonIcon?: boolean;
};

export default function BottomBar({
  iconOnlyPrev = false,
  testButtonIcon = false,
}: BottomBarProps = {}) {
  const isMobile = useIsMobile();
  const { open } = usePreparationModalStore();
  const { goToNextTopic, goToPrevTopic } = usePreparationStore();
  const nextTopic = usePreparationStore(getNextTopic);
  const prevTopic = usePreparationStore(getPrevTopic);
  const nextTopicLocked = usePreparationStore(isNextTopicLocked);
  const isFirstTopicOverall = usePreparationStore(isAtFirstTopicOverall);
  const { open: openPaywall } = usePaywallsStore();
  // A section with no topics has nothing to go back to, test or move on from (see TopicComingSoon).
  const noContent = useSectionNoContent();
  const changeP = useTranslations("modals.changePaper");
  const addP = useTranslations("modals.addPaper");
  const actions = useTranslations("actions");
  const t = useTranslations("modals");

  const { selectedPaperId, papers, selectPaper, loading, selectedTopic, course } =
    usePreparationStore();
  // The course's own content language, not the site's UI locale — see
  // courseLanguageToLocale()'s docblock.
  const contentLocale = courseLanguageToLocale(course?.language);

  const { canAddPaper, openAddPaper } = useAddPaper();

  // Only the single-paper case earns a slot in the bar. Once a second paper
  // exists the bar already carries the "Current Paper" switcher, and showing
  // both pills side by side crowded it — from two papers on, adding lives
  // inside that switcher's modal instead.
  const showAddPaperInBar = canAddPaper && papers.length === 1;

  const { status: testStatus } = useMiniTestAvailability(
    selectedTopic?.id,
    course?.group_code,
  );

  // While the count loads the button's slot is reserved (invisible) so the bar
  // does not jump; a topic with no questions removes it entirely.
  const showTopicTestButton = testStatus !== "none";
  const testLoading = testStatus === "loading";

  const currentPaper = useMemo(() => {
    return papers.find((p) => p.id === selectedPaperId);
  }, [selectedPaperId, papers]);

  const parsedName = useMemo<ParsedPaperName>(() => {
    if (!currentPaper?.name) return {};

    if (typeof currentPaper.name === "object") {
      return currentPaper.name as ParsedPaperName;
    }

    try {
      return JSON.parse(currentPaper.name) as ParsedPaperName;
    } catch {
      return {};
    }
  }, [currentPaper?.name]);

  const localizedName = parsedName[toContentLocale(contentLocale)]?.name ?? currentPaper?.name ?? "";
  const prevTopicName = prevTopic ? getLocalizedName(prevTopic, contentLocale) : "";
  const nextTopicName = nextTopic ? getLocalizedName(nextTopic, contentLocale) : "";

  // 🦴 Skeleton UI instead of null
  if (loading || !currentPaper) {
    return (
      <div {...TOUR_LOADING} className="h-[72px] max-w-[1002px] w-full flex items-center overflow-hidden  px-4 py-3 bg-white">
        <div className="flex items-center justify-between w-full">
          {/* Left block */}

          <div className="hidden 2md:flex items-center gap-3 bg-[var(--color-primary-subtle)] rounded-md px-4 py-2">
            <Skeleton
              variant="text"
              width={220}
              height={28} borderRadius={6}
            />
            <Skeleton variant="circular" width={32} height={32} />
          </div>

          {/* Center controls */}
          <div className="flex items-center gap-4">
            <Skeleton variant="circular" width={32} height={32} />
            <div className="flex flex-col gap-1">
              <Skeleton variant="text" width={80} />
              <Skeleton variant="text" width={100} />
            </div>
          </div>

          {/* Mini test button */}
          <Skeleton
            variant="rectangular"
            width={160}
            height={40} borderRadius={999}
          />

          {/* Right controls */}
          <div className="flex items-center gap-4">
            <div className="flex flex-col gap-1">
              <Skeleton variant="text" width={80} />
              <Skeleton variant="text" width={100} />
            </div>
            <Skeleton variant="circular" width={32} height={32} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-h-[72px] max-w-[1002px] md:rounded-xl w-full flex items-center px-4 py-2 md:border md:border-brand bg-white">
      <div className="flex items-center justify-between w-full">
        {papers.length > 1 && (
          <div className="hidden 2md:flex items-center gap-3 bg-[var(--color-primary-subtle)] rounded-md px-4 py-3">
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
              sx={pillButtonSx}
              onClick={() => open("change-paper")}
            >
              <div className="flex items-center gap-2">
                <span className="body-small !font-semibold hidden lg:block">
                  {changeP("title")}
                </span>
                <CircleIcon size={20} color="#0083ff" />
              </div>
            </Button>
          </div>
        )}

        {showAddPaperInBar && (
          <div className="hidden 2md:flex items-center gap-3 bg-[var(--color-primary-subtle)] rounded-md px-4 py-3">
            <Button
              size="sm"
              variant="outlined"
              sx={pillButtonSx}
              onClick={openAddPaper}
            >
              <div className="flex items-center gap-2">
                <span className="body-small !font-semibold">
                  {addP("title")}
                </span>
              </div>
            </Button>
          </div>
        )}

        {/* <div className="w-2 bg-gray-300"></div> */}

        {!isFirstTopicOverall && !noContent && (
          <div className="flex flex-col items-center h-full">
            <div>
              <Button
                onClick={goToPrevTopic}
                sx={{ padding: "0px 12px 0px 10px", borderRadius: "50px" }}
                variant="soft"
                size="sm"
                color="gray"
              >
                <div className="flex items-center gap-1.5">
                  <ChevronIcon type="double" variant="left" color="black" />
                  {!iconOnlyPrev && (
                    <span className="body-small !font-semibold block md:hidden">
                      Prev
                    </span>
                  )}
                  <span className="body-small !font-semibold hidden md:block">
                    {actions("previous_topic")}
                  </span>
                </div>
              </Button>
            </div>
            <h6 className="body-medium truncate hidden md:block w-12 xs:w-auto md:w-12 1xl:w-auto !font-normal text-surface-gray-normal">
              {prevTopic ? limitChars(prevTopicName, 17) : ""}
            </h6>
          </div>
        )}

        {showTopicTestButton && !noContent && (
          <div
            data-tour={PREP_TOUR.startTest}
            aria-hidden={testLoading || undefined}
            className={`max-w-[200px] w-full ${testLoading ? "invisible pointer-events-none" : ""}`}
          >
            <Button
              onClick={() => open("mini-test", {}, true)}
              disabled={testLoading}
              size={isMobile ? "md" : "lg"}
              sx={{
                borderRadius: "50px",
              }}
              fullWidth
            >
              {testButtonIcon ? (
                <span className="flex items-center gap-1.5">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white text-brand">
                    <Play size={12} fill="currentColor" />
                  </span>
                  <p>{t("miniTest.buttons.start_topic_test")}</p>
                </span>
              ) : (
                <p>{t("miniTest.buttons.start_topic_test")}</p>
              )}
            </Button>
          </div>
        )}

        {!noContent && (
        <div className="flex items-center flex-col">
          <div data-tour={nextTopicLocked ? undefined : PREP_TOUR.nextTopic}>
            {nextTopicLocked ? (
              // Same "Unlock" pill design as the locked chapter card in
              // Sidebar.tsx — keeps the paywall trigger visually consistent
              // wherever it appears.
              <CounterCard
                width="w-[100px]"
                height="h-8"
                borderColor="border-[#0083ff] border-2"
                onClick={() => {
                  if (course?.exam) {
                    openPaywall(
                      "topic-locked-modal",
                      course.exam,
                      "next_button_clicked",
                      course,
                    );
                  }
                }}
                value={
                  <div className="flex items-center gap-2 cursor-pointer">
                    <Text
                      as="p"
                      variant="body-medium"
                      weight="normal"
                      color="primary-normal"
                    >
                      {actions("unlock")}
                    </Text>
                    <LockIcon size={20} color="#0083ff" />
                  </div>
                }
              />
            ) : (
              <Button
                sx={{ padding: "6px 12px 5px 12px", borderRadius: "50px" }}
                onClick={goToNextTopic}
                variant="soft"
                size="sm"
                color="gray"
              >
                <div className="flex items-center gap-1.5">
                  <span className="body-small !font-semibold block md:hidden">
                    Next
                  </span>
                  <span className="body-small !font-semibold hidden md:block">
                    {actions("next_topic")}
                  </span>
                  <ChevronIcon variant="right" type="double" color="black" />
                </div>
              </Button>
            )}
          </div>
          <h6 className="body-medium hidden md:block  truncate w-12 xs:w-auto md:w-12 1xl:w-auto !font-normal text-surface-gray-normal">
            {nextTopicLocked ? "" : nextTopic ? limitChars(nextTopicName, 17) : ""}
          </h6>
        </div>
        )}
      </div>
    </div>
  );
}
