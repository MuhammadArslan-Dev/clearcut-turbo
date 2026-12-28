// Shared by lib/auth.ts and the question card (phase 188). Pure constants and one path check: no imports from the
// auth feature, so either side can use it without pulling in the other.

/** Pages whose cards gate the answer + explanation behind login: chapter / subject / year pages and /question/<id>.
 * A login there keeps the learner on the page (see lib/auth.ts); every other blog page keeps the dashboard redirect. */
export const QUESTION_PAGE_PATH_SEGMENTS = ["/subject/", "/year/", "/question/"];

/** Fired on window after a successful login on those pages. */
export const QUESTION_AUTH_EVENT = "cc:question-authenticated";

export function isQuestionPagePath(): boolean {
  return (
    typeof window !== "undefined" &&
    QUESTION_PAGE_PATH_SEGMENTS.some((segment) => window.location.pathname.includes(segment))
  );
}

/** What GET /api/question-answer/<id> returns: the answer, ready to show. */
export interface AnswerPayload {
  correct: number;
  explanationHtml: string | null;
  incorrectHtml: string | null;
}
