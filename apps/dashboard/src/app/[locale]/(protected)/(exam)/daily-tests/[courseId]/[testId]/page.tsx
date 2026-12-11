"use client";

import { useEffect, useMemo } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { ArrowLeft, BookOpen, CalendarDays, CheckCircle2, Clock, Eye, Layers, Lightbulb, RefreshCw, Target, Trophy } from "lucide-react";
import { Card } from "@clearcut/ui/card";
import { Button } from "@clearcut/ui/button";
import ActionButton from "@/components/features/daily-tests/ActionButton";
import { Skeleton } from "@/components/ui/skeleton";
import MobilePageHeader from "@/components/layout/MobilePageHeader";
import DailyTestBand from "@/components/features/daily-tests/DailyTestBand";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import ScoreRing, { scoreTier, tierSurface } from "@/components/ui/ScoreRing";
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

// Icon sizes: smaller on phones, the desktop size from md.
const PILL_ICON = "h-4 w-4 md:h-5 md:w-5";
const INFO_ICON = "h-[18px] w-[18px] md:h-[22px] md:w-[22px]";

const percentOf = (a: { score: number; total_questions: number }) =>
  a.total_questions > 0 ? Math.round((a.score / a.total_questions) * 100) : 0;

// A tinted icon chip (circle or rounded square) — brand/success/info accents.
// `sizeClass` sizes it with Tailwind classes so it can grow from md.
function IconBadge({
  color,
  shape = "circle",
  sizeClass = "h-9 w-9",
  children,
}: {
  color: string;
  shape?: "circle" | "square";
  sizeClass?: string;
  children: React.ReactNode;
}) {
  const radius = shape === "square" ? "rounded-lg" : "rounded-full";
  return (
    <span className={`relative flex shrink-0 items-center justify-center ${radius} ${sizeClass}`}>
      <span
        className={`absolute inset-0 ${radius}`}
        style={{ backgroundColor: `color-mix(in srgb, ${color} 12%, white)` }}
        aria-hidden="true"
      />
      <span className="relative flex items-center justify-center" style={{ color }}>
        {children}
      </span>
    </span>
  );
}

// White stat pill inside the result hero ("Time taken / 32 sec").
function StatPill({ icon, iconColor, label, value }: { icon: React.ReactNode; iconColor: string; label: string; value: string }) {
  return (
    <div className="flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-2 rounded-md bg-white/80 px-2.5 py-1.5 shadow-sm md:min-h-[52px] md:justify-start md:gap-2.5 md:rounded-lg md:px-3 md:py-2">
      <IconBadge color={iconColor} sizeClass="h-7 w-7 md:h-9 md:w-9">
        {icon}
      </IconBadge>
      <div className="min-w-0 text-center md:text-left">
        <p className="body-small whitespace-nowrap leading-tight text-surface-gray-muted">{label}</p>
        <p className="heading-small whitespace-nowrap !font-bold leading-tight text-surface-gray-normal">
          <span className="body-medium block !font-bold md:hidden">{value}</span>
          <span className="body-large hidden !font-bold md:inline">{value}</span>
        </p>
      </div>
    </div>
  );
}

// One row of the Test-info card (icon + UPPERCASE label + value). Stacked on
// narrow phones (three columns would truncate the labels), side by side from sm.
function InfoStat({ icon, iconColor, label, value }: { icon: React.ReactNode; iconColor: string; label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center sm:flex-row sm:items-center sm:gap-3 sm:text-left">
      <IconBadge color={iconColor} sizeClass="h-8 w-8 md:h-10 md:w-10">
        {icon}
      </IconBadge>
      <div className="w-full min-w-0 sm:w-auto sm:pr-1">
        <p className="body-small !font-semibold uppercase leading-tight tracking-wide text-surface-gray-muted truncate">{label}</p>
        <p className="heading-small !font-bold leading-tight text-surface-gray-normal break-words">
          <span className="body-medium block !font-bold md:hidden">{value}</span>
          <span className="body-medium hidden !font-semibold md:inline">{value}</span>
        </p>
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
  // Phase 169: both are real links now; the handlers only tag the history origin so "Back" still pops this page.
  const attemptAgainHref = `/daily-test-attempt/${courseId}/${testId}/new`;
  const resultHref = (attemptId: string) => `/daily-test-attempt/${courseId}/${testId}/${attemptId}`;
  const attemptAgain = () => flow.markIntent(attemptAgainHref);
  const viewResult = (attemptId: string) => flow.markIntent(resultHref(attemptId));

  const mobileHeader = <MobilePageHeader title={pageTitle} onBack={backToList} backLabel={t("history.back")} />;

  if (isError) {
    return (
      <>
        {mobileHeader}
        <div className="mx-auto max-w-[1100px] p-4 md:p-6">
          <p className="body-medium text-red-500">{t("history.loadFailed")}</p>
        </div>
      </>
    );
  }

  const bestPct = best ? percentOf(best) : 0;
  const bestTier = scoreTier(bestPct);
  const heroSurface = tierSurface(best ? bestTier.key : null);

  const statPills = best ? (
    <>
      <StatPill
        icon={<Clock size={20} className={PILL_ICON} />}
        iconColor="var(--color-brand)"
        label={t("history.statTimeTaken")}
        value={formatDuration(best.time_taken_seconds)}
      />
      <StatPill
        icon={<Trophy size={20} className={PILL_ICON} />}
        iconColor={bestTier.key === "strong" ? "var(--color-success)" : "var(--color-warning-subtle)"}
        label={t("history.statBest")}
        value={`${best.score}/${best.total_questions}`}
      />
    </>
  ) : null;

  // Small chip at every width: beside the title from md, on its own line on phones.
  const attemptedChip =
    attempts.length > 0 ? (
      <StatusChip
        label={t("history.attemptedTimes", { count: attempts.length })}
        variant="soft"
        tone="success"
        size="sm"
        iconLeft={<CheckCircle2 size={13} />}
      />
    ) : null;

  return (
    <>
      {mobileHeader}
      <div className="mx-auto flex max-w-[1100px] flex-col gap-3 p-3 md:gap-4 md:p-6">
        {/* Desktop: back link above the blue band. */}
        <button
          onClick={backToList}
          className="body-medium hidden w-fit cursor-pointer items-center gap-2 !font-semibold text-brand md:flex"
        >
          <ArrowLeft size={16} />
          {t("history.back")}
        </button>
        <div className="md:hidden">
          <DailyTestBand title={pageTitle} subtitle={t("history.bandSubtitle")} />
        </div>

        {/* Header card: calendar + test name + "Attempted N times" + Attempt again. */}
        <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="12px" borderRadius={8} className="!h-auto md:!border-0 md:!bg-transparent md:!p-0 md:!shadow-none">
          {isLoading || !data ? (
            <Skeleton className="h-14 w-full" />
          ) : (
            <>
              {/* Icon tile + title/date on the left, Attempt again inline on the right (all widths). */}
              <div className="flex items-center gap-2 md:gap-4">
                <span className="md:hidden">
                  <IconBadge color="var(--color-brand)" shape="square" sizeClass="h-9 w-9">
                    <CalendarDays className="h-[18px] w-[18px]" />
                  </IconBadge>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-x-4 md:flex-wrap md:gap-x-3 md:gap-y-1">
                    <h2 className="min-w-0 !font-bold leading-tight text-surface-gray-normal md:truncate md:whitespace-nowrap">
                      <span className="body-large !font-bold md:hidden">{title}</span>
                      <span className="heading-medium hidden md:inline">{title}</span>
                    </h2>
                    {attemptedChip && <span className="hidden md:inline-flex">{attemptedChip}</span>}
                  </div>
                  <p className="mt-0.5 truncate whitespace-nowrap text-surface-gray-muted">
                    <span className="body-small md:hidden">{[testDate, examName].filter(Boolean).join(" - ")}</span>
                    <span className="body-medium hidden md:inline">{examName}</span>
                  </p>
                </div>

                <ActionButton
                  size="lg"
                  color="primary"
                  rounded="50px"
                  disabled={data.locked}
                  href={data.locked ? undefined : attemptAgainHref}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5 md:h-4 md:w-4" />}
                  onClick={attemptAgain}
                  className="min-h-[36px] shrink-0 px-2.5 text-xs leading-[1.5] sm:text-sm md:min-h-[44px] md:px-6"
                >
                  {t("history.attemptAgain")}
                </ActionButton>
              </div>
              {/* Phone: the chip gets its own line under the text column (too wide beside the button at 360px). */}
              {attemptedChip && <div className="mt-2 pl-[44px] md:hidden">{attemptedChip}</div>}
            </>
          )}
        </Card>

        {/* Desktop (design variation A): result hero + info/tip column on top, "Your attempts" full width below.
            Phone/tablet order is unchanged: hero, attempts, info + tip. */}
        <div className="flex flex-col gap-3 md:gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-stretch">
            {/* RESULT HERO */}
            <Card
              bgcolor="white"
              bordercolor={heroSurface.borderColor}
              padding="12px"
              borderRadius={8}
              className="order-1 !h-auto md:!rounded-lg md:!p-5 lg:!flex lg:flex-col lg:justify-center"
              style={{ backgroundImage: heroSurface.backgroundImage }}
            >
              {isLoading || !data ? (
                <Skeleton className="h-36 w-full rounded-md" />
              ) : best ? (
                <>
                  <div className="flex items-center gap-3 md:gap-5">
                    {/* ~88px ring on phones, ~156px from md. */}
                    <div className="h-[88px] w-[88px] shrink-0 md:h-[124px] md:w-[124px]">
                      <ScoreRing score={best.score} total={best.total_questions} fill />
                    </div>
                    <span className="w-px shrink-0 self-stretch bg-surface-gray-muted/20" aria-hidden="true" />

                    <div className="min-w-0 flex-1">
                      {/* Floated so the message wraps beside it, then uses the full width below it. */}
                      <Image
                        src={bestTier.illustration}
                        alt=""
                        width={140}
                        height={140}
                        aria-hidden="true"
                        priority
                        unoptimized
                        className="pointer-events-none float-right -mr-1 -mt-1 ml-1 h-20 w-20 object-contain md:-mr-2 md:-mt-2 md:ml-3 md:h-[100px] md:w-[100px]"
                      />
                      <div className="flex items-center gap-1.5">
                        <Target size={16} style={{ color: bestTier.color }} />
                        <span className="body-small !font-bold uppercase tracking-wider text-surface-gray-muted">{t("history.resultEyebrow")}</span>
                      </div>
                      <h3 className="mt-1 !font-bold leading-tight text-surface-gray-normal">
                        <span className="body-medium block !font-bold md:hidden">{t(`history.${bestTier.message}`)}</span>
                        <span className="heading-large hidden max-w-[320px] md:block">{t(`history.${bestTier.message}`)}</span>
                      </h3>
                    </div>
                  </div>
                  {/* Phone: pills as one full-width row under ring + message. */}
                  <div className="mt-2.5 grid grid-cols-2 gap-2 md:mt-4 md:gap-3">{statPills}</div>
                </>
              ) : (
                <p className="body-medium text-surface-gray-muted">{t("history.noAttempts")}</p>
              )}
            </Card>

            {/* Your attempts — friendly list */}
            {data && attempts.length > 0 && (
              <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="12px" borderRadius={8} className="order-2 !h-auto md:!p-5 lg:order-3 lg:col-span-2">
                <div className="mb-3 flex items-center gap-2.5 md:mb-4">
                  <span className="md:hidden">
                    <IconBadge color="var(--color-brand)" sizeClass="h-8 w-8">
                      <Layers size={18} />
                    </IconBadge>
                  </span>
                  <div>
                    <h2 className="heading-small !font-bold text-surface-gray-normal">{t("history.yourAttempts")}</h2>
                    <p className="body-small text-surface-gray-muted md:hidden">{t("history.subtitle")}</p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 md:gap-3 ">
                  {attempts.map((a) => {
                    const pct = percentOf(a);
                    const tier = scoreTier(pct);
                    return (
                      <div key={a.attempt_id} className="flex items-start gap-2.5 rounded-md bg-[var(--background-gray-subtle)] p-2.5 sm:items-center sm:gap-3 sm:p-3 md:border md:border-[var(--color-border-gray-subtle)] md:bg-white md:px-4 md:py-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white body-large !font-bold text-surface-gray-normal sm:h-10 sm:w-10 md:bg-[var(--background-gray-subtle)]">
                          {a.attempt_number}
                        </span>
                        <div className="min-w-0 flex-1 md:grid md:grid-cols-[150px_minmax(0,1fr)_auto] md:items-center md:gap-8">
                          <p className="body-medium !font-bold text-surface-gray-normal">
                            {t("result.attemptNumber", { number: a.attempt_number })}
                            <span className="md:hidden">{" - "}</span>
                            <span className="md:block" style={{ color: tier.color }}>
                              {a.score}/{a.total_questions} ({pct}%)
                            </span>
                          </p>
                          <p className="body-small mb-2 flex items-center gap-1.5 text-surface-gray-muted md:hidden">
                            <CalendarDays size={13} />
                            {a.completed_at ? dateTimeFmt.format(new Date(a.completed_at)) : "-"}
                          </p>
                          <div className="flex items-center gap-2">
                            <div className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full sm:max-w-[220px] md:max-w-none">
                              <span className="absolute inset-0 rounded-full" style={{ backgroundColor: tier.color, opacity: 0.18 }} aria-hidden="true" />
                              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, backgroundColor: tier.color }} aria-hidden="true" />
                            </div>
                            <span className="body-small shrink-0 text-surface-gray-muted">{pct}%</span>
                            <ActionButton
                              variant="outlined"
                              color="primary"
                              size="sm"
                              rounded="50px"
                              leftIcon={<Eye size={13} />}
                              href={resultHref(a.attempt_id)}
                              onClick={() => viewResult(a.attempt_id)}
                              className="ml-1 min-h-[30px] shrink-0 px-2.5 text-xs leading-[1.5] !bg-white sm:hidden"
                            >
                              {t("history.viewResult")}
                            </ActionButton>
                          </div>
                          <p className="body-small hidden items-center gap-1.5 whitespace-nowrap text-surface-gray-muted md:flex">
                            <CalendarDays size={13} />
                            {a.completed_at ? dateTimeFmt.format(new Date(a.completed_at)) : "-"}
                          </p>
                        </div>
                        <ActionButton
                          variant="outlined"
                          color="primary"
                          size="sm"
                          rounded="50px"
                          leftIcon={<Eye size={15} />}
                          href={resultHref(a.attempt_id)}
                          onClick={() => viewResult(a.attempt_id)}
                          className="hidden shrink-0 !bg-white sm:inline-flex"
                        >
                          {t("history.viewResult")}
                        </ActionButton>
                      </div>
                    );
                  })}
                </div>
              </Card>
            )}

          {/* Test info + Tip (right column beside the hero on desktop, stacked on mobile). */}
          <aside className="order-3 flex w-full shrink-0 flex-col gap-3 md:gap-4 lg:order-2">
            <Card bgcolor="white" bordercolor="var(--color-border-gray-subtle)" padding="12px" borderRadius={8} className="!h-auto md:!p-[18px] lg:hidden">
              <div className="mb-3 flex items-center gap-2 md:mb-4">
                <IconBadge color="var(--color-brand)" sizeClass="h-8 w-8">
                  <InfoGlyph />
                </IconBadge>
                <p className="heading-medium !font-bold text-surface-gray-normal">
                  <span className="heading-small block md:hidden">{t("history.testInformation")}</span>
                  <span className="body-large hidden !font-bold md:inline">{t("history.testInformation")}</span>
                </p>
              </div>
              <div className="flex items-stretch justify-between gap-2 lg:flex-col lg:gap-3">
                <InfoStat icon={<Layers size={22} className={INFO_ICON} />} iconColor="var(--color-brand)" label={t("history.infoQuestions")} value={String(totalQuestions)} />
                <span className="w-px self-stretch bg-surface-gray-muted/20 lg:h-px lg:w-full lg:self-auto" aria-hidden="true" />
                <InfoStat icon={<Clock size={22} className={INFO_ICON} />} iconColor="var(--color-success)" label={t("history.infoTime")} value={t("attempt.minutesValue", { count: durationMinutes })} />
                <span className="w-px self-stretch bg-surface-gray-muted/20 lg:h-px lg:w-full lg:self-auto" aria-hidden="true" />
                <InfoStat icon={<BookOpen size={22} className={INFO_ICON} />} iconColor="var(--color-info)" label={t("history.infoSubject")} value={subject} />
              </div>
            </Card>

            {/* Desktop (design A): three plain chips, no "Test Information" title. */}
            <div className="hidden flex-col gap-3 lg:flex">
              {[
                { icon: <Layers size={18} />, color: "var(--color-brand)", text: `${totalQuestions} ${t("history.infoQuestions")}` },
                { icon: <Clock size={18} />, color: "var(--color-success)", text: t("attempt.minutesValue", { count: durationMinutes }) },
                { icon: <BookOpen size={18} />, color: "var(--color-info)", text: subject },
              ].map((c) => (
                <div key={c.text} className="flex items-center gap-3 rounded-lg border border-[var(--color-border-gray-subtle)] bg-white px-4 py-3">
                  <IconBadge color={c.color} shape="square" sizeClass="h-8 w-8">
                    {c.icon}
                  </IconBadge>
                  <span className="body-medium min-w-0 truncate !font-bold text-surface-gray-normal">{c.text}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 rounded-lg bg-[var(--color-primary-bg-soft)] p-3 md:p-4 lg:items-start">
              <div className="flex items-center gap-2">
                <IconBadge color="var(--color-brand)" shape="square" sizeClass="h-8 w-8 md:h-9 md:w-9">
                  <Lightbulb size={18} />
                </IconBadge>
                <p className="heading-large !font-bold text-brand lg:hidden">
                  <span className="heading-small block md:hidden">{t("history.tip")}</span>
                  <span className="body-large hidden !font-bold md:inline">{t("history.tip")}</span>
                </p>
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
