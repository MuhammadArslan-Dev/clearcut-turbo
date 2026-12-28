"use client";
import { OptionsGrid } from "@clearcut/ui/options-grid";
import React from "react";
import { useTranslations } from "next-intl";
import { Card } from "@clearcut/ui/card";
import { Button } from "@clearcut/ui/button";
import { cn } from "@clearcut/ui/utils";
import { ChevronDown, Lightbulb } from "lucide-react";
import { clearToken, getToken } from "@clearcut/auth/token";
import { useAuthStore } from "@/lib/auth";
import { QUESTION_AUTH_EVENT, type AnswerPayload } from "@/lib/question-bank/answer-gate";
import ReportMistake from "@/components/blog/assessment-question/report-mistake/report-mistake";
import ShareQuestion from "@/components/blog/assessment-question/share-question/share-question";

const OPTION_LABELS = ["", "A", "B", "C", "D"];

// The one card that asked for a login and is waiting for it (module level: only one login modal can be open).
let pendingQuestionId: number | null = null;

/** Option text is plain text (not markdown), so it is passed as data. */
export interface InteractionOption {
  n: number;
  text: string | null;
  image: string | null;
  /** Typeset HTML when the text holds math (built on the server), else absent. */
  html?: string | null;
}

/**
 * The interactive part of a question card: picking an option and revealing
 * the result. The correct option and the explanation are not part of the page
 * (phase 188): "Show Explanation & Result" needs a login. Logged in (a token
 * is stored) it fetches them from /api/question-answer; logged out it opens
 * the shared login modal and continues here after the OTP, without leaving the
 * page (lib/auth.ts). Everything else is rendered on the server (see
 * question-card.tsx); this gets plain data only: option text/image and a
 * short plain-text snippet for Share/Report.
 *
 * Markup and colours are unchanged from the previous all-client card
 * (exact reveal colours from apps/dashboard's exam report, lettered 36×36
 * option badges, `lg:grid-cols-2`).
 */
export default function QuestionInteraction({
  questionId,
  position,
  locale,
  options,
  lazyImages,
  questionText,
  exam,
  sharePath,
}: {
  questionId: number;
  position: number;
  /** Locale of the translation this card shows (picks the explanation language). */
  locale: string;
  options: InteractionOption[];
  /** Off-screen cards' option images load lazily. */
  lazyImages: boolean;
  /** Plain-text question, for the Share/Report dialogs. */
  questionText: string;
  exam?: string;
  /** "<level>/subject/<subject>/<chapter>[/page/N]" for the share link. */
  sharePath?: string;
}) {
  const t = useTranslations("QuestionCard");
  const [selectedOption, setSelectedOption] = React.useState<number | null>(null);
  // `answer` is what the backend sent after login; `revealed` only says whether the panel/feedback is showing, so
  // closing the panel keeps the pick and a second open needs no new request.
  const [answer, setAnswer] = React.useState<AnswerPayload | null>(null);
  const [revealed, setRevealed] = React.useState(false);
  const [status, setStatus] = React.useState<"idle" | "loading" | "error">("idle");
  const goToLogin = useAuthStore((state) => state.goToLogin);
  const loadingRef = React.useRef(false);
  const correct = answer?.correct ?? 0;

  const load = React.useCallback(async () => {
    if (loadingRef.current) return; // double tap
    const token = getToken();
    if (!token) {
      pendingQuestionId = questionId;
      goToLogin();
      return;
    }
    loadingRef.current = true;
    setStatus("loading");
    try {
      const res = await fetch(`/api/question-answer/${questionId}?locale=${encodeURIComponent(locale)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (res.status === 401) {
        // Stale or revoked token: drop it and ask for the OTP once.
        clearToken();
        setStatus("idle");
        pendingQuestionId = questionId;
        goToLogin();
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      setAnswer((await res.json()) as AnswerPayload);
      setRevealed(true);
      setStatus("idle");
    } catch {
      setStatus("error");
    } finally {
      loadingRef.current = false;
    }
  }, [questionId, locale, goToLogin]);

  // After a login on this page the learner stays here: open the result they asked for.
  React.useEffect(() => {
    const onAuthenticated = () => {
      if (pendingQuestionId !== questionId) return;
      pendingQuestionId = null;
      void load();
    };
    window.addEventListener(QUESTION_AUTH_EVENT, onAuthenticated);
    return () => window.removeEventListener(QUESTION_AUTH_EVENT, onAuthenticated);
  }, [questionId, load]);

  return (
    <>
      <OptionsGrid options={options} breakpoint="lg" className="gap-3" role="group" aria-label={t("optionsFor", { index: position })}>
        {options.map(({ n, text, image, html }) => {
          const isCorrect = n === correct;
          const isSelected = n === selectedOption;
          // Feedback waits for the reveal button, not merely a pick.
          const highlighted = revealed && (isCorrect || isSelected);
          const bordercolor = revealed && isCorrect
            ? "var(--color-answer-correct-border)"
            : revealed && isSelected
              ? "var(--color-answer-incorrect-border)"
              : isSelected
                ? "var(--color-brand)"
                : "var(--color-border-gray-subtle)";
          const bgcolor = revealed && isCorrect
            ? "var(--color-answer-correct-bg)"
            : revealed && isSelected
              ? "var(--color-answer-incorrect-bg)"
              : isSelected
                ? "var(--color-primary-bg-soft)"
                : "transparent";

          return (
            <button
              key={n}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setSelectedOption(n)}
              className={cn(
                "text-left rounded-lg p-0 transition-opacity focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                revealed && !isSelected && !isCorrect && "opacity-70",
              )}
            >
              <Card
                bgcolor={bgcolor}
                bordercolor={bordercolor}
                borderwidth={!revealed || highlighted ? 2 : 1}
                borderRadius={8}
                cursor="pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 shrink-0 rounded-full border-2 border-gray-300 bg-gray-200 flex items-center justify-center font-semibold">
                    {OPTION_LABELS[n]}
                  </span>
                  {html ? (
                    <span
                      data-qs=""
                      className="body-large !font-normal surface-text-gray-normal"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  ) : (
                    text && (
                      <span data-qs="" className="body-large !font-normal surface-text-gray-normal">
                        {text}
                      </span>
                    )
                  )}
                  {image && (
                    // Plain <img>: an unverified DB URL would crash next/image.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={image}
                      alt=""
                      width={160}
                      height={160}
                      loading={lazyImages ? "lazy" : undefined}
                      decoding="async"
                      className="aspect-video w-24 h-24 rounded-md object-cover shrink-0"
                    />
                  )}
                  {revealed && isCorrect && (
                    <span className="ml-auto text-[var(--color-answer-correct-border)] body-small !font-semibold">
                      {t("correct")}
                    </span>
                  )}
                  {revealed && isSelected && !isCorrect && (
                    <span className="ml-auto text-[var(--color-answer-incorrect-border)] body-small !font-semibold">
                      {t("yourPick")}
                    </span>
                  )}
                </div>
              </Card>
            </button>
          );
        })}
      </OptionsGrid>

      {!revealed && (
        <div aria-live="polite" className="text-center">
          {selectedOption === null ? (
            // Icon inline (not a flex item) so it stays next to the first
            // line when the centred hint wraps on phones.
            <p className="text-center body-medium !font-normal surface-text-gray-muted">
              <Lightbulb size={16} className="mr-2 inline-block align-text-bottom" aria-hidden="true" />
              {t("hint")}
            </p>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Button
                variant="solid"
                color="primary"
                size="md"
                disabled={status === "loading"}
                onClick={() => (answer ? setRevealed(true) : void load())}
              >
                {status === "loading" ? t("loadingResult") : t("showExplanationResult")}
              </Button>
              {status === "error" && (
                <p role="alert" className="body-small !font-normal text-[var(--color-answer-incorrect-border)]">
                  {t("loadError")}
                </p>
              )}
            </div>
          )}
        </div>
      )}
      {revealed && answer && (
        <details open className="group rounded-lg bg-[var(--color-brand-dark-legacy)]/[3%] p-3">
          <summary
            className="cursor-pointer list-none flex items-center justify-between"
            onClick={(e) => {
              // Closing it keeps the picked option but hides the result, as before.
              e.preventDefault();
              setRevealed(false);
            }}
          >
            <span className="heading-medium !font-semibold">{t("answerExplanation")}</span>
            <ChevronDown
              className="text-[var(--color-brand-dark-legacy)] rotate-180 transition-transform"
              size={18}
              aria-hidden="true"
            />
          </summary>
          <div className="mt-3 space-y-3">
            <div className="flex items-center gap-2">
              <span className="body-medium !font-semibold surface-text-gray-normal">{t("correctAnswer")}</span>
              <span className="inline-flex items-center justify-center h-6 px-2 rounded-[6px] bg-[var(--color-brand-dark-legacy)]/[8%] text-[var(--color-brand-dark-legacy)] body-small !font-semibold">
                {t("option", { label: OPTION_LABELS[correct] || "-" })}
              </span>
            </div>
            {answer.explanationHtml && (
              <div className="space-y-1">
                {answer.incorrectHtml && (
                  <p className="body-medium !font-semibold surface-text-gray-normal">{t("correctExplanationTitle")}</p>
                )}
                <div
                  className="body-large !font-normal surface-text-gray-normal leading-7 markdown-content"
                  dangerouslySetInnerHTML={{ __html: answer.explanationHtml }}
                />
              </div>
            )}
            {answer.incorrectHtml && (
              <div className="space-y-1">
                {answer.explanationHtml && (
                  <p className="body-medium !font-semibold surface-text-gray-normal">{t("incorrectExplanationTitle")}</p>
                )}
                <div
                  className="body-large !font-normal surface-text-gray-normal leading-7 markdown-content"
                  dangerouslySetInnerHTML={{ __html: answer.incorrectHtml }}
                />
              </div>
            )}
          </div>
        </details>
      )}
      {revealed && (
        <div className="flex flex-wrap justify-end gap-2 -mb-2">
          <ShareQuestion questionId={questionId} question={questionText} exam={exam} chapterPath={sharePath} />
          <ReportMistake questionId={questionId} question={questionText} />
        </div>
      )}
    </>
  );
}
