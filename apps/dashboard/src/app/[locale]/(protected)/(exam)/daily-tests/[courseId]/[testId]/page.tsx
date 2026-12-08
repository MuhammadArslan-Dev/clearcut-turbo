"use client";

import { useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, CalendarDays, Clock, Eye, FileText, Lightbulb, RefreshCw, Trophy } from "lucide-react";
import { Card } from "@clearcut/ui/card";
import { Button } from "@clearcut/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import MobilePageHeader from "@/components/layout/MobilePageHeader";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import { useDailyTestFlowNavigation } from "@/components/features/daily-tests/hooks/useDailyTestFlowNavigation";
import { useDailyTestAttempts } from "@/components/features/daily-tests/hooks/useDailyTestAttempts";
import { SECONDS_PER_QUESTION } from "@/components/features/daily-tests/constants";
import { isUsableDailyTestId } from "@/components/features/daily-tests/testId";
import { logger } from "@/lib/sentry/sentry-logger";
import InfoRow from "@/components/features/daily-tests/InfoRow";
import { DailyTestAttemptSummary } from "@/lib/api/dailyTests";

// "Your attempts" for ONE daily test: a calm, non-technical read — a header
// card (test name + "Attempted N times" + one Attempt again button), the
// student's BEST result in plain words, a simple friendly list of every
// attempt (not a data table), and a small Test info + Tip column. The old
// 4 stat tiles and the recharts progress chart were dropped on purpose to keep
// it simple. Lives under the daily-tests layout, so it gets the same shell as
// the Daily Tests list.

const DATE_LOCALES: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };

const percentOf = (a: { score: number; total_questions: number }) =>
  a.total_questions > 0 ? Math.round((a.score / a.total_questions) * 100) : 0;

// Three friendly tiers, reusing the existing history.* label keys and the
// shared StatusChip tones (no new colours).
type Tier = { key: "excellent" | "goodEffort" | "keepPracticing"; tone: "success" | "info" | "warning" };
const tierFor = (pct: number): Tier =>
  pct >= 70
    ? { key: "excellent", tone: "success" }
    : pct >= 40
      ? { key: "goodEffort", tone: "info" }
      : { key: "keepPracticing", tone: "warning" };

export default function DailyTestAttemptHistoryPage() {
  const flow = useDailyTestFlowNavigation();
  const t = useTranslations("DailyTests");
  const locale = useLocale();
  const params = useParams<{ courseId: string; testId: string }>();
  const { courseId, testId } = params;
  const { data, isLoading, isError } = useDailyTestAttempts(courseId, testId);

  // CC-190: /daily-tests/{course}/null has no attempts to show — go to the list (the query above is disabled for it).
  const testIdUsable = isUsableDailyTestId(testId);
  useEffect(() => {
    if (testIdUsable) return;
    logger.breadcrumb("Daily test history opened without a test id", { tags: { module: "daily-tests" }, extra: { courseId, testId } });
    flow.replace(`/daily-tests/${courseId}`);
  }, [testIdUsable, courseId, testId, flow]);

  const dateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    [locale],
  );
  const dateTimeFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? "en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    [locale],
  );

  const formatDuration = (seconds: number | null) => {
    if (seconds == null) return "-";
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return minutes === 0
      ? t("history.timeSec", { seconds: secs })
      : t("history.timeMinSec", { minutes, seconds: secs });
  };

  const attempts = useMemo(() => data?.attempts ?? [], [data]);
  // API returns newest first; "best" is the highest-scoring attempt.
  const best = useMemo(
    () => attempts.reduce<DailyTestAttemptSummary | null>((b, a) => (!b || percentOf(a) > percentOf(b) ? a : b), null),
    [attempts],
  );

  const totalQuestions = data?.total_questions ?? attempts[0]?.total_questions ?? 0;
  const durationMinutes = Math.round((totalQuestions * SECONDS_PER_QUESTION) / 60);
  const examName = data?.exam?.short_name ?? t("list.defaultExam");
  const testDate = data?.test_date ? dateFmt.format(new Date(data.test_date)) : "";
  const title = data?.is_today ? t("history.titleToday") : testDate ? t("history.titleDated", { date: testDate }) : t("list.defaultExam");
  const pageTitle = t("history.yourAttempts");

  const backToList = () => flow.goUp(`/daily-tests/${courseId}`);
  const attemptAgain = () => flow.push(`/daily-test-attempt/${courseId}/${testId}/new`);
  const viewResult = (attemptId: string) => flow.push(`/daily-test-attempt/${courseId}/${testId}/${attemptId}`);

  // Mobile: the shared solid brand-blue app bar (back goes to the list).
  // Desktop: a quiet back link + a bold page title, mirroring the list page.
  const mobileHeader = <MobilePageHeader title={pageTitle} onBack={backToList} backLabel={t("history.back")} />;
  const desktopHeader = (
    <div className="hidden md:block">
      <button
        onClick={backToList}
        className="body-medium flex w-fit cursor-pointer items-center gap-2 !font-medium text-brand"
      >
        <ArrowLeft size={16} />
        {t("history.back")}
      </button>
      <h1 className="mt-1 heading-large !font-bold text-surface-gray-normal">{pageTitle}</h1>
    </div>
  );

  if (isError) {
    return (
      <>
        {mobileHeader}
        <div className="mx-auto max-w-[1200px] p-4 md:p-6">
          <p className="body-medium text-red-500">{t("history.loadFailed")}</p>
        </div>
      </>
    );
  }

  return (
    <>
      {mobileHeader}
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 p-4 md:p-6">
        {desktopHeader}

        {/* Header card: test name, date + exam, "Attempted N times", one Attempt again. */}
        <Card bgcolor="white" border="border-gray-200" padding="20px" borderRadius={16} className="!h-auto">
          {isLoading || !data ? (
            <Skeleton className="h-14 w-full" />
          ) : (
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand/9 text-brand">
                  <CalendarDays size={22} />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="heading-medium !font-semibold">{title}</h2>
                    {attempts.length > 0 && (
                      <StatusChip label={t("history.attemptedTimes", { count: attempts.length })} variant="soft" tone="success" />
                    )}
                  </div>
                  <p className="body-medium text-surface-gray-muted">
                    {[testDate, examName].filter(Boolean).join(" • ")}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-stretch gap-1 md:items-end">
                <Button
                  size="lg"
                  sx={{ borderRadius: "50px", paddingX: "28px" }}
                  disabled={data.locked}
                  leftIcon={<RefreshCw size={16} />}
                  onClick={attemptAgain}
                >
                  {t("history.attemptAgain")}
                </Button>
                <p className="body-small text-surface-gray-muted">
                  {data.locked ? t("history.lockedHint") : t("history.canAttemptMultiple")}
                </p>
              </div>
            </div>
          )}
        </Card>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {/* Best result — plain words, replaces the 4 stat tiles + the chart. */}
            <Card bgcolor="white" border="border-gray-200" padding="20px" borderRadius={16} className="!h-auto">
              {isLoading || !data ? (
                <Skeleton className="h-28 w-full rounded-xl" />
              ) : best ? (
                (() => {
                  const pct = percentOf(best);
                  const tier = tierFor(pct);
                  return (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-4">
                        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand/9 text-brand">
                          <Trophy size={26} />
                        </span>
                        <div>
                          <p className="body-medium text-surface-gray-muted">{t("history.youScored")}</p>
                          <p className="heading-xlarge !font-bold leading-tight text-surface-gray-normal">
                            {best.score} / {best.total_questions}
                            <span className="ml-2 heading-small !font-semibold text-surface-gray-muted">({pct}%)</span>
                          </p>
                          <p className="body-small mt-1 text-surface-gray-muted">
                            {t("history.colTimeTaken")}: {formatDuration(best.time_taken_seconds)}
                          </p>
                        </div>
                      </div>
                      <StatusChip label={t(`history.${tier.key}`)} variant="soft" tone={tier.tone} size="md" />
                    </div>
                  );
                })()
              ) : (
                <p className="body-medium text-surface-gray-muted">{t("history.noAttempts")}</p>
              )}
            </Card>

            {/* Your attempts — a simple friendly list, not a data table. */}
            {data && attempts.length > 0 && (
              <Card bgcolor="white" border="border-gray-200" padding="20px" borderRadius={16} className="!h-auto">
                <h2 className="heading-small !font-semibold">{t("history.yourAttempts")}</h2>
                <p className="body-medium mb-4 text-surface-gray-muted">{t("history.subtitle")}</p>

                <div className="flex flex-col divide-y divide-gray-100">
                  {attempts.map((a) => {
                    const pct = percentOf(a);
                    return (
                      <div key={a.attempt_id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="body-medium !font-semibold text-surface-gray-normal">
                            {t("result.attemptNumber", { number: a.attempt_number })}
                            <span className="!font-normal text-surface-gray-muted">
                              {" · "}
                              {a.score} / {a.total_questions} ({pct}%)
                            </span>
                          </p>
                          <p className="body-small text-surface-gray-muted">
                            {a.completed_at ? dateTimeFmt.format(new Date(a.completed_at)) : "-"}
                            {a.time_taken_seconds != null && ` · ${formatDuration(a.time_taken_seconds)}`}
                          </p>
                        </div>
                        <button
                          onClick={() => viewResult(a.attempt_id)}
                          className="body-medium flex w-fit shrink-0 cursor-pointer items-center gap-1.5 !font-medium text-brand hover:underline"
                        >
                          <Eye size={16} />
                          {t("history.viewResult")}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}
          </div>

          {/* Test info + tip (right column on desktop, stacked at the bottom on mobile). */}
          <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[300px]">
            <Card bgcolor="white" border="border-gray-200" padding="16px" borderRadius={12} className="!h-auto">
              <div className="mb-3 flex items-center gap-2">
                <FileText size={18} className="text-brand" />
                <p className="body-large !font-semibold">{t("history.testInformation")}</p>
              </div>
              <div className="flex flex-col gap-3">
                <InfoRow icon={<FileText size={16} />} label={t("attempt.exam")} value={examName} />
                <InfoRow icon={<FileText size={16} />} label={t("attempt.section")} value={data?.section_name ?? "—"} />
                <InfoRow icon={<FileText size={16} />} label={t("attempt.totalQuestions")} value={String(totalQuestions)} />
                <InfoRow
                  icon={<Clock size={16} />}
                  label={t("attempt.timeDuration")}
                  value={t("attempt.minutesValue", { count: durationMinutes })}
                />
              </div>
            </Card>

            <div className="flex items-start gap-3 rounded-xl bg-[var(--color-primary-bg-soft)] p-4">
              <Lightbulb size={22} className="mt-0.5 shrink-0 text-brand" />
              <div>
                <p className="body-medium !font-semibold text-brand">{t("history.tip")}</p>
                <p className="body-medium text-surface-gray-muted">{t("history.tipBody")}</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
