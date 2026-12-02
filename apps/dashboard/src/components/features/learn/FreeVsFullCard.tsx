"use client";

import { useState } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { useRouter } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics/browser";
import { getPriceForVariant } from "@/lib/payment/examPriceOverrides";
import { trialDaysLeft } from "@/lib/status/trialDaysLeft";
import { useFreeCredits } from "@/components/features/free-credits/useFreeCredits";
import { LEARN_CARD } from "./styles";
import { useLearnCourse, useLearnProgress } from "./useLearnCourse";

/**
 * Learn page "Free vs Full course" (Design #11, payment option D) - the Buy block, moved here from inside
 * the course card. Same visibility rule as the old buy block (`unlockFor` in MyCoursesWrapTwo): a level is
 * picked and the course is not paid. Same click: `Purchase Intent Initiated` (`learn_dashboard`) -> the
 * payment page. Real numbers only: chapters / tests of the course (progress summary), free credits of the
 * HTET treatment, the one monthly price, and - on a trial - the days left (`trialDaysLeft`).
 * A row whose number is not known yet is left out rather than guessed.
 */
export default function FreeVsFullCard() {
  const t = useTranslations("DashboardHome");
  const router = useRouter();
  const { course } = useLearnCourse();
  const progress = useLearnProgress(course);
  const paid = course?.status === "active";
  const { credits } = useFreeCredits(course?.exam?.short_name, { skip: paid });
  const [going, setGoing] = useState(false);

  if (!course?.group_code || !course.stage_id || paid) return null;

  const price = getPriceForVariant("1month", null, course.exam?.short_name ?? undefined);
  const renew = course.status === "expired";
  const trial = course.status === "trial";
  const chapters = progress?.chapters_total ?? 0;
  const tests = progress?.tests_total ?? 0;
  const freeTests = credits.active && credits.limit > 0 ? t("fvfFreeTests", { count: credits.limit }) : t("fvfLimited");

  const rows: { label: string; free: React.ReactNode; full: React.ReactNode }[] = [];
  if (chapters > 0) rows.push({ label: t("fvfChapters"), free: t("fvfLimited"), full: t("fvfAll", { count: chapters }) });
  if (tests > 0) rows.push({ label: t("fvfTests"), free: freeTests, full: String(tests) });
  rows.push({
    label: t("fvfDaily"),
    free: <Check size={16} strokeWidth={3} className="mx-auto text-[var(--color-success)]" aria-label="✓" />,
    full: <Check size={16} strokeWidth={3} className="mx-auto text-[var(--color-success)]" aria-label="✓" />,
  });

  const buy = async () => {
    if (going) return;
    setGoing(true);
    trackEvent("Purchase Intent Initiated", { entry_point: "learn_dashboard", product_id: course.exam?.short_name ?? "" });
    router.push(
      `/payment/initiated?exam_id=${course.group_code}&course_name=${course.exam?.short_name}&source=my_courses_card_clicked`,
    );
  };

  return (
    <section className={LEARN_CARD} data-testid="free-vs-full-card" aria-label={t("fvfTitle")}>
      <div className="flex items-center gap-2">
        <h2 className="heading-medium !font-bold text-surface-gray-normal min-w-0 flex-1">{t("fvfTitle")}</h2>
        {trial && (
          <span className="body-xsmall shrink-0 !font-bold text-amber-600">{t("fvfTrial", { days: trialDaysLeft(course.created_at) })}</span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-[1.3fr_1fr_1fr] overflow-hidden rounded-xl border border-gray-200 body-small">
        <div className="bg-[var(--color-background-gray-subtle)] p-2" />
        <div className="bg-[var(--color-background-gray-subtle)] p-2 text-center !font-bold">{t("fvfFree")}</div>
        <div className="bg-[var(--color-success-bg-soft)] p-2 text-center !font-bold text-[var(--color-success-strong)]">{t("fvfFull")}</div>
        {rows.map((r) => (
          <div key={r.label} className="contents">
            <div className="border-t border-gray-200 p-2 !font-normal text-surface-gray-subtle">{r.label}</div>
            <div className="border-t border-gray-200 p-2 text-center !font-normal">{r.free}</div>
            <div className={clsx("border-t border-gray-200 p-2 text-center !font-bold")}>{r.full}</div>
          </div>
        ))}
      </div>

      <div className="mt-3">
        <MainButton
          fullWidth
          size="md"
          color="success"
          showShimmer
          loading={going}
          text={t(renew ? "fvfRenew" : "fvfBuy", { price })}
          rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
          onClick={buy}
        />
      </div>
    </section>
  );
}
