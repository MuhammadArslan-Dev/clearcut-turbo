"use client";

import React, { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";

import ChapterDetailHeader from "../components/MainVideo/ChapterDetailHeader";
import VideoWrapper from "../components/MainVideo/VideoWrapper";
import RelatedContentWrapper from "../components/RelatedContent/RelatedContentWrapper";

// Version 2 (contextual bottom navigation). To restore Version 1, import
// "@/components/layout/preparation/BottomBar" here instead.
import BottomBar from "@/components/layout/preparation/BottomBarV2";

import { usePreparationData } from "../hooks/usePreparationData";
import { useUserInteractionData } from "../hooks/useUserInteractionData";

// The "start here" pointer tour (CC-79); loads driver.js only when it opens.
import StartGuide from "../components/StartGuide";
import { useGetCurrentCourse } from "@/hooks/course/useGetCurrentCourse";
import { usePreparationStore } from "../store/usePreparationDataStore";
import { useRouter } from "@/i18n/navigation";
import { useSectionNoContent } from "../hooks/useSectionNoContent";
import TopicComingSoon from "../components/TopicComingSoon";

/* =========================
   Reusable Layout Blocks
========================= */

function StickyMobileHeader() {
  return (
    <div className="block md:hidden shrink-0 sticky top-0 left-0 right-0 z-20 bg-white">
      <ChapterDetailHeader />
    </div>
  );
}

function DesktopHeader() {
  return (
    <div
      id="step-2"
      className="hidden md:block bg-white w-full mb-3 rounded-lg overflow-hidden max-w-[1100px]"
    >
      <ChapterDetailHeader />
    </div>
  );
}

function ScrollableContent({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 w-full max-w-[900px] overflow-y-auto space-y-3 py-4 md:py-0 md:px-6 pb-4">
      {children}
    </div>
  );
}

function FixedBottomBar() {
  return (
    <div
      id="step-1"
      className="shrink-0 sticky bottom-0 md:bottom-4 md:rounded-lg  overflow-hidden left-0 right-0 z-20 flex justify-center w-full"
    >
      <BottomBar />
    </div>
  );
}

/* =========================
   Page
========================= */

export default function PreparationPage({ courseId }: { courseId: string }) {
  const examId = courseId || "";
  const { isLoading, isError } = useGetCurrentCourse({ courseId });
  const { loading, error } = usePreparationData(examId);
  const { progressByTopic } = useUserInteractionData(examId);

  const searchParams = useSearchParams();
  const urlParamsApplied = useRef(false);
  // Set when the opening URL's section was just applied: the URL sync below must skip that pass (its
  // closure still holds the previous section and would write it back over the requested one).
  const skipUrlSync = useRef(false);
  const router = useRouter();

  // A link built from a missing group_code (`/preparation/null`) has no
  // course to show — back to the dashboard instead of an empty page
  // (CLEARCUTOFF-NEXTJS-APP-B3).
  useEffect(() => {
    if (courseId === "null" || courseId === "undefined") router.replace("/dashboard");
  }, [courseId, router]);

  const { selectedSectionId, selectedChapter, selectedTopic, selectSection } =
    usePreparationStore();

  // On first hydration, override section from URL param if provided (Target "Today's plan", shared link).
  // "Applied" is only recorded once the store really is on that section: React StrictMode (dev) re-runs
  // the mount effects, and the second hydrate (usePreparationData) put the saved section back over the
  // one just selected — with the flag already set, the destination was lost.
  useEffect(() => {
    if (urlParamsApplied.current || !selectedSectionId) return;
    // window.location inside the effect (not the render-time searchParams): after a client-side
    // navigation the first render still holds the previous page's query, the effect sees the new URL.
    const urlSection = new URLSearchParams(window.location.search).get("section");
    if (!urlSection || Number(urlSection) === selectedSectionId) {
      urlParamsApplied.current = true;
      return;
    }
    skipUrlSync.current = true;
    selectSection(Number(urlSection));
  }, [selectedSectionId]);

  // Sync store state → URL whenever section / chapter / topic changes
  useEffect(() => {
    if (!selectedSectionId) return;
    if (skipUrlSync.current) {
      skipUrlSync.current = false;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    let changed = false;

    if (params.get("section") !== String(selectedSectionId)) {
      params.set("section", String(selectedSectionId));
      changed = true;
    }
    if (selectedChapter?.id && params.get("chapter") !== String(selectedChapter.id)) {
      params.set("chapter", String(selectedChapter.id));
      changed = true;
    }
    // `useIsMobile` state is `false` on the first render after (re)mount — it
    // only becomes correct once its own effect runs. Relying on it here made the
    // mobile topic view auto-open on remount (e.g. Course → Test Series →
    // Course), because this effect would inject a `topic` param before the flag
    // corrected. Read the viewport synchronously so the guard is right on the
    // first pass. On mobile the topic view is opened explicitly by the user, so
    // never inject a `topic` param here — only keep an already-open one in sync.
    const isMobileNow = window.matchMedia("(max-width: 899px)").matches;
    const currentTopic = params.get("topic");
    if (
      selectedTopic?.id &&
      currentTopic !== String(selectedTopic.id) &&
      currentTopic !== "true" &&
      (!isMobileNow || currentTopic !== null)
    ) {
      params.set("topic", String(selectedTopic.id));
      changed = true;
    }

    if (changed) {
      // Keep the current history.state: passing null dropped the flow-origin
      // tag (see useFlowNavigation) from the entry being rewritten.
      window.history.replaceState(window.history.state, "", `?${params.toString()}`);
    }
    // searchParams: after browser-back onto an older entry (e.g. closing the
    // mobile topic view) the URL can carry a stale chapter/topic - re-assert
    // the store's selection into it (replace, never a new entry).
  }, [selectedSectionId, selectedChapter?.id, selectedTopic?.id, searchParams]);


  const noContent = useSectionNoContent();

  // if (loading) return <p>Loading syllabus...</p>;
  if (error) return <p>Error loading syllabus</p>;

  if (noContent) {
    return (
      // One fixed height (the parent wrapper has none), so the card area takes what the bottom bar leaves and the page never scrolls.
      <div className="relative flex flex-col overflow-hidden h-[calc(100dvh-var(--cs-top,0px)-10px)] md:h-[calc(100dvh-54px)]">
        <div className="flex flex-col items-center justify-center w-full flex-1 min-h-0 overflow-auto px-3 py-4 md:px-6 md:py-6">
          <TopicComingSoon />
        </div>
        <FixedBottomBar />
      </div>
    );
  }

  return (
    <>
      <div className="relative h-full flex flex-col">
        {/* Mobile Header */}
        <StickyMobileHeader />

        <StartGuide courseId={examId} />

        {/* ================= SCROLLABLE CONTENT ================= */}
        <div className="flex flex-col items-center  w-full h-[calc(100dvh-126px)] md:max-h-[calc(100dvh-6px)] md:min-h-fit overflow-auto  md:py-6">
            <DesktopHeader />
          <ScrollableContent>

            <div className="flex justify-center rounded-lg">
              <div className="max-w-[660px] w-full  overflow-x-auto">
                <VideoWrapper />
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <RelatedContentWrapper />
            </div>
          </ScrollableContent>
        </div>
        {/* ================= FIXED FOOTER ================= */}
        <FixedBottomBar />
      </div>
    </>
  );
}
