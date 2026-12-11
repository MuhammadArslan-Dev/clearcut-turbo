"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import Image from "next/image";
import { ChevronRight, Crown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Card } from "@clearcut/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import MobilePageHeader from "@/components/layout/MobilePageHeader";
import DailyTestBand from "@/components/features/daily-tests/DailyTestBand";
import DailyTestTodayCard from "@/components/features/daily-tests/DailyTestTodayCard";
import DailyTestHistoryRow from "@/components/features/daily-tests/DailyTestHistoryRow";
import Pagination from "@/components/ui/widgets/pagination/Pagination";
import { useDailyTestFlowNavigation } from "@/components/features/daily-tests/hooks/useDailyTestFlowNavigation";
import { useEnrollmentForCourse } from "@/components/features/daily-tests/hooks/useEnrollmentForCourse";
import { usePaywallsStore } from "@/components/features/PayWalls/usePaywallsStore";
import { useFreeCredits } from "@/components/features/free-credits/useFreeCredits";
import { useDailyTestHistory } from "@/components/features/daily-tests/hooks/useDailyTestHistory";
import { DailyTestHistoryItem } from "@/lib/api/dailyTests";
import { isUsableDailyTestId } from "@/components/features/daily-tests/testId";
import { logger } from "@/lib/sentry/sentry-logger";

// Same lazy-loaded interstitial the preparation/test-series shells mount.
const LockedContentModal = dynamic(() => import("@/components/features/PayWalls/LockedContentModal"), { ssr: false });

// 6 = two full rows of the desktop 3-column grid (lg); the phone list simply shows 6 per page too.
const PAGE_SIZE = 6;

export default function DailyTestHistoryPage() {
  const flow = useDailyTestFlowNavigation();
  const t = useTranslations("DailyTests");
  const params = useParams<{ courseId: string }>();
  const courseId = params.courseId;

  const { history, isError } = useDailyTestHistory(courseId);
  const [page, setPage] = useState(1);

  // API returns tests oldest-first; the design pins "Today's Test" at the top.
  // A row without a test id (CC-190) has nothing to open: every button on it would link to /null.
  const tests = useMemo(
    () => (history ? history.tests.filter((x) => isUsableDailyTestId(x.test_id)).reverse() : []),
    [history],
  );
  const rowsWithoutId = history ? history.tests.length - tests.length : 0;
  useEffect(() => {
    if (rowsWithoutId > 0) {
      logger.warn("Daily test history has rows without a test id", {
        tags: { module: "daily-tests" },
        extra: { courseId, rows: rowsWithoutId },
      });
    }
  }, [rowsWithoutId, courseId]);

  const today = dateKey(new Date());
  const todayTest = useMemo(() => tests.find((x) => x.test_date === today), [tests, today]);

  // Previous tests = the newest month's tests, minus today's (shown in its own card).
  const months = useMemo(() => Array.from(new Set(tests.map((x) => x.test_date.slice(0, 7)))), [tests]);
  const activeMonth = months[0] ?? "";
  const previousTests = useMemo(
    () => tests.filter((x) => x.test_date.startsWith(activeMonth) && x.test_date !== today),
    [tests, activeMonth, today],
  );

  const totalPages = Math.max(1, Math.ceil(previousTests.length / PAGE_SIZE));
  const pageTests = previousTests.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const course = useEnrollmentForCourse(courseId);
  const openPaywall = usePaywallsStore((s) => s.open);
  // Every Upgrade CTA opens the shared unlock modal; its "Unlock Now"
  // continues to the existing /payment/initiated flow.
  const goToUpgrade = () => {
    if (!course?.exam) return;
    openPaywall("daily-tests-locked-modal", course.exam, "daily_tests_page_clicked", course);
  };
  // Phase 169: the buttons below are real links; their `onX` handlers only tag the history origin (flow.markIntent)
  // so "Back" on the next page still pops this list. A locked test has no href: it opens the unlock modal.
  const attemptHref = (testId: number | string) => `/daily-test-attempt/${courseId}/${testId}`;
  const attemptAgainHref = (testId: number | string) => `${attemptHref(testId)}/new`;
  const resultHref = (testId: number | string) => `/daily-tests/${courseId}/${testId}`;
  const tag = (href: string) => () => flow.markIntent(href);

  const startTest = (test: DailyTestHistoryItem) => {
    if (test.locked) {
      goToUpgrade();
      return;
    }
    // Full-screen attempt experience lives outside daily-tests' own shell.
    flow.markIntent(attemptHref(test.test_id));
  };

  const pageTitle = t("list.pageTitle");

  const mobileHeader = <MobilePageHeader title={pageTitle} backHref="/dashboard" backLabel={t("list.backAria")} />;

  if (isError) {
    return (
      <>
        {mobileHeader}
        <div className="mx-auto max-w-[1100px] p-4 md:p-6">
          <p className="body-medium text-red-500">{t("list.loadFailed")}</p>
        </div>
      </>
    );
  }

  const isPaid = history?.is_paid ?? false;
  const examTitle = t("list.title", { exam: history?.exam.short_name ?? t("list.defaultExam") });

  return (
    <>
      {mobileHeader}
      <div className="mx-auto flex max-w-[1100px] flex-col gap-3 p-3 md:gap-4 md:p-6">
        {/* Desktop: blue hero band. Mobile uses the app bar above. */}
        <DailyTestBand title={pageTitle} subtitle={t("list.bandSubtitle")} />

        {/* Desktop: course card + Today's Test side by side, equal height. Phone: the same plain single-column stack as before. */}
        <div className={`flex flex-col gap-3 md:grid md:gap-4 ${history && !todayTest ? "md:grid-cols-1" : "md:grid-cols-2"}`}>
        {/* Exam-identity header card: logo + title + free-tests meter + Upgrade. */}
        <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="12px" borderRadius={8} className="!h-auto md:!rounded-lg md:!p-5">
          <div className="flex flex-col gap-3 md:h-full md:justify-between md:gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-3 md:gap-4">
              {history?.exam.logo_url ? (
                <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full md:h-16 md:w-16">
                  <Image src={history.exam.logo_url} alt={history.exam.short_name} fill className="object-contain" unoptimized />
                </div>
              ) : (
                <div className="h-11 w-11 shrink-0 rounded-full bg-gray-100 md:h-16 md:w-16" />
              )}
              <span className="hidden h-12 w-px shrink-0 bg-surface-gray-muted/20 md:block" aria-hidden="true" />
              <div className="min-w-0">
                {/* h2: the single h1 is the mobile app bar / desktop band title. */}
                <h2 className="heading-xlarge !font-bold leading-tight text-surface-gray-normal">
                  <span className="heading-small block md:hidden">{examTitle}</span>
                  <span className="heading-large hidden md:inline">{examTitle}</span>
                </h2>
                <p className="body-large mt-0.5 text-surface-gray-muted">
                  <span className="body-medium block md:hidden">{history?.exam.name ?? ""}</span>
                  <span className="body-medium hidden md:inline">{history?.exam.name ?? ""}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 md:gap-5">
              <FreeTestsMeter exam={history?.exam.short_name} paid={isPaid} />
              {history && !isPaid && (
                <button
                  type="button"
                  onClick={goToUpgrade}
                  className="flex shrink-0 items-center gap-1.5 heading-small !font-bold text-brand underline underline-offset-4 cursor-pointer"
                >
                  <Crown className="h-4 w-4 md:h-[18px] md:w-[18px]" />
                  <span className="body-medium !font-bold md:hidden">{t("list.upgrade")}</span>
                  <span className="body-medium hidden !font-bold md:inline">{t("list.upgrade")}</span>
                </button>
              )}
              {isPaid && (
                <Link
                  href="/dashboard/profile"
                  className="body-small shrink-0 !font-semibold text-[var(--color-success-strong)] cursor-pointer"
                >
                  {t("upsell.premiumActive")}
                </Link>
              )}
            </div>
          </div>
        </Card>

        {/* Today's Test (rich, tier-tinted card) or its skeleton, in the row with the course card. */}
        {!history ? (
          <Skeleton className="h-40 w-full rounded-lg md:h-full md:min-h-40" />
        ) : (
          todayTest && (
            <DailyTestTodayCard
              test={todayTest}
              title={t("list.today")}
              onStart={() => startTest(todayTest)}
              startHref={todayTest.locked ? undefined : attemptHref(todayTest.test_id)}
              onViewResult={tag(resultHref(todayTest.test_id))}
              viewResultHref={resultHref(todayTest.test_id)}
              onAttemptAgain={tag(attemptAgainHref(todayTest.test_id))}
              attemptAgainHref={attemptAgainHref(todayTest.test_id)}
            />
          )
        )}
        </div>

        {/* Loading skeletons */}
        {!history ? (
          <div className="flex flex-col gap-3 md:gap-4">
            <Skeleton className="h-14 w-full rounded-md" />
            <div className="flex flex-col gap-3 md:grid md:grid-cols-2 md:gap-4 lg:grid-cols-3">
              <Skeleton className="h-20 w-full rounded-lg md:h-32" />
              <Skeleton className="h-20 w-full rounded-lg md:h-32" />
              <Skeleton className="h-20 w-full rounded-lg md:h-32 hidden lg:block" />
            </div>
          </div>
        ) : (
          <>
            {/* Calm "unlock previous tests" banner (free users). */}
            {!isPaid && (
              <button
                type="button"
                onClick={goToUpgrade}
                className="flex min-h-[48px] w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left cursor-pointer md:min-h-[44px] md:gap-3 md:px-5 md:py-1.5"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, color-mix(in srgb, var(--color-gold) 14%, white), color-mix(in srgb, var(--color-gold) 10%, white))",
                  borderColor: "color-mix(in srgb, var(--color-gold) 38%, white)",
                }}
              >
                <span
                  className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-md md:h-8 md:w-8"
                  style={{ backgroundColor: "color-mix(in srgb, var(--color-gold) 24%, white)" }}
                >
                  <Crown className="h-4 w-4 text-[var(--color-gold)] md:h-[18px] md:w-[18px]" />
                </span>
                <span className="heading-large flex-1 !font-bold text-[var(--color-highlight-yellow-text)]">
                  <span className="body-medium block !font-bold md:hidden">{t("list.unlockBanner")}</span>
                  <span className="body-large hidden !font-bold md:inline">{t("list.unlockBanner")}</span>
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-[var(--color-highlight-yellow-text)]" />
              </button>
            )}

            {/* Previous tests */}
            {previousTests.length === 0 ? (
              !todayTest && <p className="body-medium text-surface-gray-muted">{t("list.noTests")}</p>
            ) : (
              <>
                <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 md:items-stretch md:gap-4 lg:grid-cols-3">
                  {pageTests.map((test) => (
                    <DailyTestHistoryRow
                      key={test.test_id}
                      test={test}
                      title={t("list.defaultExam")}
                      onAttempt={() => startTest(test)}
                      attemptHref={test.locked ? undefined : attemptHref(test.test_id)}
                      onViewHistory={tag(resultHref(test.test_id))}
                      viewHistoryHref={resultHref(test.test_id)}
                      onAttemptAgain={tag(attemptAgainHref(test.test_id))}
                      attemptAgainHref={attemptAgainHref(test.test_id)}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="mt-1 flex flex-col items-center justify-between gap-3 md:flex-row">
                    <p className="body-small text-surface-gray-muted">
                      {t("list.showing", {
                        from: (page - 1) * PAGE_SIZE + 1,
                        to: Math.min(page * PAGE_SIZE, previousTests.length),
                        total: previousTests.length,
                      })}
                    </p>
                    <Pagination page={page} totalPages={totalPages} onChange={setPage} />
                  </div>
                )}
              </>
            )}
          </>
        )}

        <LockedContentModal />
      </div>
    </>
  );
}

/**
 * "4 of 5 free tests left" chip + green progress bar. Renders nothing outside
 * the free-credits treatment (or for paid users), so every other user's header
 * is unchanged. Reuses the shared free-credits data source.
 */
function FreeTestsMeter({ exam, paid }: { exam: string | null | undefined; paid?: boolean }) {
  const t = useTranslations("DailyTests");
  const { credits } = useFreeCredits(exam, { skip: paid });
  if (!credits.active || credits.limit <= 0) return null;
  const pct = Math.round((Math.max(0, credits.remaining) / credits.limit) * 100);
  return (
    <>
    <div className="min-w-0 flex-1">
      <span
        className="inline-block max-w-full truncate whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs !font-bold leading-[1.6] sm:text-sm md:px-3 md:py-0.5"
        style={{ backgroundColor: "color-mix(in srgb, var(--color-success) 14%, white)", color: "var(--color-success-strong)" }}
      >
        {t("list.freeTestsLeft", { remaining: Math.max(0, credits.remaining), limit: credits.limit })}
      </span>
      <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full">
        <span className="absolute inset-0 rounded-full bg-surface-gray-muted/15" aria-hidden="true" />
        <span
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${pct}%`, backgroundImage: "linear-gradient(90deg, var(--color-success-highlight), var(--color-success))" }}
          aria-hidden="true"
        />
      </div>
    </div>
    {/* Divider before the Upgrade link — only when the meter shows. */}
    <span className="h-12 w-px shrink-0 bg-surface-gray-muted/20" aria-hidden="true" />
    </>
  );
}

function dateKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
