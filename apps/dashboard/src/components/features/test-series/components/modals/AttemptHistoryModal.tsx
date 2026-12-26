import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";
import { useIsMobile } from "@/hooks/useIsMobile";
import { AnimatePresence } from "framer-motion";
import React, { useMemo } from "react";
import { ArrowLeft, ChevronsRight, FileText, Info, X } from "lucide-react";
import { useTestSeriesModalStore } from "../../store/useTestSeriesModalStore";
import { ChartSuccessBarIcon } from "@/components/ui/icons";
import Text from "@clearcut/ui/text";
import { Button } from "@clearcut/ui/button";
import { getAttemptsHistory } from "@/lib/tests/getExam";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTestListDataStore } from "../../store/useTestListDataStore";
import { useQueryParams } from "@/hooks/useQueryParams/useQueryParam";
import { useExamModalStore } from "@/components/features/exam/store/useExamModalStore";
import { useFlowNavigation } from "@/hooks/navigation/useFlowNavigation";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));

/**
 * "Your attempts" modal of a chapter / sectional / full-length test (client-approved redesign 2026-12-11,
 * docs/exam-page-design): icon header with the test meta, one card per attempt (newest first) with the score,
 * a thin score bar, a cutoff chip and View Report, then Go back / Re-attempt side by side (stacked on a phone,
 * Re-attempt first) with the note underneath.
 */
export default function AttemptHistoryModal() {
  const { isOpen, closeModal, stack, open, test, sectionId } = useTestSeriesModalStore();
  const t = useTranslations("testListContent");
  const { paper } = useTestListDataStore();
  const { get } = useQueryParams();

  const testType = get("testType");

  const isMobile = useIsMobile();
  const flow = useFlowNavigation();
  const { courseId } = useParams();

  /* =======================
     Query
  ======================== */

  const { data, isLoading } = useQuery<any>({
    queryKey: ["test-attempt-history", test?.id, courseId, sectionId, paper?.id],

    enabled: !!test?.id,

    queryFn: async () => {
      const res = await getAttemptsHistory(
        `course_id=${courseId}&paper_id=${paper?.id}&test_id=${test?.id}&section_id=${sectionId}&type=${testType === "sectional-tests" ? "sectional" : testType === "chapter-tests" ? "chapter" : "full-length"}`,
      );

      return res.data;
    },

    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 60,

    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    retry: 1,
  });

  /* =======================
     Modal State
  ======================== */

  const active = stack[stack.length - 1];

  const Container = useMemo(() => (isMobile ? BottomSheet : Modal), [isMobile]);

  const handleClose = () => {
    closeModal("attempt-history");
  };

  // Newest attempt first (attempt_number when the API sends it, else the list order).
  const attempts = useMemo(() => {
    const list: any[] = Array.isArray(data) ? data : [];
    // Oldest first, so an attempt without a number (one left unfinished never gets `attempt_number`)
    // continues after the previous one instead of taking its list position and colliding with a real "Attempt 4".
    const oldestFirst = [...list].sort((x, y) => Number(x?.id ?? 0) - Number(y?.id ?? 0));
    let last = 0;
    return oldestFirst
      .map((a) => {
        const n = Number(a?.attempt_number) || last + 1;
        last = Math.max(last, n);
        return { a, n };
      })
      .sort((x, y) => y.n - x.n);
  }, [data]);

  if (!isOpen || active !== "attempt-history") return null;

  const baseSubtitle =
    testType === "chapter-tests"
      ? `${(test as any)?.metadata?.section_name ?? ""} > ${(test as any)?.metadata?.chapter_name ?? ""}`
      : testType === "sectional-tests"
        ? ((test as any)?.metadata?.section_name ?? "")
        : "";
  // "60 questions · 30 min" comes from the attempts themselves (they carry the test's size and duration).
  const first = attempts[0]?.a;
  const questions = Number(first?.result?.total_questions ?? first?.total_questions ?? 0);
  const minutes = Math.round(Number(first?.total_duration_seconds ?? 0) / 60);
  const meta = questions > 0 && minutes > 0 ? t("sectionalTestAttempts.meta", { questions, minutes }) : "";
  const subtitle = [baseSubtitle, meta].filter(Boolean).join(" · ");

  const title =
    testType === "chapter-tests"
      ? t("testCard.chapterTitle", { number: test?.order! })
      : testType === "full-length-papers"
        ? t("sectionalTestModal.fullLengthTest", { number: test?.order! })
        : t("sectionalTestModal.sectionTest", { number: test?.order! });

  return (
    <AnimatePresence>
      <Container isHeader={false} isOpen={isOpen} maxWidth="md:max-w-[440px]" onClose={() => handleClose()}>
        <div className="flex max-h-[90dvh] flex-col bg-white">
          {/* Header */}
          <div className="flex items-start gap-3 px-5 pb-4 pt-5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-bg-soft)] text-brand">
              <FileText size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <Text as="h2" variant="heading-small" weight="bold" color="gray-normal">
                {title}
              </Text>
              {subtitle && (
                <Text as="p" variant="body-small" color="gray-muted" className="mt-0.5">
                  {subtitle}
                </Text>
              )}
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

          {/* Attempts */}
          <div className="min-h-0 flex-1 overflow-y-auto border-t border-gray-100 px-5 pb-4 pt-4">
            <Text as="p" variant="body-small" weight="semibold" color="gray-muted" className="mb-3 uppercase tracking-wide">
              {t("sectionalTestAttempts.yourAttempts")}
            </Text>
            {isLoading ? (
              <ContentSkeleton />
            ) : attempts.length > 0 ? (
              <div className="flex flex-col gap-3">
                {attempts.map(({ a, n }) => (
                  <AttemptCard
                    key={a?.uuid ?? n}
                    number={n}
                    attempt={a}
                    onViewReport={() => {
                      handleClose();
                      useExamModalStore.getState().open("exam-report", { examId: a.uuid! });
                    }}
                    onResume={() => {
                      // Same attempt, same saved answers; no new attempt is created.
                      handleClose();
                      flow.push(`/exam/${a.uuid}`);
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-gray-500">No attempts found.</div>
            )}
          </div>

          {/* Footer */}
          <Footer
            close={() => handleClose()}
            retakeTest={() => {
              handleClose();

              open("pre-test-confirmation", {
                test: test,
                sectionId: sectionId,
              });
            }}
          />
        </div>
      </Container>
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                               SKELETON UI                                  */
/* -------------------------------------------------------------------------- */

const ContentSkeleton = () => (
  <div className="flex animate-pulse flex-col gap-3">
    {[1, 2].map((item) => (
      <div key={item} className="h-[100px] rounded-lg bg-gray-100" />
    ))}
  </div>
);

/* -------------------------------------------------------------------------- */
/*                               ATTEMPT CARD                                 */
/* -------------------------------------------------------------------------- */

const AttemptCard = ({
  number,
  attempt,
  onViewReport,
  onResume,
}: {
  number: number;
  attempt: any;
  onViewReport: () => void;
  onResume: () => void;
}) => {
  const t = useTranslations("testListContent");
  const r = attempt?.result ?? {};

  // Left without pressing End: the attempt is still open on the server (phase 171). It has no score yet,
  // so it gets Resume instead of View Report, as long as it has time left.
  if (attempt?.status === "in_progress") {
    const left = Number(attempt?.total_duration_seconds ?? 0) - Number(attempt?.time_used_seconds ?? 0);
    // The server says whether answers can still be saved (same window as the exam page enforces); time left alone is the fallback.
    const canResume = typeof attempt?.can_resume === "boolean" ? attempt.can_resume : left > 0;
    return (
      <div className="rounded-lg border border-gray-200 bg-white p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-[var(--color-primary-bg-soft)] px-2 py-0.5 body-xsmall !font-semibold text-brand">
              {t("sectionalTestAttempts.attempt", { number })}
            </span>
            <span className="rounded-md bg-[color-mix(in_srgb,var(--icon-notice-subtle)_12%,white)] px-2 py-0.5 body-xsmall !font-semibold text-[var(--icon-notice-normal)]">
              {canResume ? t("sectionalTestAttempts.inProgress") : t("sectionalTestAttempts.timeOver")}
            </span>
          </div>
          {canResume && (
            <Button onClick={onResume} size="sm" sx={{ borderRadius: "8px" }}>
              <span className="flex items-center gap-2">
                <span>{t("sectionalTestAttempts.resume")}</span>
                <ChevronsRight size={14} aria-hidden="true" />
              </span>
            </Button>
          )}
        </div>
      </div>
    );
  }

  // Marks when the scorer sent them, else the correct-answer count (attempts from before the scorer).
  const scored = r?.max_marks != null;
  const score = scored ? Number(r.marks ?? 0) : Number(r?.correct ?? 0);
  const max = scored ? Number(r.max_marks) : Number(r?.total_questions ?? attempt?.total_questions ?? 0);
  const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((score / max) * 100))) : 0;
  // Pass / below cutoff, from the scorer; nothing is shown for an attempt that has no cutoff.
  const hasCutoff = r?.cutoff != null;
  const passed = hasCutoff && score >= Number(r.cutoff);

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-[var(--color-primary-bg-soft)] px-2 py-0.5 body-xsmall !font-semibold text-brand">
              {t("sectionalTestAttempts.attempt", { number })}
            </span>
            {hasCutoff && (
              <span
                className={`rounded-md px-2 py-0.5 body-xsmall !font-semibold ${
                  passed
                    ? "bg-[var(--color-success-bg-soft)] text-[var(--icon-positive-normal)]"
                    : "bg-[color-mix(in_srgb,var(--icon-notice-subtle)_12%,white)] text-[var(--icon-notice-normal)]"
                }`}
              >
                {passed ? t("sectionalTestAttempts.aboveCutoff") : t("sectionalTestAttempts.belowCutoff")}
              </span>
            )}
          </div>
          <p className="mt-2 flex items-baseline gap-1 tabular-nums">
            <span className="heading-medium !font-bold text-surface-gray-normal">{fmt(score)}</span>
            <span className="body-medium text-surface-gray-muted">/ {fmt(max)}</span>
          </p>
        </div>

        <Button onClick={onViewReport} variant="outlined" color="gray" size="sm" sx={{ borderRadius: "8px" }}>
          <span className="flex items-center gap-2">
            <span>{t("sectionalTestAttempts.viewReport")}</span>
            <ChartSuccessBarIcon color="var(--icon-gray-normal)" width={12} variant="graph-bar" />
          </span>
        </Button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-gray-bg-soft)]" role="presentation">
          <div className="h-full rounded-full bg-[var(--color-brand)]" style={{ width: `${pct}%` }} />
        </div>
        <span className="body-xsmall w-9 text-right tabular-nums text-surface-gray-muted">{pct}%</span>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                  FOOTER                                    */
/* -------------------------------------------------------------------------- */

const Footer = ({ retakeTest, close }: { retakeTest: () => void; close: () => void }) => {
  const t = useTranslations("testListContent");
  const { get } = useQueryParams();

  const testType = get("testType");
  // Short on purpose: "Re-attempt Chapter Test" did not fit next to "Go back" and broke onto two lines. The page
  // behind the modal already says which kind of test this is.
  const buttonText = testType === "full-length-papers" ? "Paper" : "Test";

  return (
    <div className="shrink-0 border-t border-gray-100 bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
      {/* Go back is first in the DOM; on a phone the column is reversed so Re-attempt sits on top. */}
      {/* Side by side the buttons used to get equal halves, which cut "Re-attempt Chapter Test" (the Button
          never wraps and clips overflow). Go back takes only its own width, Re-attempt takes the rest and
          may wrap onto two lines for the longer Hindi / Marathi text. */}
      <div className="flex flex-col-reverse gap-2 md:flex-row">
        <div className="md:w-auto md:shrink-0">
          <Button variant="soft" color="gray" size="lg" fullWidth onClick={() => close()} sx={{ borderRadius: "10px" }}>
            <span className="flex items-center gap-2">
              <ArrowLeft size={18} aria-hidden="true" />
              <span>{t("goBack")}</span>
            </span>
          </Button>
        </div>
        <div className="min-w-0 md:flex-1">
          <Button
            size="lg"
            fullWidth
            onClick={() => retakeTest()}
            className="!whitespace-normal text-center"
            sx={{ borderRadius: "10px" }}
          >
            <span className="flex items-center justify-center gap-2">
              <span>{t("sectionalTestAttempts.reattemptButton", { type: buttonText })}</span>
              <ChevronsRight size={18} aria-hidden="true" />
            </span>
          </Button>
        </div>
      </div>
      <p className="body-xsmall mt-3 flex items-center justify-center gap-1.5 text-center text-surface-gray-muted">
        <Info size={14} className="shrink-0" aria-hidden="true" />
        <span>{t("sectionalTestAttempts.reattemptNote")}</span>
      </p>
    </div>
  );
};
