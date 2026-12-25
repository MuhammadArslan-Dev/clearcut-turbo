"use client";

import { usePreparationStore } from "../store/usePreparationDataStore";
import { useChapterData } from "./useChapterData";

/**
 * True only when the open section's chapter list has ARRIVED and holds no topic at all
 * (`get-section-chapters` answers `chapters: []`, or chapters without topics).
 *
 * Not a timeout: while the list is loading, failed, or the section is not known yet this is `false`, so a
 * slow topic keeps its normal skeleton / "Taking longer than usual" notice. `useChapterData` is the same
 * query the Sidebar uses (same key), so reading it here costs no extra request.
 */
export function useSectionNoContent(): boolean {
  const sectionId = usePreparationStore((s) => s.selectedSectionId);
  const { syllabus, loading, error } = useChapterData(sectionId);

  if (!sectionId || loading || error || !syllabus) return false;
  const chapters = syllabus.chapters ?? [];
  return !chapters.some((chapter) => (chapter.topics?.length ?? 0) > 0);
}
