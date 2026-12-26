import { create } from "zustand";
import {
  ExamSyllabusData,
  Paper,
  Section,
  SectionArea,
  Chapter,
  Topic,
} from "../types/types";

import { ExamEnrollmentWithExam } from "@/lib/dashboard/learning";
import { ResumeStatePayload } from "@/types/courseresume";
import { trackEvent } from "@/lib/analytics/browser";

/* ----------------------------------
   HELPERS
----------------------------------- */

export const getNextTopic = (state: PreparationState): Topic | undefined => {
  const {
    selectedPaperId,
    selectedSectionId,
    selectedChapter,
    selectedTopic,
    chapters,
    sectionsByPaperId,
  } = state;

  if (
    !selectedPaperId ||
    !selectedSectionId ||
    !chapters ||
    !selectedChapter ||
    !selectedTopic
  ) {
    return undefined;
  }

  const topicIndex = getIndex(selectedChapter.topics, selectedTopic);

  // 1️⃣ Next topic in same chapter
  if (topicIndex + 1 < selectedChapter.topics.length) {
    return selectedChapter.topics[topicIndex + 1];
  }

  // 2️⃣ First topic of next chapter
  const chapterIndex = getIndex(chapters, selectedChapter);
  if (chapterIndex + 1 < chapters.length) {
    return chapters[chapterIndex + 1].topics[0];
  }

  // 3️⃣ First topic of next section
  const sections = sectionsByPaperId[selectedPaperId];
  const sectionIndex = sections.findIndex((s) => s.id === selectedSectionId);

  if (sectionIndex + 1 < sections.length) {
    return undefined; // section changes → chapters will reload
  }

  return undefined;
};

export const getPrevTopic = (state: PreparationState): Topic | undefined => {
  const {
    selectedPaperId,
    selectedSectionId,
    selectedChapter,
    selectedTopic,
    chapters,
    sectionsByPaperId,
  } = state;

  if (
    !selectedPaperId ||
    !selectedSectionId ||
    !chapters ||
    !selectedChapter ||
    !selectedTopic
  ) {
    return undefined;
  }

  const topicIndex = getIndex(selectedChapter.topics, selectedTopic);

  // 1️⃣ Previous topic in chapter
  if (topicIndex > 0) {
    return selectedChapter.topics[topicIndex - 1];
  }

  // 2️⃣ Last topic of previous chapter
  const chapterIndex = getIndex(chapters, selectedChapter);
  if (chapterIndex > 0) {
    const prevChapter = chapters[chapterIndex - 1];
    return prevChapter.topics[prevChapter.topics.length - 1];
  }

  // 3️⃣ Previous section (unknown until chapters load)
  const sections = sectionsByPaperId[selectedPaperId];
  const sectionIndex = sections.findIndex((s) => s.id === selectedSectionId);

  if (sectionIndex > 0) {
    return undefined;
  }

  return undefined;
};

const getIndex = <T extends { id: number }>(
  list: T[] | undefined,
  item?: T,
) => {
  if (!list || !item) return -1;
  return list.findIndex((i) => i.id === item.id);
};

export const flattenTopics = (topics: Topic[]): Topic[] => {
  const result: Topic[] = [];

  for (const topic of topics) {
    if (topic.children?.length) {
      result.push(...topic.children);
    } else {
      result.push(topic);
    }
  }

  return result;
};

// Whether `goToNextTopic()` would land the user in a locked chapter — used
// by BottomBar to swap the "Next" button for an "Unlock" paywall trigger
// instead of silently letting a free-plan user click through into content
// they shouldn't have access to (locking is per-chapter, see `Chapter.locked`).
export const isNextTopicLocked = (state: PreparationState): boolean => {
  const { selectedChapter, selectedTopic, chapters } = state;

  if (!chapters || !selectedChapter || !selectedTopic) return false;

  const flatTopics = flattenTopics(selectedChapter.topics);
  const topicIndex = getIndex(flatTopics, selectedTopic);

  // Next topic is still inside the current chapter — already unlocked,
  // since the user is viewing it.
  if (topicIndex + 1 < flatTopics.length) return false;

  // Crossing into the next chapter — locked if that chapter is locked.
  const chapterIndex = getIndex(chapters, selectedChapter);
  if (chapterIndex + 1 < chapters.length) {
    return !!chapters[chapterIndex + 1].locked;
  }

  // Crossing into the next section — its chapters aren't loaded yet, so
  // there's no `locked` flag to read. Only one chapter total is ever free,
  // so a fresh section's first chapter is never free either — treat as
  // locked rather than letting the user slip through unchecked.
  return true;
};

// True only at the very first topic of the very first chapter of the very
// first section — the one spot where BottomBar should hide "Previous"
// entirely instead of rendering a button that's a silent no-op.
export const isAtFirstTopicOverall = (state: PreparationState): boolean => {
  const {
    selectedPaperId,
    selectedSectionId,
    selectedChapter,
    selectedTopic,
    chapters,
    sectionsByPaperId,
  } = state;

  if (
    !selectedPaperId ||
    !selectedSectionId ||
    !chapters ||
    !selectedChapter ||
    !selectedTopic
  ) {
    return false;
  }

  const flatTopics = flattenTopics(selectedChapter.topics);
  if (getIndex(flatTopics, selectedTopic) > 0) return false;

  if (getIndex(chapters, selectedChapter) > 0) return false;

  const sections = sectionsByPaperId[selectedPaperId];
  const sectionIndex =
    sections?.findIndex((s) => s.id === selectedSectionId) ?? -1;

  return sectionIndex <= 0;
};

// Whether the open paper has a section after the open one (the "Go to next topic" card shown for a
// section without content uses it; see TopicComingSoon).
export const hasNextSection = (state: PreparationState): boolean => {
  const { selectedPaperId, selectedSectionId, sectionsByPaperId } = state;
  if (!selectedPaperId || !selectedSectionId) return false;
  const sections = sectionsByPaperId[selectedPaperId] ?? [];
  const index = sections.findIndex((s) => s.id === selectedSectionId);
  return index >= 0 && index + 1 < sections.length;
};

type TopicField = "videoWatched" | "notesTaken" | "miniTestDone";

export type TopicProgress = {
  chapterId?: number | string;
  videoWatched: boolean;
  notesTaken: boolean;
  miniTestDone: boolean;
  status: "in_progress" | "completed";
};

/* ----------------------------------
   STORE STATE
----------------------------------- */

interface PreparationState {
  course?: ExamEnrollmentWithExam | null;
  papers: Paper[];
  mainData?: ExamSyllabusData["mainData"];

  chapters?: Chapter[];
  selectedChapter?: Chapter;
  selectedTopic?: Topic;
  selectedSection?: Section;
  nextTopic?: Topic;
  prevTopic?: Topic;

  progressByTopicId: Record<number | string, TopicProgress>;

  loading: boolean;
  error: boolean;

  sectionsByPaperId: Record<number, Section[]>;
  chaptersBySectionId: Record<number, Chapter[]>;

  selectedPaperId?: number;
  selectedSectionId?: number;
  selectedArea?: SectionArea | null;

  /* ACTIONS */
  hydrateFromApi: (data: ExamSyllabusData) => void;
  selectPaper: (paperId: number) => void;
  selectSection: (sectionId: number) => void;
  selectArea: (area: SectionArea | null) => void;
  setState: (loading?: boolean, error?: boolean) => void;

  setChapters: (chapters?: Chapter[], state?: ResumeStatePayload) => void;
  setChapter: (chapter?: Chapter) => void;
  setTopic: (topic?: Topic) => void;

  markTopicFieldDone: (topicId: number, field: TopicField) => void;

  progressByTopic: (data: Record<number | string, TopicProgress>) => void;
  goToNextTopic: () => void;
  /** Same move as the "Next section" step of goToNextTopic, for a section that has no topic to start from. */
  goToNextSection: () => void;
  goToPrevTopic: () => void;
  markGuideAsSeen: () => void;
  guideShownThisSession: boolean;
  setGuideShownThisSession: () => void;

  /* "Start here" guide (CC-79) */
  /** courseId whose learning progress has loaded (so "no progress yet" is real, not "not fetched"). */
  progressLoadedFor: string | null;
  setProgressLoadedFor: (courseId: string) => void;
  /** Set when the first-visit guide modal closes: the pointer tour should run next. */
  startGuideRequested: boolean;
  requestStartGuide: () => void;
  /** True while the pointer tour is on screen (the floating Unlock widget hides). */
  startGuideActive: boolean;
  setStartGuideActive: (active: boolean) => void;
  /** "How to use this page" was tapped: run every tour step that is on screen. */
  tourReplayRequested: boolean;
  requestTourReplay: () => void;
}

/* ----------------------------------
   STORE
----------------------------------- */

export const usePreparationStore = create<PreparationState>((set) => ({
  course: null,
  papers: [],
  mainData: undefined,

  chapters: undefined,
  selectedChapter: undefined,
  selectedTopic: undefined,
  nextTopic: undefined,
  prevTopic: undefined,

  progressByTopicId: {},

  // Starts true (not false) on purpose: a courseId is always present when this
  // store is used, so the syllabus query is always enabled and genuinely
  // loading on first render. `usePreparationData` syncs the real isLoading
  // value in via a useEffect, which only runs AFTER the first paint — if this
  // defaulted to false, VideoWrapper/RelatedContentWrapper would read
  // loading=false + selectedTopic=undefined on that first paint and render
  // blank instead of their skeleton, until the effect catches up.
  loading: true,
  error: false,

  sectionsByPaperId: {},
  chaptersBySectionId: {},

  selectedPaperId: undefined,
  selectedSectionId: undefined,
  selectedArea: null,
  guideShownThisSession: false,
  progressLoadedFor: null,
  startGuideRequested: false,
  startGuideActive: false,
  tourReplayRequested: false,

  /* ----------------------------------
     HYDRATE
  ----------------------------------- */
  hydrateFromApi: (data) => {
    const firstPaperId = data.paper?.[0]?.id;
    // The paper the course opens on (the saved one, else the first) and ITS sections: the
    // fallback section and `selectedSection` used to come from the FIRST paper even when
    // the course resumed on another one (a section of the wrong paper).
    const openPaperId = data?.paper_id ?? firstPaperId;
    const paperSections = openPaperId ? data.sections?.[openPaperId] : undefined;
    const firstSection = paperSections?.[0];
    const openSection =
      (data?.section_id != null
        ? paperSections?.find((s) => s.id === Number(data.section_id))
        : undefined) ?? firstSection;

    const firstSectionId = firstSection?.id;

    set((state) => ({
      course: {
        ...data?.course,
        // preserve locally-set flag so the guide modal doesn't reopen
        // after navigating away and back while the API call is still in-flight
        study_guide_seen:
          state.course?.study_guide_seen || data?.course?.study_guide_seen,
      },
      papers: data.paper,
      mainData: data.mainData,
      sectionsByPaperId: data.sections,

      selectedPaperId: openPaperId,
      selectedSectionId: data?.section_id ?? firstSectionId,
      selectedSection: openSection,

      loading: false,
      error: false,
    }));
  },

  progressByTopic: (data) => {
    set({
      progressByTopicId: data,
    });
  },
  /* ----------------------------------
     BASIC SETTERS
  ----------------------------------- */

  setState: (loading, error) =>
    set({
      loading: loading ?? false,
      error: error ?? false,
    }),

  setChapters: (chapters, state) =>
    set(() => {
      // Reset if empty
      if (!chapters || chapters.length === 0) {
        return {
          chapters: [],
          selectedChapter: undefined,
          selectedTopic: undefined,
        };
      }

      // Try to restore previous chapter if it exists
      const restoredChapter = state?.chapter_id
        ? chapters.find((chapter) => chapter.id === Number(state.chapter_id))
        : undefined;

      // A saved / linked position inside a LOCKED chapter (plan ended, trial over, hand-made URL) is not
      // restored: the first open chapter is shown instead (the server withholds locked content anyway).
      const selectedChapter =
        (restoredChapter && !restoredChapter.locked ? restoredChapter : undefined) ??
        chapters.find((chapter) => !chapter.locked) ??
        chapters[0];

      const flatTopics = selectedChapter?.topics
        ? flattenTopics(selectedChapter.topics)
        : [];

      const restoredTopic = state?.topic_id
        ? flatTopics.find((topic) => topic.id === Number(state?.topic_id))
        : undefined;

      const selectedTopic = restoredTopic ?? flatTopics[0];

      // // Flatten topics safely
      // const flatTopics = selectedChapter?.topics
      //   ? flattenTopics(selectedChapter.topics)
      //   : [];

      // const selectedTopic = flatTopics[0];

      return {
        chapters,
        selectedChapter,
        selectedTopic,
      };
    }),

  setChapter: (chapter) =>
    set(() => {
      if (!chapter) {
        return { selectedChapter: undefined, selectedTopic: undefined };
      }

      const flat = flattenTopics(chapter.topics);
      const firstLeaf = flat[0];

      return {
        selectedChapter: chapter,
        selectedTopic: firstLeaf,
      };
    }),

  setTopic: (topic) =>
    set({
      selectedTopic: topic,
    }),

  /* ----------------------------------
     UI SELECTION
  ----------------------------------- */

  selectArea: (area) =>
    set({
      selectedArea: area,
      selectedChapter: undefined,
      selectedTopic: undefined,
    }),

  selectPaper: (paperId) =>
    set((state) => {
      const firstSection = state.sectionsByPaperId?.[paperId]?.[0];
      // Another paper means another section list: drop the chapter / topic of the OLD paper
      // right away. They used to stay selected until the new chapters arrived, and the
      // resume save in that window stored "new paper + old paper's chapter and topic".
      // When both papers share the section (same id → no refetch), keep them.
      const sameSection = firstSection?.id != null && firstSection.id === state.selectedSectionId;

      return {
        selectedPaperId: paperId,
        selectedSectionId: firstSection?.id,
        selectedSection: firstSection,
        selectedArea: null,
        ...(sameSection
          ? {}
          : { chapters: undefined, selectedChapter: undefined, selectedTopic: undefined }),
      };
    }),

  selectSection: (sectionId) =>
    set((state) => {
      // Re-selecting the already-active section is a no-op. Without this,
      // every click — even on the current section — unconditionally wiped
      // chapters/selectedChapter/selectedTopic below, and since the section
      // id didn't actually change, useChapterData's query key stays the
      // same and never re-fetches to repopulate them — the skeleton stays
      // stuck until a genuinely different section is picked.
      if (state.selectedSectionId === sectionId) {
        return state;
      }

      // The section may belong to ANOTHER paper than the open one (a Target "Today's plan" link can
      // point into any paper of the course): switch to the paper that owns it, else it stayed on the
      // old paper with no `selectedSection` (phase 109).
      let paperId = state.selectedPaperId;
      let sections = paperId ? state.sectionsByPaperId?.[paperId] : undefined;
      if (!sections?.some((section) => section.id === sectionId)) {
        const owner = Object.entries(state.sectionsByPaperId ?? {}).find(([, list]) =>
          list?.some((section) => section.id === sectionId),
        );
        if (owner) {
          paperId = Number(owner[0]);
          sections = owner[1];
        }
      }

      const selectedSection = sections?.find(
        (section) => section.id === sectionId,
      );

      return {
        selectedPaperId: paperId,
        selectedSectionId: sectionId,
        selectedSection,
        selectedArea: null,
        chapters: undefined,
        selectedChapter: undefined,
        selectedTopic: undefined,
      };
    }),

  /* ----------------------------------
     NAVIGATION
  ----------------------------------- */

  goToNextTopic: () =>
    set((state) => {
      const {
        selectedPaperId,
        selectedSectionId,
        selectedChapter,
        selectedTopic,
        chapters,
        sectionsByPaperId,
        progressByTopicId,
      } = state;

      if (
        !selectedPaperId ||
        !selectedSectionId ||
        !chapters ||
        !selectedChapter ||
        !selectedTopic
      ) {
        return {};
      }

      const sections = sectionsByPaperId[selectedPaperId];
      const currentSection = sections?.find((s) => s.id === selectedSectionId);

      const flatTopics = flattenTopics(selectedChapter.topics);
      const topicIndex = getIndex(flatTopics, selectedTopic);

      /* 1️⃣ Next topic in same chapter */
      if (topicIndex + 1 < flatTopics.length) {
        const nextTopic = flatTopics[topicIndex + 1];

        trackEvent("Topic Viewed", {
          entry_point: "next",
          section_name: currentSection?.name ?? "",
          chapter_name: selectedChapter.name,
          topic_name: nextTopic.name,
          // parent_topic_name: flatTopics.find((t) => t.id === nextTopic?.parentId)
          //   ?.name,
        });

        return {
          selectedTopic: nextTopic,
          progressByTopicId: progressByTopicId[nextTopic.id]
            ? progressByTopicId
            : {
                ...progressByTopicId,
                [nextTopic.id]: {
                  chapterId: selectedChapter.id,
                  videoWatched: false,
                  notesTaken: false,
                  miniTestDone: false,
                  status: "in_progress",
                },
              },
        };
      }

      /* 2️⃣ Next chapter — a chapter can legitimately have zero topics (its
         content sync hasn't landed yet, or it's a placeholder), so this
         walks forward until it finds one that has any, instead of assuming
         the very next chapter does and crashing on `firstTopic.name` when
         it doesn't (CLEARCUTOFF-NEXTJS-APP-87). Falls through to "Next
         section" below when every remaining chapter in this section is empty. */
      const chapterIndex = getIndex(chapters, selectedChapter);
      for (let i = chapterIndex + 1; i < chapters.length; i++) {
        const nextChapter = chapters[i];
        const firstTopic = nextChapter.topics[0];

        if (!firstTopic) continue;

        trackEvent("Topic Viewed", {
          entry_point: "next",
          section_name: currentSection?.name ?? "",
          chapter_name: nextChapter.name,
          topic_name: firstTopic.name,
          parent_topic_name: '',
        });

        return {
          selectedChapter: nextChapter,
          selectedTopic: firstTopic,
          progressByTopicId: progressByTopicId[firstTopic.id]
            ? progressByTopicId
            : {
                ...progressByTopicId,
                [firstTopic.id]: {
                  chapterId: nextChapter.id,
                  videoWatched: false,
                  notesTaken: false,
                  miniTestDone: false,
                  status: "in_progress",
                },
              },
        };
      }

      /* 3️⃣ Next section */
      const sectionIndex = sections.findIndex(
        (s) => s.id === selectedSectionId,
      );

      if (sectionIndex + 1 < sections.length) {
        const nextSection = sections[sectionIndex + 1];

        // no topic yet — next section will load chapters/topics async
        trackEvent("Topic Viewed", {
          entry_point: "next_section",
          section_id: nextSection.id.toString(),
          section_name: nextSection.name,
          chapter_id: undefined,
          chapter_name: "",
          topic_id: undefined,
          topic_name: "",
          parent_topic_id: undefined,
          parent_topic_name: undefined,
        });

        return {
          selectedSectionId: nextSection.id,
          selectedSection: nextSection,
          selectedArea: null,
          chapters: undefined,
          selectedChapter: undefined,
          selectedTopic: undefined,
        };
      }

      // console.log("🎉 Paper Complete");
      return {};
    }),

  goToNextSection: () =>
    set((state) => {
      const { selectedPaperId, selectedSectionId, sectionsByPaperId } = state;
      if (!selectedPaperId || !selectedSectionId) return {};
      const sections = sectionsByPaperId[selectedPaperId] ?? [];
      const sectionIndex = sections.findIndex((s) => s.id === selectedSectionId);
      if (sectionIndex < 0 || sectionIndex + 1 >= sections.length) return {};
      const nextSection = sections[sectionIndex + 1];

      trackEvent("Topic Viewed", {
        entry_point: "next_section",
        section_id: nextSection.id.toString(),
        section_name: nextSection.name,
        chapter_id: undefined,
        chapter_name: "",
        topic_id: undefined,
        topic_name: "",
        parent_topic_id: undefined,
        parent_topic_name: undefined,
      });

      return {
        selectedSectionId: nextSection.id,
        selectedSection: nextSection,
        selectedArea: null,
        chapters: undefined,
        selectedChapter: undefined,
        selectedTopic: undefined,
      };
    }),

  markTopicFieldDone: (topicId, field) => {
    set((state) => {
      // A topic opened from the sidebar has no entry yet — create one, or the
      // tick only appeared after the next refetch.
      const topic: TopicProgress = state.progressByTopicId[topicId] ?? {
        videoWatched: false,
        notesTaken: false,
        miniTestDone: false,
        status: "in_progress",
      };

      const updated = { ...topic, [field]: true };

      const completed =
        updated.videoWatched && updated.notesTaken && updated.miniTestDone;

      return {
        progressByTopicId: {
          ...state.progressByTopicId,
          [topicId]: {
            ...updated,
            status: completed ? "completed" : "in_progress",
          },
        },
      };
    });
  },

goToPrevTopic: () =>
  set((state) => {
    const {
      selectedPaperId,
      selectedSectionId,
      selectedChapter,
      selectedTopic,
      chapters,
      sectionsByPaperId,
    } = state;

    if (
      !selectedPaperId ||
      !selectedSectionId ||
      !chapters ||
      !selectedChapter ||
      !selectedTopic
    ) {
      return {};
    }

    const sections = sectionsByPaperId[selectedPaperId];
    const currentSection = sections?.find(
      (s) => s.id === selectedSectionId
    );

    const flatTopics = flattenTopics(selectedChapter.topics);
    const topicIndex = getIndex(flatTopics, selectedTopic);

    /* 1️⃣ Previous topic */
    if (topicIndex > 0) {
      const prevTopic = flatTopics[topicIndex - 1];

      trackEvent("Topic Viewed", {
        entry_point: "prev",
        section_name: currentSection?.name ?? "",
        chapter_name: selectedChapter.name,
        topic_name: prevTopic.name,
        // parent_topic_name: flatTopics.find(
        //   (t) => t.id === prevTopic.parentId
        // )?.name,
      });

      return {
        selectedTopic: prevTopic,
      };
    }

    /* 2️⃣ Previous chapter — mirrors goToNextTopic's own fix: a chapter can
       legitimately have zero topics, so this walks backward until it finds
       one that has any instead of assuming the immediately-preceding
       chapter does and crashing on `lastTopic.name` when it doesn't
       (CLEARCUTOFF-NEXTJS-APP-87). Falls through to "Previous section"
       below when every earlier chapter in this section is empty. */
    const chapterIndex = getIndex(chapters, selectedChapter);
    for (let i = chapterIndex - 1; i >= 0; i--) {
      const prevChapter = chapters[i];
      const flatPrev = flattenTopics(prevChapter.topics);
      const lastTopic = flatPrev[flatPrev.length - 1];

      if (!lastTopic) continue;

      trackEvent("Topic Viewed", {
        entry_point: "prev",
        section_name: currentSection?.name ?? "",
        chapter_name: prevChapter.name,
        topic_name: lastTopic.name,
        // parent_topic_name: flatPrev.find(
        //   (t) => t.id === lastTopic?.parentId
        // )?.name,
      });

      return {
        selectedChapter: prevChapter,
        selectedTopic: lastTopic,
      };
    }

    /* 3️⃣ Previous section */
    const sectionIndex = sections.findIndex(
      (s) => s.id === selectedSectionId
    );

    if (sectionIndex > 0) {
      const prevSection = sections[sectionIndex - 1];

      // No topic yet — section change will load chapters/topics async
      trackEvent("Topic Viewed", {
        entry_point: "prev_section",
        section_name: prevSection.name,
        chapter_name: "",
        topic_name: "",
        parent_topic_name: undefined,
      });

      return {
        selectedSectionId: prevSection.id,
        selectedSection: prevSection,
        selectedArea: null,
        chapters: undefined,
        selectedChapter: undefined,
        selectedTopic: undefined,
      };
    }

    // console.log("🚫 Already at beginning");
    return {};
  }),

  markGuideAsSeen: () =>
    set((state) => {
      if (!state.course) return state;
      return {
        course: { ...state.course, study_guide_seen: true },
      };
    }),

  setGuideShownThisSession: () => set({ guideShownThisSession: true }),

  setProgressLoadedFor: (courseId) => set({ progressLoadedFor: courseId }),
  requestStartGuide: () => set({ startGuideRequested: true }),
  setStartGuideActive: (active) =>
    set({
      startGuideActive: active,
      ...(active ? { startGuideRequested: false, tourReplayRequested: false } : {}),
    }),
  requestTourReplay: () => set({ tourReplayRequested: true }),

}));
