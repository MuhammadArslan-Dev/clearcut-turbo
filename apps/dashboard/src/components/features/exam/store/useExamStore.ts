import { create } from "zustand";
import { persist } from "zustand/middleware";

import { Exam, AttemptQuestion } from "../types/exam";
import { pickTranslationLocale } from "@/utils/text/contentLocale";
import { isNotAttemptedLocal } from "../notAttempted";

/**
 * The server stores a saved answer as "1".."4" (the exam page sends index + 1), while the exam screen
 * keeps the chosen option as its 0-based index "0".."3". An attempt loaded from the server (a Resume from
 * "Your attempts", or a page refresh) must be converted once, or every saved answer shows one option too
 * far (D appears unselected) and Save & Next on it would store the wrong option. Returns a copy: the
 * react-query cache is shared with the report, which reads the server's 1-based value.
 */
function withLocalOptions(exam: Exam): Exam {
  return {
    ...exam,
    sections: exam.sections.map((s) => ({
      ...s,
      questions: s.questions.map((q) => {
        const n = q.user_option == null || q.user_option === "" ? NaN : Number(q.user_option);
        return { ...q, user_option: Number.isFinite(n) ? String(n - 1) : null };
      }),
    })),
  };
}

// ===============================
// TYPES
// ===============================

interface ExamContext {
  sections: any[];

  sectionIndex: number;
  questionIndex: number;

  currentSection: any | null;
  currentQuestion: AttemptQuestion | null;

  translation: any | null;
}

interface SectionStats {
  total: number;
  answered: number;
  review: number;
  visited: number;
  notVisited: number;
  /** Questions where the learner picked the 5th option "Not attempted" (CC-210); a subset of `answered`. */
  notAttempted: number;
}

// ===============================
// STORE TYPE
// ===============================

interface ExamStore {
  // ===============================
  // STATE
  // ===============================

  exam: Exam | null;
  examId: string | null;

  currentSection: number;
  currentQuestion: number;

  language: string;
  /** True once the learner tapped the language button for THIS exam (then their choice wins over the content language). */
  languageChosen: boolean;

  timeLeft: number;

  started: boolean;
  isFinished: boolean;

  hasHydrated: boolean;

  // ===============================
  // INIT
  // ===============================

  setExam: (exam: Exam) => void;
  reset: () => void;

  // ===============================
  // UI
  // ===============================

  setLanguage: (lang: string) => void;
  /** Opens the exam in the learner's content language unless they already picked one for this exam. */
  setDefaultLanguage: (lang: string) => void;

  // ===============================
  // TIMER
  // ===============================

  setTime: (sec: number) => void;
  tick: () => void;

  // ===============================
  // NAVIGATION
  // ===============================

  next: () => void;
  prev: () => void;

  goToQuestion: (s: number, q: number) => void;
  goToSection: (s: number) => void;
  jumpTo: (s: number, q: number) => void;

  // ===============================
  // ANSWER
  // ===============================

  answer: (opt: string) => void;
  clear: () => void;

  toggleReview: () => void;
  markReviewAndNext: () => void;

  // ===============================
  // HELPERS
  // ===============================

  getExamContext: () => ExamContext;

  getSectionStats: (sectionIndex: number) => SectionStats;
  getStats: () => SectionStats;

  setHasHydrated: (v: boolean) => void;
}

// ===============================
// STORE
// ===============================

export const useExamStore = create<ExamStore>()(
  persist(
    (set, get) => ({
      // ===============================
      // STATE
      // ===============================

      exam: null,
      examId: null,

      currentSection: 0,
      currentQuestion: 0,

      language: "hi",
      languageChosen: false,

      timeLeft: 0,

      started: false,
      isFinished: false,

      hasHydrated: false,

      // ===============================
      // INIT
      // ===============================

      setExam: (incoming) => {
        if (!incoming) return;
        const exam = withLocalOptions(incoming);

        const state = get();
        const incomingExamId = exam.id.toString();
        // Compare against `examId`, not `exam?.uuid` — `exam` itself is
        // deliberately not persisted (see `partialize` below), so after a
        // page refresh `state.exam` is always null and a uuid comparison
        // always looked like "a different exam", wiping the learner's
        // section/question position back to 0 on every reload even though
        // it was the same in-progress attempt. `examId` IS persisted, so it
        // survives the refresh and correctly detects "same exam, resuming".
        const isSameExam = state.examId === incomingExamId;

        // If genuinely a different exam, reset first
        if (state.examId && !isSameExam) {
          state.reset();
        }

        const remainT = Number(exam?.total_duration_seconds) - Number(exam?.time_used_seconds);

        // Resuming the same exam keeps the current position instead of
        // snapping back to Q1; a genuinely different exam (or first load)
        // starts at the beginning. Indices are clamped defensively in case
        // the section/question counts changed under a persisted position.
        const sectionCount = exam.sections.length;
        const nextSection = isSameExam ? Math.min(state.currentSection, Math.max(sectionCount - 1, 0)) : 0;
        const questionCount = exam.sections[nextSection]?.questions.length ?? 0;
        const nextQuestion = isSameExam ? Math.min(state.currentQuestion, Math.max(questionCount - 1, 0)) : 0;

        set({
          exam,
          examId: incomingExamId,
          started: true,
          isFinished: false,
          currentSection: nextSection,
          currentQuestion: nextQuestion,
          timeLeft: remainT ?? 0,
        });
      },

      reset: () => {
        set({
          exam: null,
          examId: null,
          currentSection: 0,
          currentQuestion: 0,
          timeLeft: 0,
          started: false,
          isFinished: false,
          // A new exam opens in the learner's content language again.
          languageChosen: false,
        });
      },

      // ===============================
      // UI
      // ===============================

      setLanguage: (lang) => {
        set({ language: lang, languageChosen: true });
      },

      setDefaultLanguage: (lang) => {
        if (get().languageChosen || get().language === lang) return;
        set({ language: lang });
      },

      // ===============================
      // TIMER
      // ===============================

      setTime: (sec) => {
        set({ timeLeft: Math.max(sec, 0) });
      },

      tick: () => {
        set((s) => {
          if (s.timeLeft <= 1) {
            return { timeLeft: 0, isFinished: true };
          }
          return { timeLeft: s.timeLeft - 1 };
        });
      },

      // ===============================
      // NAVIGATION
      // ===============================

      goToQuestion: (s, q) => {
        const { exam } = get();
        if (!exam) return;

        const question = exam.sections[s]?.questions[q];
        if (!question) return;

        question.visited = true;

        set({
          currentSection: s,
          currentQuestion: q,
        });
      },

      goToSection: (s) => {
        const { exam } = get();
        if (!exam?.sections[s]) return;
        get().goToQuestion(s, 0);
      },

      jumpTo: (s, q) => {
        get().goToQuestion(s, q);
      },

      next: () => {
        const { exam, currentSection, currentQuestion } = get();
        if (!exam) return;

        const section = exam.sections[currentSection];
        if (!section) return;

        const isLastQ = currentQuestion + 1 === section.questions.length;
        const isLastS = currentSection + 1 === exam.sections.length;

        if (!isLastQ) {
          get().goToQuestion(currentSection, currentQuestion + 1);
          return;
        }

        if (isLastQ && !isLastS) {
          get().goToQuestion(currentSection + 1, 0);
          return;
        }

        if (isLastQ && isLastS) {
          set({ isFinished: true });
        }
      },

      prev: () => {
        const { exam, currentSection, currentQuestion } = get();
        if (!exam) return;

        if (currentQuestion > 0) {
          get().goToQuestion(currentSection, currentQuestion - 1);
          return;
        }

        if (currentSection > 0) {
          const prevSection = exam.sections[currentSection - 1];
          const lastIndex = prevSection.questions.length - 1;
          get().goToQuestion(currentSection - 1, lastIndex);
        }
      },

      // ===============================
      // ANSWER
      // ===============================

      answer: (opt) => {
        const { exam, currentSection, currentQuestion } = get();
        if (!exam) return;

        const q = exam.sections[currentSection]?.questions[currentQuestion];
        if (!q) return;

        q.user_option = opt;
        q.visited = true;
        q.marked_for_review = false;

        set({ exam: { ...exam } });
      },

      clear: () => {
        const { exam, currentSection, currentQuestion } = get();
        if (!exam) return;

        const q = exam.sections[currentSection]?.questions[currentQuestion];
        if (!q) return;

        q.user_option = null;
        set({ exam: { ...exam } });
      },

      toggleReview: () => {
        const { exam, currentSection, currentQuestion } = get();
        if (!exam) return;

        const q = exam.sections[currentSection]?.questions[currentQuestion];
        if (!q) return;

        q.marked_for_review = !q.marked_for_review;
        set({ exam: { ...exam } });
      },

      markReviewAndNext: () => {
        get().toggleReview();
        get().next();
      },

      // ===============================
      // CONTEXT
      // ===============================

      getExamContext: () => {
        const { exam, currentSection, currentQuestion, language } = get();

        if (!exam) {
          return {
            sections: [],
            sectionIndex: 0,
            questionIndex: 0,
            currentSection: null,
            currentQuestion: null,
            translation: null,
          };
        }

        const section = exam.sections[currentSection] ?? null;
        const question = section?.questions[currentQuestion] ?? null;

        let translation = null;

        if (question?.question?.translations) {
          if (section?.section?.type === "subject") {
            const translations = question.question.translations as { locale: string }[];
            const picked = pickTranslationLocale(translations.map((t) => t.locale), language);
            translation = translations.find((t) => t.locale === picked) ?? translations[0] ?? null;
          } else {
            translation = question.question.translations[0] ?? null;
          }
        }

        return {
          sections: exam.sections,
          sectionIndex: currentSection,
          questionIndex: currentQuestion,
          currentSection: section,
          currentQuestion: question,
          translation,
        };
      },

      // ===============================
      // STATS
      // ===============================

      getSectionStats: (sectionIndex) => {
        const { exam } = get();

        const stats: SectionStats = {
          total: 0,
          answered: 0,
          review: 0,
          visited: 0,
          notVisited: 0,
          notAttempted: 0,
        };

        if (!exam?.sections[sectionIndex]) return stats;

        exam.sections[sectionIndex].questions.forEach((q: any) => {
          stats.total++;

          if (q.visited) stats.visited++;
          else stats.notVisited++;

          if (q.user_option) stats.answered++;
          if (q.marked_for_review) stats.review++;
        });

        return stats;
      },

      getStats: () => {
        const { exam } = get();

        const stats: SectionStats = {
          total: 0,
          answered: 0,
          review: 0,
          visited: 0,
          notVisited: 0,
          notAttempted: 0,
        };

        if (!exam) return stats;

        exam.sections.forEach((s) => {
          s.questions.forEach((q: any) => {
            stats.total++;

            if (q.visited) stats.visited++;
            else stats.notVisited++;

            // A picked 5th option ("Not attempted", local index 4) counts as answered here, so the learner can
            // move on and the navigator shows it as done; the result counts it separately.
            if (q.user_option) stats.answered++;
            if (isNotAttemptedLocal(q.user_option)) stats.notAttempted++;
            if (q.marked_for_review) stats.review++;
          });
        });

        return stats;
      },

      setHasHydrated: (v) => set({ hasHydrated: v }),
    }),
    {
      name: "exam-store",

      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },

      // 🚀 Do NOT persist full exam
      partialize: (state) => ({
        examId: state.examId,
        currentSection: state.currentSection,
        currentQuestion: state.currentQuestion,
        language: state.language,
        languageChosen: state.languageChosen,
        timeLeft: 0,
        started: state.started,
        isFinished: state.isFinished,
      }),
    },
  ),
);
