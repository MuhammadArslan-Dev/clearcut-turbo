"use client";

import { AnimatePresence, cancelFrame, frame, motion, useReducedMotion } from "framer-motion";
import { PREP_TOUR } from "@/components/features/preparation/components/startGuideIds";
import React, { useEffect, useMemo, useRef, useCallback, useState } from "react";

import { usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { logger } from "@/lib/sentry/sentry-logger";
import { ApiError, isNetworkFailure } from "@/lib/api/api-error";

import TopicListCard from "@/components/ui/cards/preparation/topic-card/topic-list-card";
import TopicListCardSkeleton from "@/components/ui/cards/preparation/topic-card/topic-list-card-skeleton";
import SectionHeaderCard from "@/components/ui/cards/preparation/chapter-list/SectionHeaderCard";
import { Card } from "@clearcut/ui/card";
import ProgressBar from "@/components/ui/ProgressBar";

import SectionsTab from "@/components/features/preparation/components/SectionsTab";
import PaperSwitch from "@/components/features/preparation/components/PaperSwitch";
import AreaTab from "@/components/features/preparation/components/AreaTab";
import BottomPageSwitchReveal from "@/components/features/preparation/components/BottomPageSwitchReveal";

import {
  ChevronIcon,
  CircleTickIcon,
  FireIcon,
  LockIcon,
  PenIcon,
  StarBadge,
  VideoCamIcon,
} from "@/components/ui/icons";

import { useFlowNavigation } from "@/hooks/navigation/useFlowNavigation";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useTopbarScrollHide } from "@/hooks/useTopbarScrollHide";
import { useSearchParams } from "next/navigation";

import { usePreparationStore, flattenTopics } from "@/components/features/preparation/store/usePreparationDataStore";
import { useChapterData } from "@/components/features/preparation/hooks/useChapterData";
import { useSlowLoad } from "@/hooks/useSlowLoad";
import SlowLoadNotice from "@/components/ui/SlowLoadNotice";

import { Chapter, Topic } from "@/components/features/preparation/types/types";

import {
  getChapterProgress,
  getOverallChapterProgress,
  isTopicCompleted,
} from "@/components/features/preparation/util/progressTracker";
import { getLocalizedName } from "@/components/features/preparation/util/getLocalizedName";
import { courseLanguageToLocale } from "@/utils/text/contentLocale";

import { Skeleton } from "@/components/ui/skeleton";
import Text from "@clearcut/ui/text";
import { ListIcon } from "@/components/ui/icons";
import {
  bottomReveal,
  useTopbarVisibilityStore,
} from "@/store/dashboard/useTopbarVisibilityStore";
import { setResumeState } from "@/lib/dashboard/userInteractions";
import { patchCoursePosition, refreshCourseViews } from "@/lib/preparation/courseSync";
import { useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import CDivider from "@/components/ui/CDivider";
import { trackEvent } from "@/lib/analytics/browser";
import PieChartIcon from "@/components/ui/icons/pie-chart-icon";
import { usePreparationModalStore } from "@/components/features/preparation/store/usePreparationModalStore";
import { limitChars } from "@clearcut/utils/text-limit";
import { toLower } from "@clearcut/utils/text-format";
import clsx from "clsx";
import CounterCard from "@/components/ui/cards/CounterCard";
import {
  PaywallSource,
  usePaywallsStore,
} from "@/components/features/PayWalls/usePaywallsStore";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";
import PaywallFloatingWidget from "@/components/features/PayWalls/PaywallFloatingWidget";
import AppDownloadWidget from "@/components/features/PayWalls/AppDownloadWidget";
import { useRouter } from "@/i18n/navigation";

// Safe upper bound for the scroll-hide offset — Topbar clamps this against
// its own measured title-row height, so this just needs to comfortably
// cover it across locales/screen sizes.
const TOPBAR_MAX_HIDE_OFFSET = 150;

export default function Sidebar() {
  const pathname = usePathname();
  const t = useTranslations();
  const flow = useFlowNavigation();
  const isMobile = useIsMobile();
  // Sub-topics slide open/closed; people who ask the OS for less motion get the instant version.
  const reduceMotion = useReducedMotion();
  const subTopicsTransition = reduceMotion
    ? { duration: 0 }
    : { height: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const }, opacity: { duration: 0.2 } };
  // Bottom switch more than half revealed → Index button shows only its icon.
  const indexCompact = useTopbarVisibilityStore((st) => bottomReveal(st) > 0.5);
  const [expandedTopics, setExpandedTopics] = React.useState<
    Record<number, boolean>
  >({});
  const router = useRouter();
  const { open } = usePreparationModalStore();
  const { open: openPaywall } = usePaywallsStore();
  const { course: courseData } = useGetCurrentCourseStore();

  const topicContainerRef = useRef<HTMLDivElement | null>(null);
  const activeTopicRef = useRef<HTMLDivElement | null>(null);

  const {
    selectedSectionId,
    chapters,
    course,
    setChapters,
    setChapter,
    setTopic,
    selectArea,
    selectedTopic,
    selectedPaperId,
    progressByTopicId,
    progressLoadedFor,
    selectedChapter,
    sectionsByPaperId,
    selectedArea,
    selectedSection,
    requestTourReplay,
  } = usePreparationStore();
  // The course's own content language, not the site's UI locale — see
  // courseLanguageToLocale()'s docblock.
  const contentLocale = courseLanguageToLocale(course?.language);

  // Fetch chapters for selected section
  const { syllabus } = useChapterData(selectedSectionId);
  const searchParams = useSearchParams();

  // Chapter list still empty after 10 s: "Taking longer than usual" + Try
  // again (CC-152). The list waits on two queries in a chain (syllabus →
  // chapters), so Try again refetches whichever of them is on screen.
  const { slow: chaptersSlow, retry: retryChapters } = useSlowLoad(!chapters, "preparation", [
    ["preparation"],
    ["chapter"],
  ]);
  const urlParamsApplied = useRef(false);
  // The destination the page was OPENED with (Target "Today's plan", a shared link, a refresh). Read at
  // first render, before any effect: the page's own URL sync rewrites section/chapter/topic from the
  // store, so reading the live URL later saw the resume position, not the requested one (phase 109).
  // Captured in an EFFECT, never during render: on a client-side navigation (Target → Learn) the first
  // render runs before the browser URL has switched (window.location and useSearchParams still hold the
  // OLD page's query), but by the time effects run the new URL is in place. Declared before every other
  // effect here, and child effects run before the page's own URL sync, so the page has not rewritten it.
  const openedRef = useRef<{ section: string | null; chapter: string | null; topic: string | null } | null>(null);
  useEffect(() => {
    if (openedRef.current) return;
    const p = new URLSearchParams(window.location.search);
    openedRef.current = { section: p.get("section"), chapter: p.get("chapter"), topic: p.get("topic") };
  }, []);

  // Sync fetched syllabus into store; on first load apply URL chapter/topic params
  useEffect(() => {
    if (!syllabus?.chapters?.length) return;
    let state = syllabus.state;
    // A linked chapter that sits under ANOTHER area tab than the one showing (CTET Social Science: Geography /
    // Civics / History / Economics): the tab must move to it, or the "first chapter of the filtered list" rule
    // below swaps the linked chapter for the first one of the visible tab.
    let linkedAreaMove: { area: NonNullable<typeof selectedArea>; chapter: Chapter; topicId?: number } | null = null;
    const openedWith = openedRef.current;
    if (!urlParamsApplied.current && openedWith && (openedWith.chapter || openedWith.topic)) {
      // Apply only to the section the link points at. The first syllabus to arrive can be the resume
      // section's; consuming the link there lost the chapter/topic (opened Section 1 → Chapter 1).
      const sectionOk = !openedWith.section || Number(openedWith.section) === selectedSectionId;
      const chapterOf = openedWith.chapter
        ? syllabus.chapters.find((c) => c.id === Number(openedWith.chapter))
        : openedWith.topic
          ? syllabus.chapters.find((c) => flattenTopics(c.topics).some((tp) => tp.id === Number(openedWith.topic)))
          : undefined;
      if (sectionOk && chapterOf?.locked) {
        // A link / widget must not open locked content (phase 111): show the unlock sheet and keep the
        // normal position instead. The server refuses the content too — this is the matching screen.
        urlParamsApplied.current = true;
        openPaywall("topic-locked-modal", course?.exam!, "topic_card_clicked", course);
      } else if (sectionOk && chapterOf) {
        state = {
          ...syllabus.state,
          chapter_id: String(chapterOf.id),
          ...(openedWith.topic && { topic_id: Number(openedWith.topic) }),
        };
        urlParamsApplied.current = true;
        const sectionAreas = selectedSection?.areas?.areas ?? [];
        const linkedArea = chapterOf.area ? sectionAreas.find((a) => a.name === chapterOf.area) : undefined;
        const shownAreaId = selectedArea?.id ?? sectionAreas[0]?.id;
        if (linkedArea && linkedArea.id !== shownAreaId) {
          linkedAreaMove = { area: linkedArea, chapter: chapterOf, topicId: openedWith.topic ? Number(openedWith.topic) : undefined };
        }
      }
    }
    setChapters(syllabus.chapters, state);
    if (linkedAreaMove) {
      // selectArea clears the chapter/topic, so pick the linked ones again right after it.
      selectArea(linkedAreaMove.area);
      setChapter(linkedAreaMove.chapter);
      const linkedTopic = linkedAreaMove.topicId
        ? flattenTopics(linkedAreaMove.chapter.topics).find((tp) => tp.id === linkedAreaMove!.topicId)
        : undefined;
      if (linkedTopic) setTopic(linkedTopic);
    }
  }, [syllabus]);

  // Reset scroll on section change
  useEffect(() => {
    if (topicContainerRef.current) {
      topicContainerRef.current.scrollTop = 0;
    }
  }, [selectedPaperId]);

  // Mobile-only: hide the Topbar's title row 1:1 with how far the user has
  // scrolled the chapter list (see useTopbarScrollHide) — Topbar clamps
  // this against its own measured height, so this just needs to be a safe
  // upper bound. Writes the store directly, so scrolling never re-renders
  // this Sidebar; the Topbar is shown again once we leave this screen/view.
  useTopbarScrollHide(topicContainerRef, isMobile, TOPBAR_MAX_HIDE_OFFSET);

  // Auto-scroll active topic into view
  useEffect(() => {
    if (!topicContainerRef.current || !activeTopicRef.current) return;

    const container = topicContainerRef.current;
    const active = activeTopicRef.current;

    const containerRect = container.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();

    const currentScroll = container.scrollTop;

    const offset =
      activeRect.top -
      containerRect.top -
      containerRect.height / 2 +
      activeRect.height / 2;

    container.scrollTo({
      top: currentScroll + offset,
      behavior: "smooth",
    });
  }, [selectedTopic]);

  // Filter chapters by selected area (if section has areas). A chapter whose `area` is empty in the data
  // (CTET Paper 2 Social Science: the 6 Geography chapters came through with area = NULL, so the Geography
  // tab showed "0/0 Chapters") belongs to the section's FIRST area instead of being dropped from every tab.
  const firstAreaId = selectedSection?.areas?.areas?.[0]?.id;
  const filteredChapters = useMemo(() => {
    if (!chapters) return undefined;
    if (!selectedArea) return chapters;
    const isFirstArea = selectedArea.id === firstAreaId;
    return chapters.filter((c) => (c.area ? c.area === selectedArea.name : isFirstArea));
  }, [chapters, selectedArea, firstAreaId]);

  // Auto-select first chapter of filtered list when area changes
  useEffect(() => {
    if (!filteredChapters?.length) return;
    if (selectedChapter && filteredChapters.some((c) => c.id === selectedChapter.id)) return;
    setChapter(filteredChapters[0]);
  }, [filteredChapters]);

  // Build chapters lookup map (scoped to visible filtered chapters)
  const chaptersById = useMemo(() => {
    const map: Record<number, Chapter> = {};
    (filteredChapters ?? []).forEach((chapter) => {
      map[chapter.id] = chapter;
    });
    return map;
  }, [filteredChapters]);

  // "Start here" (CC-79): the first free chapter/topic of this subject. The
  // badge only shows once this course's progress has loaded and nothing has
  // been opened yet; StartGuide's tour points at the same two elements.
  const firstFreeChapter = useMemo(
    () => filteredChapters?.find((c) => !c.locked),
    [filteredChapters],
  );
  const firstFreeTopicId = firstFreeChapter?.topics?.[0]?.id;
  const showStartHere =
    !!course?.group_code &&
    progressLoadedFor === course.group_code &&
    Object.keys(progressByTopicId).length === 0;

  // Overall progress
  const { completedChapters, totalChapters } = useMemo(() => {
    return getOverallChapterProgress(chaptersById, progressByTopicId);
  }, [chaptersById, progressByTopicId]);

  // Handlers (stabilized)
  const handleTopicChange = useCallback(
    (chapter: Chapter, topic: Topic) => {
      setChapter(chapter);
      setTopic(topic);

      // Mobile topic view is a real history layer (swipe-back closes it), but
      // opened through the flow hook so ChapterDetailHeader's back button can
      // pop it instead of pushing a duplicate list entry.
      if (isMobile) {
        flow.pushQuery({ topic: true });
      }
    },
    [isMobile, flow, setChapter, setTopic],
  );

  // Hydrating into a section fires this 2-3+ times in quick succession
  // (chapters set -> chapter/topic auto-selected -> URL params applied),
  // each a genuine state change, spaced out by whatever the chapters fetch
  // takes — often well past any reasonable debounce window on a slow
  // connection. Skip entirely (no timer, no request) until chapters AND a
  // topic both exist for the first time on this mount; only once hydration
  // has actually produced a real selection do we start persisting it, and
  // debounce from then on for genuine subsequent changes (user picks a
  // different topic, etc). The local UI sync below stays untouched.
  const hasSettledOnce = useRef(false);
  const queryClient = useQueryClient();
  const routeCourseId = useParams()?.courseId as string | undefined;
  // The position still waiting for its (debounced) save — flushed when the page is left.
  const pendingSave = useRef<{
    payload: Parameters<typeof setResumeState>[0];
    groupCode: string;
  } | null>(null);
  useEffect(() => {
    if (!hasSettledOnce.current) {
      if (!chapters?.length || !selectedTopic) return;
      hasSettledOnce.current = true;
    }
    // No topic yet (e.g. right after a paper switch, until its chapters arrive): there is
    // no position to save — the backend requires a topic, and a null one is a 422.
    if (!selectedTopic || !course?.group_code) return;
    // Opened with a destination in another section (Target "Today's plan"): until the page has moved
    // there, the store still holds the PREVIOUS visit's selection. Saving / patching that would write
    // the old position into the syllabus cache, which re-hydrates the page back onto it (phase 109).
    const opened = openedRef.current;
    if (opened?.section && Number(opened.section) !== selectedSectionId) return;

    const payload = {
      course_id: String(course.group_code),
      paper_id: selectedPaperId != null ? String(selectedPaperId) : null,
      section_id: selectedSectionId != null ? String(selectedSectionId) : null,
      chapter_id: selectedChapter?.id != null ? String(selectedChapter.id) : null,
      topic_id: selectedTopic.id ?? null,
    };
    const groupCode = String(course.group_code);
    pendingSave.current = { payload, groupCode };

    // The selection is the truth the moment it is made: every cached copy of the saved
    // position (syllabus, chapters, Learn resume bar) follows it NOW, not after the
    // request — so reopening the course never restores (and re-saves) an older position.
    patchCoursePosition(queryClient, {
      groupCode,
      routeCourseId,
      paperId: selectedPaperId,
      sectionId: selectedSectionId,
      chapterId: selectedChapter?.id,
      topicId: selectedTopic.id,
    });

    // Cancel the in-flight/pending call from the previous selection —
    // without this, a fast follow-up selection (e.g. topic auto-settling
    // right after chapter selection) leaves the earlier request racing the
    // new one, and it eventually fails as "unreachable" (or, worse, could
    // land after the newer one and overwrite it with stale data).
    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
      // Fire-and-forget: a dead/slow backend must not reject unhandled and
      // take the whole preparation page down with it. Swallowed for the UI.
      // An aborted request (superseded or unmounted) isn't a real failure,
      // so it's not reported the same way.
      //
      // A network-level failure (isNetworkFailure — offline, DNS blip,
      // connection reset) is kept as a breadcrumb rather than its own
      // reported error: this already retries up to 4 times over ~6s
      // (setResumeState's retryOptions), and the volume of these came
      // overwhelmingly from mobile/in-app-browser environments (Facebook,
      // Instagram, Chrome Mobile WebView — Sentry CLEARCUTOFF-NEXTJS-APP-74,
      // 173 events/94 users) where a transient blip on a background sync
      // isn't actionable — the same non-actionable-network-blip reasoning
      // useStreakTracker.ts already applies to its own background flush.
      // A genuine backend failure (4xx/5xx) is still reported as an error.
      setResumeState(payload, controller.signal)
        .then(() => {
          if (pendingSave.current?.payload === payload) pendingSave.current = null;
          // The server holds it now: the card's paper, its meter and the resume bar's
          // names are derived from it.
          refreshCourseViews(queryClient, groupCode);
        })
        .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;

        if (isNetworkFailure(err)) {
          logger.breadcrumb("Resume-state sync hit a network blip", {
            tags: { type: "background_sync", module: "preparation-sidebar" },
            extra: { action: "setResumeState", courseId: course?.group_code },
          });
          return;
        }

        logger.error(err, {
          tags: { type: "background_sync", module: "preparation-sidebar" },
          extra: {
            action: "setResumeState",
            courseId: course?.group_code,
            ...(err instanceof ApiError ? err.toContext() : {}),
          },
        });
      });
    }, 500);

    return () => {
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [
    course?.group_code,
    selectedPaperId,
    selectedSectionId,
    selectedChapter?.id,
    selectedTopic?.id,
    chapters,
  ]);

  // Leaving the page (route change, tab close) inside the 500 ms debounce used to drop the
  // last position: the cleanup above aborts the pending save. Flush whatever is still
  // pending, in a request that outlives the page.
  useEffect(() => {
    const flush = () => {
      const pending = pendingSave.current;
      if (!pending) return;
      pendingSave.current = null;
      setResumeState(pending.payload, undefined, { keepalive: true })
        .then(() => refreshCourseViews(queryClient, pending.groupCode))
        .catch(() => {});
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [queryClient]);

  useEffect(() => {
    if (!selectedTopic || !chapters) return;

    // find parent topic that owns this child
    for (const chapter of chapters) {
      for (const topic of chapter.topics) {
        if (topic.children?.some((c) => c.id === selectedTopic.id)) {
          setExpandedTopics({ [topic.id]: true });
          return;
        }
      }
    }
  }, [selectedTopic, chapters]);

  const toggleTopic = (topicId: number) => {
    // Another list closing ABOVE the tapped card used to slide the card (and the page) up, even off
    // the screen. For the length of the animation, keep the tapped card at the same place on screen
    // by scrolling the list by exactly how far the card would have moved.
    const nav = topicContainerRef.current;
    const card = nav?.querySelector<HTMLElement>(`[data-topic-id="${topicId}"]`);
    if (nav && card) {
      const startTop = card.getBoundingClientRect().top;
      // The window starts at the FIRST frame after the tap, not at the tap: on a slow phone the render of
      // the new list can block the thread for half a second, and a clock started at the tap had already
      // run out by then, so the card was never held in place.
      let startedAt = 0;
      // Runs in framer-motion's own frame loop AFTER it has written this frame's list height
      // (postRender), so the correction and the height change reach the screen together. A plain
      // requestAnimationFrame ran one frame behind and let the card dip by a whole frame of motion.
      const pin = () => {
        const now = performance.now();
        if (!startedAt) startedAt = now;
        if (!card.isConnected || now - startedAt > 450) {
          cancelFrame(pin);
          return;
        }
        nav.scrollTop += card.getBoundingClientRect().top - startTop;
      };
      frame.postRender(pin, true);
    }
    setExpandedTopics((prev) => {
      const isCurrentlyOpen = prev[topicId];

      // Close all, then open only this one (or close if already open)
      return isCurrentlyOpen
        ? {} // close all if clicking same open one
        : { [topicId]: true }; // open only this one
    });
  };

  const sections = selectedPaperId
    ? (sectionsByPaperId[selectedPaperId] ?? [])
    : [];
  const fromSection = sections.find((s) => s.id === selectedSectionId);

  // Reward animation is a nudge for free/trial users to upgrade — once the
  // course is purchased ("active"), it has served its purpose and stays hidden.
  const isFreeUser = course?.status !== "active";

  return (
    <aside className=" relative flex h-full w-full md:w-[var(--preparation-sidebar-width)] flex-col overflow-hidden md:p-2">
      <div className="h-full bg-[var(--background-gray-subtle)] md:bg-white shadow-sm md:space-y-4 overflow-hidden  md:rounded-md">
        {/* Progress summary */}
        <div
          className="absolute space-y-2 z-50 w-full bottom-0 left-1/2 -translate-x-1/2 pb-[calc(var(--safe-area-bottom)+12px)] md:pb-[var(--safe-area-bottom)]"
        >
          <div className="flex justify-center items-center gap-2 w-full">
            {/* Course/Test Series switch — lives in Topbar's title row, which
                hides on scroll-down (see the effect above). Mirrored here so
                it's still reachable while scrolled, growing in exact sync
                with how much the top one has hidden instead of a separate
                fixed-duration animation. */}
            <BottomPageSwitchReveal />

            <motion.button
              type="button"
              onClick={() => open("chapter-index", {}, true)}
              aria-label={t("common.index")}
              // "Index" text while the bottom Target / Course / Tests switch is hidden;
              // once it slides in (scroll), the button shrinks to the list icon (user, 2026-11-11).
              initial={false}
              animate={{ width: indexCompact ? 36 : 115 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              className="h-9 shrink-0 flex items-center justify-center overflow-hidden rounded-sm cursor-pointer bg-[#243547] text-white"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {indexCompact ? (
                  <motion.span
                    key="icon"
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    transition={{ duration: 0.18 }}
                    className="flex"
                  >
                    <ListIcon variant="lines" size={18} color="currentColor" aria-hidden="true" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="text"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="whitespace-nowrap heading-small !font-semibold text-white"
                  >
                    {t("common.index")}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
          <PaywallFloatingWidget />
        </div>

        {/* Topics list */}
        <nav
          ref={topicContainerRef}
          className="h-full md:h-[calc(100%-10px)] flex-1 py-4 pb-44 overflow-y-auto [overflow-anchor:none]"
        >
          {/* Tapping the summary did nothing (CC-83); it now opens the
              chapter index, same as the Index button. */}
          <button
            type="button"
            onClick={() => open("chapter-index", {}, true)}
            className="px-3 lg:px-0 flex justify-center w-full cursor-pointer"
          >
            <Card borderRadius="8px" width={"315px"} padding={0}>
              <div className="bg-white px-4 py-3 space-y-2 rounded-md">
                <div className="flex justify-center gap-4">
                  {/* Marks this subject carries in the exam. This was a
                      hardcoded "30/150" for every subject; hidden when the
                      backend doesn't send the number. */}
                  {fromSection?.total_marks != null && (
                    <ProgressBlock
                      title={t("common.examMarks", { marks: fromSection.total_marks })}
                      icon={
                        <PieChartIcon size={24} color="var(--icon-gray-muted)" />
                      }
                    />
                  )}

                  {/* Chapters — no "0/0" while the list is still loading */}
                  <ProgressBlock
                    title={
                      chapters
                        ? `${completedChapters}/${totalChapters} ${t("common.chapters")}`
                        : "–"
                    }
                    icon={
                      <FireIcon
                        variant="outline"
                        color="var(--icon-gray-muted)"
                      />
                    }
                  />
                </div>

                <ProgressBar
                  showLabel={false}
                  completed={Number(completedChapters)}
                  total={Number(totalChapters)}
                />
              </div>
            </Card>
          </button>
          {/* Replays the page tours (StartGuide). */}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={requestTourReplay}
              className="body-small text-surface-gray-muted underline underline-offset-4 py-1 px-3 cursor-pointer"
            >
              {t("startGuide.replay")}
            </button>
          </div>
         <div>
           <AreaTab />
         </div>

          {!chapters && chaptersSlow && (
            <div className="px-4 pb-3">
              <SlowLoadNotice onRetry={retryChapters} />
            </div>
          )}
          {!chapters && <TopicListSkeleton />}

          {filteredChapters?.map((chapter, chapterIndex) => {
            const chapterProgress = getChapterProgress(
              chapter.id,
              chaptersById,
              progressByTopicId,
            );
            const chapterName = getLocalizedName(chapter, contentLocale);

            return (
              <React.Fragment key={chapter.id}>
                <div className="h-0.5 my-4 bg-[var(--border-gray-muted)] w-full"></div>
                <div className={clsx("flex flex-col gap-3")}>
                  <div
                    data-tour={chapter.id === firstFreeChapter?.id ? PREP_TOUR.freeChapter : undefined}
                    className="sticky -top-4 z-10 bg-white"
                  >
                    <SectionHeaderCard
                      onClick={() =>
                        chapter?.locked
                          ? openPaywall(
                            "topic-locked-modal",
                            course?.exam!,
                            "topic_card_clicked",
                            course,
                          )
                          : {}
                      }
                      trailingIcon={
                        chapter?.locked ? (
                          <CounterCard
                            width="w-[100px]"
                            height="h-8"
                            borderColor="border-[#0083ff] border-2"
                            value={
                              <div className="flex items-center gap-2">
                                {" "}
                                <Text
                                  as="p"
                                  variant="body-medium"
                                  weight="normal"
                                  color="primary-normal"
                                >
                                  Unlock
                                </Text>
                                <LockIcon size={20} color="#0083ff" />
                              </div>
                            }
                          />
                        ) : (
                          // Doesn't look good on the chapter card — reward icon stays on
                          // free-trial topic rows only (below).
                          // isFreeUser &&
                          // selectedChapter?.id === chapter.id && (
                          //   <DotLottieReact
                          //     style={{ width: 40, height: 40 }}
                          //     src="/lotifiles/current-chapter.lottie"
                          //     loop
                          //     autoplay
                          //   />
                          // )
                          undefined
                        )
                      }
                      breadcrumb={
                        <div className="flex items-center gap-1">
                          <Text
                            // as="p"
                            variant="body-medium"
                            weight="normal"
                            className="!font-normal text-surface-gray-muted"
                          >
                            {t("common.chapter")} {chapterIndex + 1}
                          </Text>
                          <Text
                            // as="p"
                            variant="body-small"
                            weight="normal"
                            className="!font-normal text-surface-gray-muted"
                          >
                            • {chapterProgress.completedTopics} /
                            {chapterProgress.totalTopics}{" "}
                            {toLower(t("course.courseStatus.completed"))}
                          </Text>
                        </div>
                      }
                      title={chapterName}
                      cursor="cursor-pointer"
                      titleClassName="heading-medium !font-semibold text-surface-gray-normal"
                      breadcrumbClassName="body-medium !font-normal text-surface-gray-muted"
                      radiusClassName="rounded-none"
                      bgClassName={
                        selectedChapter?.id === chapter.id
                          ? "bg-brand/12"
                          : "bg-white lg:!bg-[var(--background-gray-subtle)]"
                      }
                      containerClassName="px-4 py-3 "
                    />
                  </div>

                  <div className="px-3 space-y-2">
                    {chapter.topics.map((topic, topicIndex) => {
                      const isActive = selectedTopic?.id === topic.id;
                      const topicProgress = progressByTopicId[topic.id];
                      const completed = isTopicCompleted(topicProgress);

                      const hasChildren = topic.children.length > 0;
                      const isExpanded = expandedTopics[topic.id];
                      const topicName = getLocalizedName(topic, contentLocale);

                      return (
                        <div key={topic.id}>
                          {/* 🔹 Parent Topic Card */}
                          <div
                            ref={isActive ? activeTopicRef : null}
                            data-topic-id={topic.id}
                            data-tour={topic.id === firstFreeTopicId ? PREP_TOUR.firstTopic : undefined}
                            className={topic.id === firstFreeTopicId ? "relative" : undefined}
                          >
                            {showStartHere && topic.id === firstFreeTopicId && (
                              <span className="pointer-events-none absolute -top-2.5 left-12 z-[1] rounded-full bg-brand px-2 py-0.5 body-xsmall !font-semibold text-white animate-pulse">
                                {t("startGuide.badge")}
                              </span>
                            )}
                            <TopicListCard
                              cardBgColor="!px-0"
                              showReward={isFreeUser && !chapter?.locked}
                              badge={
                                <div className="flex gap-2">
                                  <Text as="p" className="whitespace-nowrap">
                                    {hasChildren
                                      ? `(${topic.children.length} sub-topics)`
                                      : ""}
                                  </Text>
                                  {hasChildren ? (
                                    <ChevronIcon
                                      variant={isExpanded ? "up" : "down"}
                                      color="#192839"
                                      size={20}
                                    />
                                  ) : (
                                    <div className="flex items-center gap-1">
                                      <StarBadge size={20} />
                                      <Text
                                        as="p"
                                        variant="body-small"
                                        weight="bold"
                                        className="whitespace-nowrap !text-[#00a251]"
                                      >
                                        {topic.difficulty_level || "Easy"}
                                      </Text>
                                    </div>
                                  )}
                                </div>
                              }
                              isActive={isActive}
                              titleClassName="body-large !font-normal !text-surface-gray-subtle"
                              metaTextClassName="body-small !font-normal text-surface-gray-muted"
                              containerClassName="px-3 py-2 md:border"
                              counter={{
                                custom: chapter?.locked ? true : false,
                                value: chapter?.locked ? (
                                  <div className="w-8 h-8 shrink-0 flex items-center justify-center">
                                    <LockIcon size={20} color="#0083ff" />
                                  </div>
                                ) : (
                                  topicIndex + 1
                                ),
                                colorKey: completed ? "success" : "info",

                                variant: completed
                                  ? "filled"
                                  : topicProgress?.videoWatched ||
                                    topicProgress?.notesTaken ||
                                    topicProgress?.miniTestDone
                                    ? "progress"
                                    : "simple",
                              }}
                              features={
                                hasChildren
                                  ? []
                                  : [
                                    ...(topic.data?.some(d => d.type === "video") ? [{
                                      icon: topicProgress?.videoWatched ? (
                                        <CircleTickIcon
                                          size={16}
                                          variant="filled"
                                          value="true"
                                        />
                                      ) : (
                                        <VideoCamIcon
                                          variant="outline"
                                          size={16}
                                        />
                                      ),
                                      value: t("common.video"),
                                    }] : []),
                                    {
                                      icon: topicProgress?.notesTaken ? (
                                        <CircleTickIcon
                                          size={16}
                                          variant="filled"
                                          value="true"
                                        />
                                      ) : (
                                        <PenIcon
                                          variant="book-pen"
                                          size={16}
                                        />
                                      ),
                                      value: t("common.notes"),
                                    },
                                    ...(topic.has_mini_test !== false ? [{
                                      icon: topicProgress?.miniTestDone ? (
                                        <CircleTickIcon
                                          size={16}
                                          variant="filled"
                                          value="true"
                                        />
                                      ) : (
                                        <PenIcon size={16} />
                                      ),
                                      value: t("common.minitest"),
                                    }] : []),
                                  ]
                              }
                              title={
                                hasChildren
                                  ? limitChars(topicName, 35)
                                  : limitChars(topicName, 45)
                              }
                              onClick={() => {
                                if (chapter?.locked) {
                                  chapter?.locked &&
                                    openPaywall(
                                      "topic-locked-modal",
                                      course?.exam!,
                                      "chapter_card_clicked",
                                      course,
                                    );
                                  return;
                                } else {
                                  if (hasChildren) {
                                    toggleTopic(topic.id); // 🔥 toggle open / close
                                  } else {
                                    trackEvent("Topic Viewed", {
                                      entry_point: "scroll",
                                      section_name: fromSection?.name! ?? null,
                                      chapter_name: chapter.name,
                                      topic_name: topic.name,
                                      parent_topic_name: undefined,
                                    });
                                    handleTopicChange(chapter, topic);
                                  }
                                }
                              }}
                              bgColor={
                                isExpanded || isActive
                                  ? "bg-[var(--color-brand)]/12 md:border-[var(--color-brand)]"
                                  : completed
                                    ? "bg-[var(--color-success)]/12 lg:bg-white md:border-[var(--border-gray-muted)]"
                                    : "bg-white md:border-[var(--border-gray-muted)]" // "bg-white md:border-[var(--border-gray-muted)]"
                              }
                            />
                          </div>

                          {/* 🔽 Children (only when expanded) */}
                          <AnimatePresence initial={false}>
                          {hasChildren && isExpanded && (
                            <motion.div
                              key="children"
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={subTopicsTransition}
                              // The 8px gap above the list lives inside it (pt-2), so it grows and shrinks
                              // with the height instead of snapping in and out.
                              className="overflow-hidden"
                            >
                            <div className="pl-6 pt-2 flex gap-4">
                              <div
                                ref={activeTopicRef}
                                className=" w-0.5 bg-brand"
                              />
                              <div className=" flex-1 space-y-2">
                                {topic.children.map((child, childIndex) => {
                                  const isChildActive =
                                    selectedTopic?.id === child.id;
                                  const childProgress =
                                    progressByTopicId[child.id];
                                  const childCompleted =
                                    isTopicCompleted(childProgress);
                                  const childName = getLocalizedName(child, contentLocale);

                                  return (
                                    <div
                                      key={child.id}
                                      ref={
                                        isChildActive ? activeTopicRef : null
                                      }
                                    >
                                      <TopicListCard
                                        cardBgColor="!px-0"
                                        badge={
                                          <div className="flex gap-2">
                                            <p>{child?.difficulty_level || "Easy"}</p>
                                            <StarBadge />
                                          </div>
                                        }
                                        isActive={isChildActive}
                                        titleClassName="body-large !font-normal !text-surface-gray-subtle"
                                        metaTextClassName="body-small !font-normal text-surface-gray-muted"
                                        containerClassName="px-3 py-2 md:border"
                                        counter={{
                                          value: childIndex + 1,
                                          colorKey: childCompleted
                                            ? "success"
                                            : "info",
                                          variant: childCompleted
                                            ? "filled"
                                            : childProgress?.videoWatched ||
                                              childProgress?.notesTaken ||
                                              childProgress?.miniTestDone
                                              ? "progress"
                                              : "simple",
                                        }}
                                        features={[
                                          ...(child.data?.some(d => d.type === "video") ? [{
                                            icon: childProgress?.videoWatched ? (
                                              <CircleTickIcon
                                                size={16}
                                                variant="filled"
                                                value="true"
                                              />
                                            ) : (
                                              <VideoCamIcon
                                                variant="outline"
                                                size={16}
                                              />
                                            ),
                                            value: t("common.video"),
                                          }] : []),
                                          {
                                            icon: childProgress?.notesTaken ? (
                                              <CircleTickIcon
                                                size={16}
                                                variant="filled"
                                                value="true"
                                              />
                                            ) : (
                                              <PenIcon
                                                variant="book-pen"
                                                size={16}
                                              />
                                            ),
                                            value: t("common.notes"),
                                          },
                                          ...(child.has_mini_test !== false ? [{
                                            icon: childProgress?.miniTestDone ? (
                                              <CircleTickIcon
                                                size={16}
                                                variant="filled"
                                                value="true"
                                              />
                                            ) : (
                                              <PenIcon size={16} />
                                            ),
                                            value: t("common.minitest"),
                                          }] : []),
                                        ]}
                                        title={limitChars(childName, 35)}
                                        onClick={() => {
                                          trackEvent("Topic Viewed", {
                                            entry_point: "scroll",
                                            section_name:
                                              fromSection?.name! ?? null,
                                            chapter_name: chapter.name,
                                            topic_name: topic.name,
                                            parent_topic_name: child.name,
                                          });
                                          handleTopicChange(chapter, child);
                                        }}
                                        bgColor={
                                          isChildActive
                                            ? "bg-[var(--color-brand)]/15 md:border-[var(--color-brand)]"
                                            : "bg-white md:border-[var(--border-gray-muted)]"
                                        }
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                            </motion.div>
                          )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

/* ---------------- small helpers ---------------- */

const ProgressBlock = React.memo(
  ({
    title,
    subtitle,
    icon = (
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M9 8.08392C8.16919 8.22435 7.37341 8.53889 6.66658 9.01118C5.67989 9.67047 4.91085 10.6075 4.45673 11.7039C4.0026 12.8003 3.88378 14.0067 4.11529 15.1705C4.3468 16.3344 4.91825 17.4035 5.75736 18.2426C6.59648 19.0818 7.66558 19.6532 8.82946 19.8847C9.99335 20.1162 11.1997 19.9974 12.2961 19.5433C13.3925 19.0892 14.3295 18.3201 14.9888 17.3334C15.4611 16.6266 15.7757 15.8308 15.9161 15H10C9.73479 15 9.48043 14.8946 9.2929 14.7071C9.10536 14.5196 9 14.2652 9 14V8.08392Z"
          fill="#192839"
        />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M13.2929 2.29289C13.4804 2.10536 13.7348 2 14 2C16.1217 2 18.1566 2.84285 19.6569 4.34314C21.1571 5.84344 22 7.87827 22 10C22 10.5523 21.5523 11 21 11L14 11C13.7348 11 13.4804 10.8946 13.2929 10.7071C13.1054 10.5196 13 10.2652 13 10V3Z"
          fill="#192839"
        />
      </svg>
    ),
  }: {
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
  }) => {
    return (
      <div className="flex items-center gap-1">
        <div>
          {/* SVG preserved */}
          {icon ?? icon}
        </div>

        <div className="text-center">
          <div className="body-large text-surface-gray-normal">
            <Text variant="body-large" weight="normal" color="gray-subtle" className="whitespace-nowrap">
              {title}
            </Text>
          </div>
          {subtitle && (
            <p className="body-small text-surface-gray-muted">{subtitle}</p>
          )}
        </div>
      </div>
    );
  },
);

const TopicListSkeleton = React.memo(() => {
  return (
    <div className="px-4 space-y-4">
      <div className="flex flex-col gap-3">
        <Skeleton className="w-[150px] h-3.5" />
        <Skeleton className="w-[100px] h-5" />
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <TopicListCardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
});
