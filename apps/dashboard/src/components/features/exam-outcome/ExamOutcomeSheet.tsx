"use client";

import React, { useId, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";
import MainButton from "@/components/ui/button/main-button";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useAuth } from "@/providers/AuthProvider";
import { trackEvent } from "@/lib/analytics/browser";
import type { ExamOutcome } from "@/lib/api/examOutcome";
import { useExamOutcomeAsk, useSubmitExamOutcome } from "./hooks/useExamOutcome";

const OPTIONS: ExamOutcome[] = ["pass", "fail", "awaited", "didnt_take"];
const OPTION_KEY: Record<ExamOutcome, string> = { pass: "pass", fail: "fail", awaited: "awaited", didnt_take: "didntTake" };
const OPTION_ICON: Record<ExamOutcome, string> = { pass: "🎉", fail: "😔", awaited: "⏳", didnt_take: "📝" };

/**
 * Asks the learner has already closed or answered in this page load. The ask itself lives in the React Query
 * cache for the whole session, but this component is unmounted and mounted again whenever the learner leaves
 * Learn and comes back (or the setup flow hides it), and its own `closed` state started over each time, so the
 * sheet came back after "Later" and even after Save. Module state survives that remount. It resets on a
 * reload, which is when the server decides afresh (max 3 asks per exam, 3 days apart).
 */
const handledAsks = new Set<string>();
/**
 * "How did your exam go?" (phase 159-1): one sheet on Learn once an exam the learner joined has taken place.
 * The server decides when to ask (max 3 times per exam, 3 days apart), so this just shows what it is given.
 * "Later" closes it with no request; the next ask comes from the server. Self-reported: it changes nothing else.
 * BottomSheet on phones, Modal on desktop, like the other sheets.
 */
export default function ExamOutcomeSheet() {
  const t = useTranslations("ExamOutcome");
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const titleId = useId();
  const Container = useMemo(() => (isMobile ? BottomSheet : Modal), [isMobile]);
  const { data: ask } = useExamOutcomeAsk(!!user);
  const save = useSubmitExamOutcome();
  const [closed, setClosed] = useState(false);
  const [outcome, setOutcome] = useState<ExamOutcome | null>(null);
  const [marks, setMarks] = useState("");

  if (!ask) return null;
  const askKey = `${ask.exam.id}|${ask.exam_date}`;
  const open = !closed && !handledAsks.has(askKey);
  const dismiss = () => {
    handledAsks.add(askKey);
    setClosed(true);
  };

  const withMarks = outcome === "pass" || outcome === "fail";
  const marksNumber = marks.trim() === "" ? undefined : Number(marks);
  const marksValid = marksNumber === undefined || (Number.isFinite(marksNumber) && marksNumber >= 0 && marksNumber <= 1000);
  const canSave = outcome !== null && (!withMarks || marksValid) && !save.isPending;
  const examName = ask.exam.short_name || ask.exam.name;

  const onSave = () => {
    if (!outcome || !canSave) return;
    const sendMarks = withMarks ? marksNumber : undefined;
    save.mutate(
      { exam: ask.exam.id, outcome, marks: sendMarks },
      {
        onSuccess: () => {
          trackEvent("Exam Outcome Reported", { outcome, exam: examName, marks_given: sendMarks !== undefined });
          dismiss();
        },
      },
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <Container isOpen={open} onClose={() => dismiss()} maxWidth={isMobile ? "max-w-full" : "max-w-[420px]"}>
          <div role="dialog" aria-modal="true" aria-labelledby={titleId} className={isMobile ? "flex max-h-[90dvh] flex-col" : "flex flex-col"}>
            <div className="sticky top-0 z-10 shrink-0 border-b border-[var(--border-gray-subtle)] bg-white px-4 pt-2 pb-3 md:px-5 md:pt-4 md:pb-3">
              {isMobile && <span aria-hidden="true" className="mx-auto mb-2 block h-1 w-10 rounded-full bg-[var(--border-gray-subtle)]" />}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 id={titleId} className="heading-large !font-bold text-surface-gray-normal">
                    {t("title", { exam: examName })}
                  </h2>
                  <p className="mt-1 body-small !font-medium text-surface-gray-muted">{t("subtitle")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss()}
                  aria-label={t("later")}
                  className="-mr-1.5 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-surface-gray-normal hover:bg-[var(--background-gray-subtle)]"
                >
                  <X size={isMobile ? 22 : 24} strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className={isMobile ? "min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4" : "px-5 pt-3 pb-4"}>
              <div role="radiogroup" aria-labelledby={titleId} className="flex flex-col gap-2">
                {OPTIONS.map((o) => {
                  const selected = outcome === o;
                  return (
                    <button
                      key={o}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setOutcome(o)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-[12px] border-[1.5px] px-3 py-2.5 text-left body-medium !font-semibold transition-colors active:scale-[0.99] ${
                        selected
                          ? "border-[var(--color-brand)] bg-[var(--color-primary-bg-soft)] text-[var(--color-brand-dark)]"
                          : "border-[var(--border-gray-subtle)] bg-white text-surface-gray-normal"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[18px] ${
                          selected ? "bg-white" : "bg-[var(--background-gray-subtle)]"
                        }`}
                      >
                        {OPTION_ICON[o]}
                      </span>
                      <span className="min-w-0 flex-1">{t(`option.${OPTION_KEY[o]}`)}</span>
                      <span
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          selected
                            ? "border-[var(--color-brand)] bg-[var(--color-brand)] text-white"
                            : "border-[var(--border-gray-subtle)] bg-white"
                        }`}
                      >
                        {selected && <Check size={12} strokeWidth={3.5} />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {withMarks && (
                <label className="mt-3 block">
                  <span className="body-small !font-semibold text-surface-gray-muted">{t("marksLabel")}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={1000}
                    step="0.5"
                    value={marks}
                    onChange={(e) => setMarks(e.target.value)}
                    placeholder={t("marksPlaceholder")}
                    aria-invalid={!marksValid}
                    className="mt-1.5 w-full rounded-[12px] border-[1.5px] border-[var(--border-gray-subtle)] bg-white px-4 py-3 body-medium !font-semibold text-surface-gray-normal outline-none focus:border-[var(--color-brand)]"
                  />
                </label>
              )}

              {save.isError && <p role="alert" className="mt-3 body-small !font-medium text-[var(--color-danger)]">{t("error")}</p>}
            </div>

            <div className="sticky bottom-0 z-10 shrink-0 border-t border-[var(--border-gray-subtle)] bg-white px-4 py-3 md:px-5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => dismiss()}
                  className="cursor-pointer rounded-md px-4 py-2.5 body-medium !font-semibold text-surface-gray-muted"
                >
                  {t("later")}
                </button>
                <div className="flex-1">
                  <MainButton text={t("save")} showIcon={false} size="md" fullWidth loading={save.isPending} disabled={!canSave} onClick={onSave} />
                </div>
              </div>
            </div>
          </div>
        </Container>
      )}
    </AnimatePresence>
  );
}
