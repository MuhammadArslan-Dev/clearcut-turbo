import React, { useCallback, useMemo } from "react";
import { useExamModalStore } from "../../store/useExamModalStore";
import { useIsMobile } from "@/hooks/useIsMobile";
import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";
import { AnimatePresence } from "framer-motion";
import { ArrowLeft, ChevronsRight, CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { Button } from "@clearcut/ui/button";
import Text from "@clearcut/ui/text";
import { useExamSubmitStore } from "../../store/useExamSubmitStore";
import { useExamStore } from "../../store/useExamStore";
import { apiFetch } from "@/lib/api/client";
import { useTranslations } from "next-intl";
import { trackTestSubmitted } from "@/lib/analytics/testFunnel";
import { useQueryClient } from "@tanstack/react-query";
import { invalidateCutoffMeterQueries } from "@/components/features/preparation/hooks/useProgressCapabilities";

const endExamApi = async ({ examId }: { examId: string }) => {
  return apiFetch<{ data: { exam: { type: string | null }; result?: Record<string, number> | null } }>(
    `/v2/exam/end-exam/${examId}`,
    {
      method: "POST",
      cache: "no-store",
    },
  );
};

/**
 * Submit confirmation (client-approved redesign 2026-12-11, docs/exam-page-design): a compact header with an
 * icon, three scannable summary tiles (rows on phones) and two equal buttons — "Continue Test" is the safe
 * default, "Submit my answers" the clear danger action — with the re-attempt note underneath.
 */
export default function ExamEndConfirmationSheet() {
  const { isOpen, closeModal } = useExamModalStore();
  const isMobile = useIsMobile();
  const t = useTranslations("modals.examSubmission");
  const queryClient = useQueryClient();

  const { exam, language, getStats } = useExamStore();

  const Container = useMemo(() => (isMobile ? BottomSheet : Modal), [isMobile]);

  const { answered, total, review, notVisited } = getStats();
  // CC-210: a blank question (nothing picked) costs marks on a full length test with a negative blank rule.
  // Picking "Not attempted" counts as answered above, so it is never part of this number.
  const blank = Math.max(0, total - answered);
  const showBlankWarning = !!exam?.settings?.blank_deduction && blank > 0;

  const handleClose = useCallback(() => {
    closeModal("end-exam");
  }, [closeModal]);

  const endExam = useCallback(async () => {
    // The "checking your answers" animation (mainContent.tsx) plays while the request below is in flight, then
    // opens the report. begin() refuses when the timer expiry is already submitting.
    const started = useExamSubmitStore
      .getState()
      .begin({ courseCode: exam?.course?.group_code, examId: exam?.uuid, type: exam?.type }, getStats().total);
    handleClose();
    if (!started) return;

    // Reads the type from end-exam's own response, not exam?.type from the store: useGetExam only populates the
    // store once its query for THIS examId resolves, and "End Test" is reachable from the very first paint (it's
    // in the always-mounted layout Topbar, not gated behind MainContent's isLoading). Ending a test quickly could
    // read the PREVIOUS exam's leftover type, sending testType (and therefore which tab/section list renders) to
    // the wrong place after redirect.
    let examType: string | null = exam?.type ?? null;
    try {
      const res = await endExamApi({ examId: exam?.uuid! });
      examType = res.data.exam.type;
      trackTestSubmitted(exam, res, "manual", language);
      invalidateCutoffMeterQueries(queryClient, { test_type: exam?.type ?? undefined, test_id: exam?.uuid, course_id: exam?.course?.group_code });
    } catch (error) {
      console.error("End exam failed:", error);
    }
    useExamSubmitStore.getState().settle(examType);
  }, [handleClose, exam, language, getStats, queryClient]);

  return (
    <AnimatePresence>
      <Container isHeader={false} isOpen={isOpen} maxWidth="md:max-w-[480px]" onClose={() => handleClose()}>
        <div className="flex max-h-[90dvh] flex-col overflow-y-auto bg-white">
          {/* Header: icon, title + one-line subtitle, close */}
          <div className="flex items-start gap-3 px-5 pb-4 pt-5">
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${TONE.warning.box} ${TONE.warning.icon}`}>
              <TriangleAlert size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <Text as="h2" variant="heading-small" weight="bold" color="gray-normal">
                {t("title")}
              </Text>
              <Text as="p" variant="body-small" color="gray-muted" className="mt-0.5">
                {t("description")}
              </Text>
            </div>
            <button
              type="button"
              onClick={() => handleClose()}
              aria-label="Close"
              className="-mr-1.5 -mt-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-surface-gray-muted hover:bg-gray-100"
            >
              <X size={20} />
            </button>
          </div>

          {/* Summary: three tiles from md up, three rows on phones */}
          <div className="px-5 pb-5">
            <div className="hidden grid-cols-3 gap-2 md:grid" data-testid="submit-summary-tiles">
              <Tile
                tone="success"
                icon={<CircleCheck size={20} aria-hidden="true" />}
                label={t("tileAnswered")}
                value={`${answered} / ${total}`}
              />
              <Tile
                tone="danger"
                icon={<CircleAlert size={20} aria-hidden="true" />}
                label={t("tileUnanswered")}
                value={String(notVisited)}
              />
              <Tile
                tone="warning"
                icon={<TriangleAlert size={20} aria-hidden="true" />}
                label={t("tileMarked")}
                value={String(review)}
              />
            </div>
            <div className="flex flex-col gap-2 md:hidden" data-testid="submit-summary-rows">
              <Row tone="success" icon={<CircleCheck size={18} aria-hidden="true" />} text={t("answeredProgress", { answered, total })} />
              <Row tone="danger" icon={<CircleAlert size={18} aria-hidden="true" />} text={t("unanswered", { count: notVisited })} />
              <Row tone="warning" icon={<TriangleAlert size={18} aria-hidden="true" />} text={t("markedForReview", { count: review })} />
            </div>
          </div>

          {showBlankWarning && (
            <div className="px-5 pb-5" data-testid="blank-deduction-warning" role="alert">
              <Row tone="danger" icon={<CircleAlert size={18} aria-hidden="true" />} text={t("blankDeduction", { count: blank })} />
            </div>
          )}

          {/* Actions: Continue first (safe default), Submit second; stacked on phones, side by side from md */}
          <div className="border-t border-gray-100 px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
            <div className="flex flex-col gap-2 md:flex-row">
              <Button
                variant="soft"
                color="gray"
                size="lg"
                fullWidth
                onClick={() => handleClose()}
                sx={{ borderRadius: "12px" }}
              >
                <span className="flex items-center gap-2">
                  <ArrowLeft size={18} aria-hidden="true" />
                  <span>{t("continueButton")}</span>
                </span>
              </Button>
              <Button
                color="danger"
                size="lg"
                fullWidth
                onClick={() => {
                  endExam();
                }}
                sx={{ borderRadius: "12px" }}
              >
                <span className="flex items-center gap-2">
                  <span>{t("submitButton")}</span>
                  <ChevronsRight size={18} aria-hidden="true" />
                </span>
              </Button>
            </div>
            <p className="body-xsmall mt-3 flex items-center justify-center gap-1.5 text-center text-surface-gray-muted">
              <Info size={14} className="shrink-0" aria-hidden="true" />
              <span>{t("reattemptInfo")}</span>
            </p>
          </div>
        </div>
      </Container>
    </AnimatePresence>
  );
}

type Tone = "success" | "danger" | "warning";

const TONE: Record<Tone, { box: string; icon: string; value: string }> = {
  success: {
    box: "bg-[var(--color-success-bg-soft)]",
    icon: "text-[var(--icon-positive-normal)]",
    value: "text-[var(--icon-positive-normal)]",
  },
  danger: {
    box: "bg-[var(--color-danger-bg-soft)]",
    icon: "text-[var(--icon-negative-normal)]",
    value: "text-[var(--icon-negative-normal)]",
  },
  warning: {
    box: "bg-[color-mix(in_srgb,var(--icon-notice-subtle)_12%,white)]",
    icon: "text-[var(--icon-notice-normal)]",
    value: "text-[var(--icon-notice-normal)]",
  },
};

const Tile = ({ tone, icon, label, value }: { tone: Tone; icon: React.ReactNode; label: string; value: string }) => (
  <div className={`flex flex-col items-center gap-1 rounded-xl px-1 py-3 text-center ${TONE[tone].box}`}>
    <span className={TONE[tone].icon}>{icon}</span>
    <span className={`whitespace-nowrap text-[13px] leading-tight !font-medium ${TONE[tone].value}`}>{label}</span>
    <span className={`heading-small !font-bold tabular-nums ${TONE[tone].value}`}>{value}</span>
  </div>
);

const Row = ({ tone, icon, text }: { tone: Tone; icon: React.ReactNode; text: string }) => (
  <div className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 ${TONE[tone].box}`}>
    <span className={`shrink-0 ${TONE[tone].icon}`}>{icon}</span>
    <span className={`body-medium ${TONE[tone].value}`}>{text}</span>
  </div>
);
