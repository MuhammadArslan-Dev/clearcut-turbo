import { create } from "zustand";

/**
 * "Mark for Review" of the question on screen, published by the exam page content so the compact phone header
 * (`layout/exam/Topbar`) can show the same button as the Daily Test header does. The handler lives in
 * `pages/mainContent.tsx` (it saves the mark and moves to the next question), so the header only calls it.
 */
type MarkAction = { isMarked: boolean; toggle: () => void } | null;

type State = {
  action: MarkAction;
  setAction: (action: MarkAction) => void;
};

export const useExamMarkActionStore = create<State>((set) => ({
  action: null,
  setAction: (action) => set({ action }),
}));
