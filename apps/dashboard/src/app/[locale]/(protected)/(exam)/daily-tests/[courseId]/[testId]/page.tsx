"use client";

import { useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { ArrowLeft, BookOpen, CalendarDays, CheckCircle2, Clock, Eye, Layers, Lightbulb, RefreshCw, Target, Trophy } from "lucide-react";
import { Card } from "@clearcut/ui/card";
import { Button } from "@clearcut/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import MobilePageHeader from "@/components/layout/MobilePageHeader";
import DailyTestBand from "@/components/features/daily-tests/DailyTestBand";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import ScoreRing, { scoreTier } from "@/components/ui/ScoreRing";
import { useDailyTestFlowNavigation } from "@/components/features/daily-tests/hooks/useDailyTestFlowNavigation";
import { useDailyTestAttempts } from "@/components/features/daily-tests/hooks/useDailyTestAttempts";
import { SECONDS_PER_QUESTION } from "@/components/features/daily-tests/constants";
import { isUsableDailyTestId } from "@/components/features/daily-tests/testId";
import { logger } from "@/lib/sentry/sentry-logger";
import { DailyTestAttemptSummary } from "@/lib/api/dailyTests";

// "Your attempts" for ONE daily test, in the data-rich professional design: a
// blue hero band, a header card, a tier-coloured RESULT hero (ScoreRing + stat
// chips + illustration), a friendly attempts list, and a Test info + Tip
// column. Navigation/data are unchanged — visual upgrade only.

const DATE_LOCALES: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };

const percentOf = (a: { score: number; total_questions: number }) =>
  a.total_questions > 0 ? Math.round((a.score / a.total_questions) * 100) : 0;

// A tinted icon chip (circle or rounded square) — brand/success/info accents.
function IconBadge({
  color,
  shape = "circle",
  size = 36,
  children,
}: {
  color: string;
  shape?: "circle" | "square";
  size?: number;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center ${shape === "square" ? "rounded-2xl" : "rounded-full"}`}
      style={{ width: size, height: size }}
    >
      <span className={`absolute inset-0 ${shape === "square" ? "rounded-2xl" : "rounded-full"}`} style={{ backgroundColor: color, opacity: 0.12 }} aria-hidden="true" />
      <span className="relative flex items-center justify-center" style={{ color }}>
        {children}
      </span>
    </span>
  );
}

// White stat pill inside the result hero ("Time taken / 32s").
function StatPill({ icon, iconColor, label, value }: { icon: React.ReactNode; iconColor: string; label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-white/70 px-3 py-2">
      <IconBadge color={iconColor} size={34}>
        {icon}
      </IconBadge>
      <div className="min-w-0">
        <p className="body-xsmall leading-tight text-surface-gray-muted">{label}</p>
        <p className="body-medium !font-bold leading-tight text-surface-gray-normal">{value}</p>
      </div>
    </div>
  );
}

// One row of the Test-info card (icon + UPPERCASE label + value).
function InfoStat({ icon, iconColor, label, value }: { icon: React.ReactNode; iconColor: string; label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <IconBadge color={iconColor} size={38}>
        {icon}
      </IconBadge>
      <div className="min-w-0">
        <p className="body-xsmall uppercase leading-tight tracking-wide text-surface-gray-muted">{label}</p>
        <p className="body-medium !font-bold leading-tight text-surface-gray-normal truncate">{value}</p>
      </div>
    </div>
  );
}

export default function DailyTestAttemptHistoryPage() {
  const flow = useDailyTestFlowNavigation();
  const t = useTranslations("DailyTests");
  const locale = useLocale();
  const params = useParams<{ courseId: string; testId: string }>();
  const { courseId, testId } = params;
  const { data, isLoading, isError } = useDailyTestAttempts(courseId, testId);

  // CC-190: /daily-tests/{course}/null has no attempts to show — go to the list.
  const testIdUsable = isUsableDailyTestId(testId);
  useEffect(() => {
    if (testIdUsable) return;
    logger.breadcrumb("Daily test history opened without a test id", { tags: { module: "daily-tests" }, extra: { courseId, testId } });
    flow.replace(`/daily-tests/${courseId}`);
  }, [testIdUsable, courseId, testId, flow]);

  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? "en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    [locale],
  );
  const dateTimeFmt = useMemo(
    () => new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? "en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }),
    [locale],
  );

  const formatDuration = (seconds: number | null) => {
    if (seconds == null) return "-";
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return minutes === 0 ? t("history.timeSec", { seconds: secs }) : t("history.timeMinSec", { minutes, seconds: secs });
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
  const subject = data?.section_name ?? examName;
  const testDate = data?.test_date ? dateFmt.format(new Date(data.test_date)) : "";
  const title = data?.is_today ? t("history.titleToday") : testDate ? t("history.titleDated", { date: testDate }) : t("list.defaultExam");
  const pageTitle = t("history.yourAttempts");

  const backToList = () => flow.goUp(`/daily-tests/${courseId}`);
  const attemptAgain = () => flow.push(`/daily-test-attempt/${courseId}/${testId}/new`);
  const viewResult = (attemptId: string) => flow.push(`/daily-test-attempt/${courseId}/${testId}/${attemptId}`);

  const mobileHeader = <MobilePageHeader title={pageTitle} onBack={backToList} backLabel={t("history.back")} />;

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

  const bestPct = best ? percentOf(best) : 0;
  const bestTier = scoreTier(bestPct);
  const heroBg =
    bestTier.key === "strong"
      ? "var(--color-success-bg-soft)"
      : bestTier.key === "normal"
        ? "var(--color-warning-bg-soft)"
        : "var(--color-danger-bg-soft)";

  return (
    <>
      {mobileHeader}
      <div className="mx-auto flex max-w-[1200px] flex-col gap-4 p-4 md:p-6">
        {/* Desktop: back link above the blue band. */}
        <button
          onClick={backToList}
          className="body-medium hidden w-fit cursor-pointer items-center gap-2 !font-semibold text-brand md:flex"
        >
          <ArrowLeft size={16} />
          {t("history.back")}
        </button>
        <DailyTestBand title={pageTitle} subtitle={t("history.bandSubtitle")} />

        {/* Header card: calendar + test name + "Attempted N times" + Attempt again. */}
        <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="20px" borderRadius={16} className="!h-auto">
          {isLoading || !data ? (
            <Skeleton className="h-14 w-full" />
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <IconBadge color="var(--color-brand)" shape="square" size={52}>
                  <CalendarDays size={24} />
                </IconBadge>
                <div>
                  <h2 className="heading-medium !font-bold text-surface-gray-normal">{title}</h2>
                  <p className="body-medium text-surface-gray-muted">{[testDate, examName].filter(Boolean).join(" - ")}</p>
                  {attempts.length > 0 && (
                    <div className="mt-1.5">
                      <StatusChip label={t("history.attemptedTimes", { count: attempts.length })} variant="soft" tone="success" iconLeft={<CheckCircle2 size={13} />} />
                    </div>
                  )}
                </div>
              </div>

              <Button
                size="lg"
                color="primary"
                rounded="50px"
                sx={{ paddingX: "28px" }}
                disabled={data.locked}
                leftIcon={<RefreshCw size={18} />}
                onClick={attemptAgain}
                className="w-full sm:w-auto"
              >
                {t("history.attemptAgain")}
              </Button>
            </div>
          )}
        </Card>

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {/* RESULT HERO */}
            <Card bgcolor={heroBg} border="border-none" padding="22px" borderRadius={16} className="!h-auto">
              {isLoading || !data ? (
                <Skeleton className="h-36 w-full rounded-xl" />
              ) : best ? (
                <div className="flex items-center gap-4 sm:gap-6">
                  <ScoreRing score={best.score} total={best.total_questions} size={132} />
                  <span className="hidden w-px self-stretch bg-surface-gray-muted/20 sm:block" aria-hidden="true" />

                  <div className="relative min-w-0 flex-1">
                    <Image
                      src={bestTier.illustration}
                      alt=""
                      width={120}
                      height={120}
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-1 right-0 h-16 w-16 object-contain sm:h-20 sm:w-20 lg:h-24 lg:w-24"
                    />
                    <div className="flex items-center gap-1.5" style={{ color: bestTier.color }}>
                      <Target size={15} />
                      <span className="body-xsmall !font-bold uppercase tracking-wide">{t("history.resultEyebrow")}</span>
                    </div>
                    <h3 className="heading-medium mt-1 !font-bold text-surface-gray-normal pr-16 sm:pr-24">{t(`history.${bestTier.message}`)}</h3>

                    <div className="mt-3 flex flex-wrap gap-2.5">
                      <StatPill
                        icon={<Clock size={17} />}
                        iconColor="var(--color-brand)"
                        label={t("history.statTimeTaken")}
                        value={formatDuration(best.time_taken_seconds)}
                      />
                      <StatPill
                        icon={<Trophy size={17} />}
                        iconColor={bestTier.key === "strong" ? "var(--color-success)" : "var(--color-warning)"}
                        label={t("history.statBest")}
                        value={`${best.score}/${best.total_questions}`}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <p className="body-medium text-surface-gray-muted">{t("history.noAttempts")}</p>
              )}
            </Card>

            {/* Your attempts — friendly list */}
            {data && attempts.length > 0 && (
              <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="20px" borderRadius={16} className="!h-auto">
                <div className="mb-4 flex items-center gap-2.5">
                  <IconBadge color="var(--color-brand)" size={34}>
                    <Layers size={18} />
                  </IconBadge>
                  <div>
                    <h2 className="heading-small !font-bold text-surface-gray-normal">{t("history.yourAttempts")}</h2>
                    <p className="body-small text-surface-gray-muted">{t("history.subtitle")}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  {attempts.map((a) => {
                    const pct = percentOf(a);
                    const tier = scoreTier(pct);
                    return (
                      <div key={a.attempt_id} className="flex flex-col gap-3 rounded-xl bg-[var(--background-gray-subtle)] p-3 sm:flex-row sm:items-center">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white body-large !font-bold text-surface-gray-normal">
                          {a.attempt_number}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="body-medium !font-bold text-surface-gray-normal">
                            {t("result.attemptNumber", { number: a.attempt_number })}
                            {" - "}
                            <span style={{ color: tier.color }}>
                              {a.score}/{a.total_questions} ({pct}%)
                            </span>
                          </p>
                          <p className="body-small mb-2 flex items-center gap-1.5 text-surface-gray-muted">
                            <CalendarDays size={13} />
                            {a.completed_at ? dateTimeFmt.format(new Date(a.completed_at)) : "-"}
                          </p>
                          <div className="flex items-center gap-2">
                            <div className="relative h-1.5 w-full max-w-[220px] overflow-hidden rounded-full">
                              <span className="absolute inset-0 rounded-full" style={{ backgroundColor: tier.color, opacity: 0.18 }} aria-hidden="true" />
                              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, backgroundColor: tier.color }} aria-hidden="true" />
                            </div>
                            <span className="body-small shrink-0 text-surface-gray-muted">{pct}%</span>
                          </div>
                        </div>
                        <Button
                          variant="outlined"
                          color="primary"
                          size="sm"
                          rounded="50px"
                          leftIcon={<Eye size={15} />}
                          onClick={() => viewResult(a.attempt_id)}
                          className="shrink-0 !bg-white"
                        >
                          {t("history.viewResult")}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}
          </div>

          {/* Test info + Tip (right column on desktop, stacked on mobile). */}
          <aside className="flex w-full shrink-0 flex-col gap-4 lg:w-[320px]">
            <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="18px" borderRadius={16} className="!h-auto">
              <div className="mb-4 flex items-center gap-2">
                <IconBadge color="var(--color-brand)" size={30}>
                  <InfoGlyph />
                </IconBadge>
                <p className="body-large !font-bold text-surface-gray-normal">{t("history.testInformation")}</p>
              </div>
              <div className="flex items-stretch justify-between gap-2 lg:flex-col lg:gap-4">
                <InfoStat icon={<Layers size={18} />} iconColor="var(--color-brand)" label={t("history.infoQuestions")} value={String(totalQuestions)} />
                <span className="w-px self-stretch bg-surface-gray-muted/20 lg:h-px lg:w-full lg:self-auto" aria-hidden="true" />
                <InfoStat icon={<Clock size={18} />} iconColor="var(--color-success)" label={t("history.infoTime")} value={t("attempt.minutesValue", { count: durationMinutes })} />
                <span className="w-px self-stretch bg-surface-gray-muted/20 lg:h-px lg:w-full lg:self-auto" aria-hidden="true" />
                <InfoStat icon={<BookOpen size={18} />} iconColor="var(--color-info)" label={t("history.infoSubject")} value={subject} />
              </div>
            </Card>

            <div className="flex items-center gap-3 rounded-2xl bg-[var(--color-primary-bg-soft)] p-4 lg:flex-col lg:items-start lg:gap-2">
              <div className="flex items-center gap-2">
                <IconBadge color="var(--color-brand)" shape="square" size={38}>
                  <Lightbulb size={18} />
                </IconBadge>
                <p className="body-large !font-bold text-brand">{t("history.tip")}</p>
              </div>
              <span className="h-10 w-px bg-brand/20 lg:hidden" aria-hidden="true" />
              <p className="body-medium flex-1 text-surface-gray-normal">{t("history.tipBody")}</p>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

// Small inline glyph kept token-coloured by its IconBadge wrapper.
function InfoGlyph() {
  return (
    <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border-[1.5px] border-current body-xsmall !font-bold leading-none" aria-hidden="true">
      i
    </span>
  );
}
