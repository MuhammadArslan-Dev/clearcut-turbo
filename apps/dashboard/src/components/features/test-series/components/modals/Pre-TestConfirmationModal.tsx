import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";
import { useIsMobile } from "@/hooks/useIsMobile";
import { AnimatePresence } from "framer-motion";
import React, { useMemo } from "react";
import { ArrowLeft, Bookmark, Calculator, CheckCheck, ChevronsRight, FileText, Flame, ListChecks, ShieldCheck, Timer, X } from "lucide-react";
import { useTestSeriesModalStore } from "../../store/useTestSeriesModalStore";
import { Button } from "@clearcut/ui/button";
import Text from "@clearcut/ui/text";
import { useTranslations } from "next-intl";
import { useQueryParams } from "@/hooks/useQueryParams/useQueryParam";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";
import { trackEvent } from "@/lib/analytics/browser";
import FreeCreditStartNote from "@/components/features/free-credits/FreeCreditStartNote";
import { testTypeOfTab } from "@/lib/freeCredits/ui";

/**
 * "Start test" confirmation (client-approved redesign 2026-12-11, docs/exam-page-design): compact header,
 * three detail tiles (questions / time / marking), a "Before you start" card with the three instructions, then
 * Go back and Start side by side (stacked on a phone, Start first) with the coverage note underneath.
 */
export default function PreTestConfirmationModal() {
  const { isOpen, test, closeModal, stack } = useTestSeriesModalStore();
  const isMobile = useIsMobile();
  const t = useTranslations("testListContent");
  const { get } = useQueryParams();
  const { exam } = useGetCurrentCourseStore();

  const active = stack[stack.length - 1];
  const Container = useMemo(() => (isMobile ? BottomSheet : Modal), [isMobile]);

  const testType = get("testType");
  const testAny = test as any;

  const modalTitle =
    testType === "chapter-tests"
      ? t("testCard.chapterTitle", { number: test?.order! })
      : testType === "full-length-papers"
        ? t("sectionalTestModal.fullLengthTest", { number: test?.order! })
        : t("sectionalTestModal.sectionTest", { number: test?.order! });

  // Title is always the test number; the subtitle is the scope the test covers:
  // chapter test -> chapter name, sectional test -> section name,
  // full-length paper -> the exam/course itself.
  const modalSubtitle =
    testType === "chapter-tests"
      ? (testAny?.metadata?.chapter_name ?? testAny?.metadata?.section_name ?? "—")
      : testType === "full-length-papers"
        ? (exam?.name ?? exam?.short_name ?? "—")
        : (testAny?.metadata?.section_name ?? "—");

  return (
    <AnimatePresence>
      {isOpen && active === "pre-test-confirmation" && (
        <Container isHeader={false} isOpen={isOpen} maxWidth="md:max-w-[520px]" onClose={() => closeModal("pre-test-confirmation")}>
          <div className="flex max-h-[90dvh] flex-col bg-white">
            {/* Header */}
            <div className="flex items-start gap-3 px-5 pb-4 pt-5">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-bg-soft)] text-brand">
                <FileText size={20} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <Text as="h2" variant="heading-small" weight="bold" color="gray-normal">
                  {modalTitle}
                </Text>
                <Text as="p" variant="body-small" color="gray-muted" className="mt-0.5">
                  {modalSubtitle}
                </Text>
              </div>
              <button
                type="button"
                onClick={() => closeModal("pre-test-confirmation")}
                aria-label="Close"
                className="-mr-1.5 -mt-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-surface-gray-muted hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <Content />
            <Footer />
          </div>
        </Container>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  CONTENT                                   */
/* -------------------------------------------------------------------------- */

const Content = () => {
  const t = useTranslations("testListContent");
  const { get } = useQueryParams();
  const { test } = useTestSeriesModalStore();

  const testType = get("testType");
  const testAny = test as any;

  let totalQ: number;
  let totalTime: { h: number; m: number };

  if (testType === "chapter-tests") {
    totalQ = testAny?.number_of_questions ?? 10;
    totalTime = { h: 0, m: 10 }; // chapter tests are always 10 mins
  } else if (testType === "full-length-papers") {
    totalQ = 150;
    totalTime = { h: 2, m: 30 };
  } else {
    // sectional-tests
    totalQ = testAny?.number_of_questions ?? 30;
    const mins = testAny?.total_time ? Math.round(testAny.total_time / 60) : 30;
    totalTime = { h: Math.floor(mins / 60), m: mins % 60 };
  }

  const timeValue =
    totalTime.h > 0
      ? t("sectionalTestModal.timeHourMin", { hours: totalTime.h, minutes: totalTime.m })
      : t("sectionalTestModal.timeShort", { minutes: totalTime.m });

  return (
    <div className="min-h-0 flex-1 overflow-y-auto border-t border-gray-100 px-5 pb-4 pt-4">
      {/* Details */}
      <div className="grid grid-cols-3 gap-2">
        <Tile
          icon={<ListChecks size={20} aria-hidden="true" />}
          value={String(totalQ)}
          label={t("sectionalTestModal.tileQuestions")}
          sub={t("questionsInfo", { count: totalQ, marks: 1 })}
        />
        <Tile
          icon={<Timer size={20} aria-hidden="true" />}
          value={timeValue}
          label={t("sectionalTestModal.tileTime")}
        />
        <Tile
          icon={<Calculator size={20} aria-hidden="true" />}
          value="+1"
          label={t("sectionalTestModal.tileMarking")}
          sub={t("sectionalTestModal.noNegative")}
        />
      </div>

      {/* Instructions */}
      <div className="mt-4 rounded-lg border border-[color-mix(in_srgb,var(--border-gray-normal)_55%,white)] bg-white">
        <Text as="h3" variant="body-large" weight="semibold" color="gray-normal" className="px-4 pb-1 pt-3">
          {t("sectionalTestModal.beforeYouStart")}
        </Text>
        <ul className="divide-y divide-[color-mix(in_srgb,var(--border-gray-normal)_32%,white)] px-4 pb-1">
          <Instruction icon={<Bookmark size={16} aria-hidden="true" />} text={t("sectionalTestModal.instruction.saveMark")} />
          <Instruction icon={<ShieldCheck size={16} aria-hidden="true" />} text={t("sectionalTestModal.instruction.autoSave")} />
          <Instruction icon={<CheckCheck size={16} aria-hidden="true" />} text={t("sectionalTestModal.instruction.submitAnytime")} />
        </ul>
      </div>
    </div>
  );
};

const Tile = ({ icon, value, label, sub }: { icon: React.ReactNode; value: string; label: string; sub?: string }) => (
  <div className="flex min-h-[88px] flex-col items-center justify-center rounded-lg bg-[var(--color-primary-bg-soft)] px-1.5 py-2.5 text-center">
    <span className="text-brand">{icon}</span>
    <span className="heading-small mt-1 !font-bold leading-tight text-surface-gray-normal">{value}</span>
    <span className="body-xsmall !font-medium leading-tight text-surface-gray-normal">{label}</span>
    {sub && <span className="body-xsmall mt-0.5 leading-tight text-surface-gray-muted">{sub}</span>}
  </div>
);

const Instruction = ({ icon, text }: { icon: React.ReactNode; text: string }) => (
  <li className="flex items-start gap-3 py-2.5">
    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-[var(--color-primary-bg-soft)] text-brand">{icon}</span>
    <span className="body-medium text-surface-gray-normal">{text}</span>
  </li>
);

/* -------------------------------------------------------------------------- */
/*                                  FOOTER                                    */
/* -------------------------------------------------------------------------- */

const Footer = () => {
  const { test, sectionId, open, closeModal } = useTestSeriesModalStore();
  const t = useTranslations("testListContent");
  const { get } = useQueryParams();
  const { exam } = useGetCurrentCourseStore();
  const currentCourse = useGetCurrentCourseStore((s) => s.course);

  const testType = get("testType");
  const buttonText =
    testType === "sectional-tests"
      ? t("sectionalTestModal.startButton")
      : testType === "chapter-tests"
        ? t("sectionalTestModal.startButtonChapter")
        : t("sectionalTestModal.startButtonFullLength");

  return (
    <div className="shrink-0 border-t border-gray-100 bg-white px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
      {/* CC-196: "Uses 1 of your N free tests" - only for a credited, not yet started test of a user in the treatment. */}
      <div className="mb-3 empty:hidden">
        <FreeCreditStartNote
          exam={exam?.short_name}
          paid={currentCourse?.status === "active"}
          testType={testTypeOfTab(testType)}
          testRef={test?.id}
        />
      </div>

      {/* Go back is first in the DOM; on a phone the column is reversed so Start sits on top. */}
      <div className="flex flex-col-reverse gap-2 md:flex-row">
        <Button
          variant="soft"
          color="gray"
          size="lg"
          fullWidth
          onClick={() => closeModal("pre-test-confirmation")}
          sx={{ borderRadius: "10px" }}
        >
          <span className="flex items-center gap-2">
            <ArrowLeft size={18} aria-hidden="true" />
            <span>{t("goBack")}</span>
          </span>
        </Button>
        <Button
          size="lg"
          fullWidth
          // The same shimmer sweep the checkout / onboarding CTAs use: draws the eye to the one primary action.
          shimmer
          onClick={() => {
            closeModal("pre-test-confirmation");
            open("test-start-countdown", {
              test: test,
              sectionId: sectionId,
            });
            trackEvent("Test Started", {
              test_id: test?.id.toString(),
              test_session_id: "ts_xyz_12345",
            });
          }}
          sx={{ borderRadius: "10px" }}
        >
          <span className="flex items-center gap-2">
            <span>{buttonText}</span>
            <ChevronsRight size={18} aria-hidden="true" />
          </span>
        </Button>
      </div>

      <p className="body-xsmall mt-3 flex items-center justify-center gap-1.5 text-center text-surface-gray-muted">
        <Flame size={14} className="shrink-0" aria-hidden="true" />
        <span>{t("sectionalTestModal.coverageNote", { course: exam?.short_name! })}</span>
      </p>
    </div>
  );
};
