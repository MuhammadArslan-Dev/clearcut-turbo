"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Check,
  ChevronDown,
  Gift,
  Lock,
  Minus,
  Plus,
  Save,
  Share2,
  ShieldCheck,
  Unlock,
  X,
} from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { Input } from "@clearcut/ui/input";
import { Link } from "@/i18n/navigation";
import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";
import OptionSelectionCard from "@/components/ui/cards/option-selection-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/useIsMobile";
import { LEVELS_QUERY_KEY, useLevels } from "@/hooks/onboarding/useLevels";
import { trackEvent } from "@/lib/analytics/browser";
import { preparationHref } from "@/lib/courseLinks";
import type { Level, LevelTranslation } from "@/lib/api/onboarding";
import type {
  RedeemAllocation,
  RedeemCourse,
  RedeemNewExam,
  RedeemResult,
} from "@/lib/api/referral";
import {
  SEARCH_MIN_OPTIONS,
  filterOptions,
  groupsToShow,
  initialPath,
  isPathComplete,
  pathAfterSelect,
} from "@/lib/onboarding/levelChoice";
import { parseTranslation } from "@/utils/text/translation";
import ReferralLayout from "./ReferralLayout";
import { ReferralError, ReferralSkeleton } from "./ReferralStates";
import { SectionPill } from "./RulesSheet";
import {
  redeemErrorCode,
  useRedeemMonths,
  useRedeemOptions,
  useReferralSummary,
} from "./hooks/useReferral";
import { cta } from "./cta";

const INTL_LOCALE: Record<string, string> = {
  en: "en-GB",
  hi: "hi-IN",
  mr: "mr-IN",
};
const DAY = 86_400_000;
/** Same approved gift artwork as "Your referrals". */
const GIFT_ART = "/images/referral/referral-gift.webp";
/** New exams shown before "Show all exams (N)": 3 on phones, 6 (3 rows of 2) on desktop - approved design. */
const NEW_PREVIEW = { mobile: 3, desktop: 6 };

const newKeyOf = (examId: number) => `exam:${examId}`;

function newKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "")
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

/** The chosen paper of a new exam: ids root -> leaf (sent to the server) + its shown name. */
type Paper = { ids: number[]; label: string };

/** One selectable exam row, own course or new exam. */
type Row = {
  key: string;
  name: string;
  title: string;
  logo: string | null;
  isNew: boolean;
  course?: RedeemCourse;
  exam?: RedeemNewExam;
};

/**
 * Phase 163 redeem — client-approved redesign 2026-12-06 ("Use free months"): deep-blue summary card with month
 * slots, YOUR EXAMS + ADD A NEW EXAM (a free month can start an exam the user has not joined; a several-paper exam
 * asks which paper first, with the same tree as "add exam"), sticky Unlock button. Desktop: summary, "Your choice"
 * and Unlock in a sticky left column, exam cards in a 2-column grid on the right. The confirm sheet, idempotency key,
 * double-tap guard, error codes and success screen behave exactly as before.
 */
export default function ReferralRedeem() {
  const rt = useTranslations("Referral.redeem");
  const { data: options, isLoading, isError, refetch } = useRedeemOptions();
  const { data: summary } = useReferralSummary();
  const redeem = useRedeemMonths();
  const locale = useLocale();
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? "en-GB", {
      day: "numeric",
      month: "short",
    }).format(d);

  const [alloc, setAlloc] = useState<Record<string, number>>({});
  const [papers, setPapers] = useState<Record<number, Paper>>({});
  const [chooser, setChooser] = useState<RedeemNewExam | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  // App pattern: BottomSheet on phones, Modal on desktop.
  const isMobile = useIsMobile();
  const Container = useMemo(() => (isMobile ? BottomSheet : Modal), [isMobile]);
  const confirmTitleId = useId();
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RedeemResult | null>(null);
  // One key per confirmed choice: a retry after a network failure re-sends the same key (no double redeem).
  const keyRef = useRef<string | null>(null);
  // Synchronous double-tap guard: `isPending` only changes on the next render, so two fast taps both saw false.
  const submittingRef = useRef(false);

  const available = options?.available_months ?? 0;
  const used = useMemo(
    () => Object.values(alloc).reduce((a, b) => a + b, 0),
    [alloc],
  );
  const left = available - used;
  const dayMs = (options?.days_per_month ?? 30) * DAY;

  const courseRows: Row[] = useMemo(
    () =>
      (options?.courses ?? []).map((c) => ({
        key: c.course_id,
        name: c.exam_name ?? c.exam_short_name ?? "",
        title: c.exam_short_name ?? c.exam_name ?? "",
        logo: c.exam_logo,
        isNew: false,
        course: c,
      })),
    [options],
  );
  const newRows: Row[] = useMemo(
    () =>
      (options?.new_exams ?? []).map((e) => ({
        key: newKeyOf(e.exam_id),
        name: e.exam_name ?? e.exam_short_name ?? "",
        title: e.exam_short_name ?? e.exam_name ?? "",
        logo: e.exam_logo,
        isNew: true,
        exam: e,
      })),
    [options],
  );
  const chosenRows = [...courseRows, ...newRows].filter((r) => alloc[r.key]);

  const tillFor = (r: Row, months: number) => {
    const end = r.course?.valid_till
      ? new Date(r.course.valid_till).getTime()
      : 0;
    const base =
      r.course?.mode === "extend" && end > Date.now() ? end : Date.now();
    return new Date(base + months * dayMs);
  };
  const fromFor = (r: Row) => {
    const end = r.course?.valid_till
      ? new Date(r.course.valid_till).getTime()
      : 0;
    return r.course?.mode === "extend" && end > Date.now()
      ? new Date(end)
      : null;
  };

  const step = (key: string, d: 1 | -1) => {
    setHint(null);
    setError(null);
    keyRef.current = null;
    setAlloc((a) => {
      const cur = a[key] ?? 0;
      const total = Object.values(a).reduce((x, y) => x + y, 0);
      if (d > 0 && total >= available) return a;
      return { ...a, [key]: Math.max(0, cur + d) };
    });
  };

  const tapPlus = (r: Row) => {
    // A several-paper exam asks which paper the first time (+ counts once a paper is picked).
    if (r.exam?.needs_paper && !papers[r.exam.exam_id] && !alloc[r.key]) {
      setHint(null);
      setChooser(r.exam);
      return;
    }
    step(r.key, 1);
  };

  const tapMinus = (r: Row) => {
    // Back to 0 on a new exam forgets its paper: the next + asks again.
    if (r.exam && (alloc[r.key] ?? 0) <= 1) {
      const id = r.exam.exam_id;
      setPapers((p) => {
        const rest = { ...p };
        delete rest[id];
        return rest;
      });
    }
    step(r.key, -1);
  };

  const onPaperPicked = (exam: RedeemNewExam, paper: Paper) => {
    setChooser(null);
    setPapers((p) => ({ ...p, [exam.exam_id]: paper }));
    step(newKeyOf(exam.exam_id), 1);
  };

  const resetChoice = () => {
    setAlloc({});
    setPapers({});
    refetch();
  };

  const openConfirm = () => {
    if (used === 0) {
      setHint(rt("choose"));
      return;
    }
    keyRef.current ??= newKey();
    setError(null);
    setConfirmOpen(true);
  };

  const submit = () => {
    if (submittingRef.current || redeem.isPending || !keyRef.current) return;
    submittingRef.current = true;
    const allocations: RedeemAllocation[] = chosenRows.map((r) =>
      r.exam
        ? {
            exam_id: r.exam.exam_id,
            months: alloc[r.key],
            ...(papers[r.exam.exam_id]
              ? { selection: papers[r.exam.exam_id].ids }
              : {}),
          }
        : { course_id: r.key, months: alloc[r.key] },
    );
    const chosenNew = chosenRows.filter((r) => r.isNew);
    const newCount = chosenNew.length;
    const newExamNames = chosenNew
      .map((r) => r.exam?.exam_short_name ?? r.exam?.exam_name ?? "")
      .filter(Boolean);
    redeem.mutate(
      { allocations, key: keyRef.current },
      {
        onSettled: () => {
          submittingRef.current = false;
        },
        onSuccess: (res) => {
          trackEvent("Referral Months Redeemed", {
            months: used,
            courses: allocations.length,
            months_left: Math.max(0, left),
            new_exams: newCount,
            new_exam_names: newExamNames,
          });
          setConfirmOpen(false);
          setResult(res);
          keyRef.current = null;
        },
        onError: (err) => {
          const code = redeemErrorCode(err);
          if (code !== "network") keyRef.current = null;
          const examGone =
            code === "exam_not_available" ||
            code === "paper_required" ||
            code === "invalid_paper";
          if (
            code === "not_enough_months" ||
            code === "course_not_found" ||
            code === "autopay_course" ||
            examGone
          ) {
            resetChoice();
          }
          setError(
            code === "not_enough_months"
              ? rt("errNotEnough")
              : code === "autopay_course"
                ? rt("errAutopay")
                : code === "course_not_found"
                  ? rt("errNotFound")
                  : examGone
                    ? rt("errExamGone")
                    : code === "network"
                      ? rt("errNetwork")
                      : rt("errGeneric"),
          );
        },
      },
    );
  };

  const frame = (body: React.ReactNode, footer?: React.ReactNode) => (
    <ReferralLayout
      title={rt("title")}
      backHref="/dashboard/referral"
      crumbs={[{ label: rt("title") }]}
      footer={footer}
    >
      {body}
    </ReferralLayout>
  );

  if (isLoading) return frame(<ReferralSkeleton page="redeem" />);
  if (isError || !options) return frame(<ReferralError />);

  if (result) {
    const months = result.allocations.reduce((a, b) => a + b.months, 0);
    const savedLeft = Math.max(0, available - months);
    return frame(
      <div className="mx-auto max-w-[560px] px-4 pt-8 pb-6 text-center md:px-6">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[var(--color-success-bg-soft)] text-[var(--color-success)]">
          <Check size={40} strokeWidth={3} aria-hidden="true" />
        </span>
        <h2 className="mt-4 heading-large !font-extrabold text-surface-gray-normal">
          {rt("successTitle", { count: months })}
        </h2>
        <div className="mt-4 rounded-2xl border border-[var(--border-gray-subtle)] bg-white px-3.5 text-left">
          {result.allocations.map((a, i) => (
            <div
              key={a.course_id}
              className={`flex items-center gap-3 py-3 ${i ? "border-t border-[var(--border-gray-subtle)]" : ""}`}
            >
              <div className="min-w-0 flex-1">
                <p className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate body-medium !font-bold text-surface-gray-normal">
                    {a.exam_name}
                  </span>
                  {a.mode === "new" && <NewTag />}
                </p>
                <p className="body-small text-surface-gray-muted">
                  {rt("successRow", {
                    months: a.months,
                    date: a.till ? fmt(new Date(a.till)) : "",
                  })}
                </p>
              </div>
              <Link
                href={preparationHref(a.course_id)}
                className={cta("soft", "sm")}
              >
                {rt("start")}
              </Link>
            </div>
          ))}
        </div>
        {savedLeft > 0 && (
          <p className="mt-3 flex items-center justify-center gap-1.5 body-small !font-bold text-surface-gray-muted">
            <Save size={13} aria-hidden="true" />{" "}
            {rt("savedLine", { count: savedLeft })}
          </p>
        )}
        <Link href="/dashboard/referral" className={`mt-4 ${cta("outline")}`}>
          <Share2 size={16} className="text-brand" aria-hidden="true" />{" "}
          {rt("inviteMore")}
        </Link>
      </div>,
    );
  }

  if (available === 0) {
    return frame(
      <div className="mx-auto max-w-[480px] px-6 py-14 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] text-brand">
          <Gift size={28} aria-hidden="true" />
        </span>
        <p className="mt-3 heading-medium !font-bold text-surface-gray-normal">
          {rt("noMonths")}
        </p>
        <p className="mt-1 body-medium text-surface-gray-muted">
          {rt("noMonthsBody")}
        </p>
        <Link
          href="/dashboard/referral"
          className={`mt-5 ${cta("brand", "lg", false)}`}
        >
          {rt("inviteMore")}
        </Link>
      </div>,
    );
  }

  const lineFor = (r: Row): { text: string; chosen: boolean } => {
    const m = alloc[r.key] ?? 0;
    if (m)
      return {
        text: rt("chosenLine", { months: m, date: fmt(tillFor(r, m)) }),
        chosen: true,
      };
    if (r.isNew) return { text: rt("startsToday"), chosen: false };
    const c = r.course!;
    if (c.mode === "extend" && c.valid_till)
      return {
        text: rt("extendLine", { date: fmt(new Date(c.valid_till)) }),
        chosen: false,
      };
    return {
      text: c.status === "trial" ? rt("trialStarts") : rt("endedStarts"),
      chosen: false,
    };
  };

  const card = (r: Row) => {
    const m = alloc[r.key] ?? 0;
    const line = lineFor(r);
    return (
      <ExamCard
        key={r.key}
        row={r}
        months={m}
        line={line.text}
        chosen={line.chosen}
        paper={r.exam ? papers[r.exam.exam_id]?.label : undefined}
        plusDisabled={left <= 0}
        onPlus={() => tapPlus(r)}
        onMinus={() => tapMinus(r)}
        minusLabel={rt("minus", { exam: r.name })}
        plusLabel={rt("plus", { exam: r.name })}
      />
    );
  };

  const limit = isMobile ? NEW_PREVIEW.mobile : NEW_PREVIEW.desktop;
  // A chosen exam beyond the preview always stays visible.
  const shownNew = showAll
    ? newRows
    : newRows.filter((r, i) => i < limit || alloc[r.key]);
  const hiddenNames = options.hidden
    .map((h) => h.exam_name)
    .filter(Boolean) as string[];

  const autopayNote = options.hidden.length > 0 && (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-[var(--border-gray-subtle)] bg-white px-3 py-2.5 body-small text-surface-gray-muted">
      <Lock size={15} className="shrink-0" aria-hidden="true" />
      {rt("autopayNote", {
        count: hiddenNames.length || 1,
        exams: hiddenNames.join(", "),
      })}
    </p>
  );

  const unlockButton = (
    <div>
      <button
        type="button"
        onClick={openConfirm}
        className={cta(used ? "brand" : "disabled")}
      >
        <Unlock size={17} aria-hidden="true" />
        {used ? rt("unlock", { count: used }) : rt("choose")}
      </button>
      <p
        role="status"
        className="mt-1 h-5 text-center body-small !font-semibold text-[var(--color-danger)]"
      >
        {hint ?? (!confirmOpen ? error : null)}
      </p>
    </div>
  );

  return frame(
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-6 md:px-6 md:pt-2">
      <h1 className="mb-4 hidden heading-xlarge !font-extrabold text-surface-gray-normal md:block">
        {rt("title")}
      </h1>
      <div className="md:grid md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] md:items-start md:gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3 md:sticky md:top-4">
          <SummaryCard
            available={available}
            used={used}
            left={left}
            days={options.days_per_month}
          />
          <div className="hidden md:block">
            <ChoiceCard
              rows={chosenRows}
              alloc={alloc}
              lineFor={lineFor}
              left={left}
              used={used}
              button={unlockButton}
            />
          </div>
          <div className="hidden md:block">{autopayNote}</div>
        </div>

        <div className="mt-5 flex flex-col gap-5 md:mt-0 md:rounded-2xl md:border md:border-[var(--border-gray-subtle)] md:bg-white md:p-5">
          <section>
            <SectionPill>{rt("yourExams")}</SectionPill>
            {courseRows.length === 0 ? (
              <div className="mt-2.5 rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-4 text-center">
                <p className="body-medium text-surface-gray-muted">
                  {rt("noCourses")}
                </p>
                {newRows.length === 0 && (
                  <Link
                    href="/dashboard/my-courses"
                    className={`mt-3 ${cta("brand", "sm")}`}
                  >
                    {rt("addExam")}
                  </Link>
                )}
              </div>
            ) : (
              <ul className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3">
                {courseRows.map(card)}
              </ul>
            )}
          </section>

          {newRows.length > 0 && (
            <section>
              <SectionPill>{rt("newExams")}</SectionPill>
              <p className="mt-1.5 body-small text-surface-gray-muted">
                {rt("newExamsSub")}
              </p>
              <ul className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3">
                {shownNew.map(card)}
              </ul>
              {!showAll && shownNew.length < newRows.length && (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="mx-auto mt-2 flex min-h-11 cursor-pointer items-center gap-1 rounded-full px-4 body-medium !font-bold text-brand hover:bg-[var(--color-primary-bg-soft)]"
                >
                  {rt("showAll", { count: newRows.length })}
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
              )}
            </section>
          )}

          <div className="md:hidden">{autopayNote}</div>
        </div>
      </div>

      <AnimatePresence>
        {chooser && (
          <PaperChooser
            key={chooser.exam_id}
            exam={chooser}
            onClose={() => setChooser(null)}
            onPick={(paper) => onPaperPicked(chooser, paper)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {confirmOpen && (
          <Container
            isOpen={confirmOpen}
            onClose={() => !redeem.isPending && setConfirmOpen(false)}
            maxWidth={isMobile ? "max-w-full" : "max-w-[480px]"}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={confirmTitleId}
              className={isMobile ? "px-4 pt-2 pb-5" : "px-6 pt-6 pb-6"}
            >
              {isMobile && (
                <span
                  aria-hidden="true"
                  className="mx-auto mb-3 block h-1 w-10 rounded-full bg-[var(--border-gray-subtle)]"
                />
              )}
              <div className="text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-success-bg-soft)] text-[var(--color-success)]">
                  <Unlock size={26} aria-hidden="true" />
                </span>
                <p
                  id={confirmTitleId}
                  className="mt-2.5 heading-medium !font-extrabold text-surface-gray-normal"
                >
                  {rt("confirmTitle", { count: used })}
                </p>
              </div>
              <div className="mt-3">
                {chosenRows.map((r) => {
                  const from = fromFor(r);
                  return (
                    <div
                      key={r.key}
                      className="flex items-center gap-2.5 border-b border-[var(--border-gray-subtle)] py-2.5 body-medium"
                    >
                      <ExamLogo src={r.logo} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <b className="truncate text-surface-gray-normal">
                            {r.title}
                          </b>
                          {r.isNew && <NewTag />}
                        </span>
                        <span className="block body-xsmall text-surface-gray-muted">
                          {from
                            ? `${fmt(from)} → ${fmt(tillFor(r, alloc[r.key]))}`
                            : rt("todayTo", {
                                date: fmt(tillFor(r, alloc[r.key])),
                              })}
                        </span>
                      </span>
                      <b className="shrink-0 text-brand">
                        {rt("monthsCount", { count: alloc[r.key] })}
                      </b>
                    </div>
                  );
                })}
                <div className="flex items-center gap-2.5 border-b border-[var(--border-gray-subtle)] py-2.5 body-medium">
                  <span className="flex flex-1 items-center gap-2 text-surface-gray-muted">
                    <Save size={16} aria-hidden="true" /> {rt("leftAfter")}
                  </span>
                  <b className="text-surface-gray-normal">
                    {rt("leftAfterValue", { count: left })}
                  </b>
                </div>
                {summary?.user_type === "sub" && (
                  <div className="flex items-center gap-2.5 py-2.5 body-medium">
                    <span className="flex flex-1 items-center gap-2 text-surface-gray-muted">
                      <ShieldCheck size={16} aria-hidden="true" />{" "}
                      {rt("autopayPlan")}
                    </span>
                    <b className="text-[var(--color-success-strong)]">
                      {rt("notChanged")}
                    </b>
                  </div>
                )}
              </div>
              <p className="mt-2 text-center body-xsmall text-surface-gray-muted">
                {rt("backToBack")}
              </p>
              <p
                role="status"
                className="mt-2 min-h-5 text-center body-small !font-semibold text-[var(--color-danger)]"
              >
                {error}
              </p>
              <button
                type="button"
                onClick={submit}
                disabled={redeem.isPending}
                className={`mt-2 ${cta("success")}`}
              >
                {rt("yesUnlock")}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={redeem.isPending}
                className="mt-1 min-h-11 w-full cursor-pointer rounded-full body-medium !font-bold text-surface-gray-muted hover:bg-[var(--background-gray-subtle)]"
              >
                {rt("change")}
              </button>
            </div>
          </Container>
        )}
      </AnimatePresence>
    </div>,
    unlockButton,
  );
}

function NewTag() {
  const rt = useTranslations("Referral.redeem");
  return (
    <span className="shrink-0 rounded-full bg-[var(--color-success)] px-1.5 py-px body-xsmall !font-bold leading-tight text-white">
      {rt("newTag")}
    </span>
  );
}

/** Real exam logo in a circle; a neutral book icon when the exam has none or it fails to load. */
function ExamLogo({ src, size = "md" }: { src: string | null; size?: "sm" | "md" }) {
  const [broken, setBroken] = useState(false);
  const box = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  return (
    <span className={`relative flex ${box} shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-primary-bg-soft)] text-brand`}>
      {src && !broken ? (
        <Image src={src} alt="" fill sizes="40px" className="object-cover" unoptimized onError={() => setBroken(true)} />
      ) : (
        <BookOpen size={size === "sm" ? 15 : 18} aria-hidden="true" />
      )}
    </span>
  );
}

/** Deep-blue card (same treatment as "Your referrals"): months, days per month, gift art, month slots. Phone: edge-to-edge under the app bar, like the Refer & earn hero. */
function SummaryCard({
  available,
  used,
  left,
  days,
}: {
  available: number;
  used: number;
  left: number;
  days: number;
}) {
  const rt = useTranslations("Referral.redeem");
  return (
    <section className="relative -mx-4 -mt-4 overflow-hidden bg-[var(--color-brand-dark)] px-4 pt-4 pb-3.5 text-white md:mx-0 md:mt-0 md:rounded-2xl md:px-5 md:pt-5 md:pb-4">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_30%,var(--color-brand)_0%,transparent_55%)] opacity-70 [mask-image:linear-gradient(to_bottom,transparent,black_72px)] md:[mask-image:none]"
      />
      <div className="relative flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="heading-xlarge !font-extrabold !leading-tight text-white">
            {rt("have", { count: available })}
          </h2>
          <p className="mt-1 body-small text-white/90">
            {rt("perMonth", { days })}
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={GIFT_ART}
          alt=""
          width={288}
          height={288}
          className="-mr-1 h-[92px] w-[92px] shrink-0 object-contain md:h-[120px] md:w-[120px]"
        />
      </div>
      <div className="relative mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/25 pt-3">
        {/* Slots only while they fit (the old screen's cap): one per month, green tick when chosen. */}
        {available <= 12 && (
          <div className="flex flex-wrap gap-1.5" aria-hidden="true">
            {Array.from({ length: available }).map((_, i) => (
              <span
                key={i}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 ${i < used ? "border-[var(--color-success)] bg-[var(--color-success)] text-white" : "border-dashed border-white/60"}`}
              >
                {i < used && <Check size={14} strokeWidth={3} />}
              </span>
            ))}
          </div>
        )}
        <p
          className={`body-small !font-bold text-white ${available <= 12 ? "border-l border-white/30 pl-3" : ""}`}
          aria-live="polite"
        >
          {rt("chosenSummary", { chosen: used, left: Math.max(0, left) })}
        </p>
      </div>
    </section>
  );
}

/** Desktop left column: what is chosen so far, months saved for later, the Unlock button. */
function ChoiceCard({
  rows,
  alloc,
  lineFor,
  left,
  used,
  button,
}: {
  rows: Row[];
  alloc: Record<string, number>;
  lineFor: (r: Row) => { text: string };
  left: number;
  used: number;
  button: React.ReactNode;
}) {
  const rt = useTranslations("Referral.redeem");
  return (
    <section className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-4">
      <h2 className="heading-medium !font-bold text-surface-gray-normal">
        {rt("yourChoice")}
      </h2>
      {rows.length === 0 ? (
        <p className="mt-2 rounded-xl bg-[var(--background-gray-subtle)] px-3 py-3 body-small text-surface-gray-muted">
          {rt("choiceEmpty")}
        </p>
      ) : (
        <ul className="mt-2 rounded-xl border border-[var(--border-gray-subtle)] px-3">
          {rows.map((r, i) => (
            <li
              key={r.key}
              className={`flex items-center gap-2.5 py-2.5 ${i ? "border-t border-[var(--border-gray-subtle)]" : ""}`}
            >
              <ExamLogo src={r.logo} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate body-medium !font-bold text-surface-gray-normal">
                    {r.title}
                  </span>
                  {r.isNew && <NewTag />}
                </p>
                <p className="truncate body-xsmall !font-bold text-[var(--color-success-strong)]">
                  {alloc[r.key] ? lineFor(r).text : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {used > 0 && left > 0 && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--color-highlight-yellow-bg)] px-3 py-2 body-small !font-bold text-[var(--color-highlight-yellow-text)]">
          <Gift size={15} className="shrink-0" aria-hidden="true" />
          {rt("savedForLater", { count: left })}
        </p>
      )}
      <div className="mt-3">{button}</div>
    </section>
  );
}

function ExamCard({
  row,
  months,
  line,
  chosen,
  paper,
  plusDisabled,
  onPlus,
  onMinus,
  minusLabel,
  plusLabel,
}: {
  row: Row;
  months: number;
  line: string;
  chosen: boolean;
  paper?: string;
  plusDisabled: boolean;
  onPlus: () => void;
  onMinus: () => void;
  minusLabel: string;
  plusLabel: string;
}) {
  return (
    <li
      className={`flex items-center gap-3 rounded-2xl border-[1.5px] p-3 transition-colors ${months ? "border-brand bg-[var(--color-primary-bg-soft)]" : "border-[var(--border-gray-subtle)] bg-white"}`}
    >
      <ExamLogo src={row.logo} />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5">
          <span
            className="truncate body-large !font-bold text-surface-gray-normal"
            title={row.name}
          >
            {row.title}
          </span>
          {row.isNew && <NewTag />}
        </p>
        {paper && (
          <p className="truncate body-xsmall text-surface-gray-muted">
            {paper}
          </p>
        )}
        <p
          className={`truncate body-xsmall ${chosen ? "!font-bold text-[var(--color-success-strong)]" : "text-surface-gray-muted"}`}
        >
          {line}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-[var(--border-gray-subtle)] bg-white p-0.5">
        <button
          type="button"
          onClick={onMinus}
          disabled={!months}
          aria-label={minusLabel}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] text-brand disabled:cursor-default disabled:bg-[var(--background-gray-subtle)] disabled:text-[var(--color-text-gray-disabled)]"
        >
          <Minus size={16} />
        </button>
        <b
          className="min-w-[20px] text-center body-medium text-surface-gray-normal"
          aria-live="polite"
        >
          {months}
        </b>
        <button
          type="button"
          onClick={onPlus}
          disabled={plusDisabled}
          aria-label={plusLabel}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] text-brand disabled:cursor-default disabled:bg-[var(--background-gray-subtle)] disabled:text-[var(--color-text-gray-disabled)]"
        >
          <Plus size={16} />
        </button>
      </div>
    </li>
  );
}

/**
 * Which paper a free month starts on a several-paper exam: the same tree and rules as "add exam" / onboarding
 * (`GET /v1/exam/all-levels/{id}` via useLevels, helpers from lib/onboarding/levelChoice, OptionSelectionCard),
 * one path down to a leaf. BottomSheet on phones, Modal on desktop.
 */
function PaperChooser({
  exam,
  onClose,
  onPick,
}: {
  exam: RedeemNewExam;
  onClose: () => void;
  onPick: (paper: Paper) => void;
}) {
  const rt = useTranslations("Referral.redeem");
  const t = useTranslations();
  const locale = useLocale();
  const isMobile = useIsMobile();
  const Container = isMobile ? BottomSheet : Modal;
  const titleId = useId();
  const qc = useQueryClient();
  const { levels, loading, error } = useLevels(exam.exam_id);
  const [path, setPath] = useState<Level[]>([]);
  const [queries, setQueries] = useState<Record<number, string>>({});
  const [pickHint, setPickHint] = useState(false);

  // An exam with one paper at the top: pick it (same as onboarding, CC-111).
  useEffect(() => {
    if (levels.length > 0 && path.length === 0) setPath(initialPath(levels));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levels]);

  const trans = useMemo(
    () =>
      new Map(
        levels.map((l) => [
          l.id,
          parseTranslation<LevelTranslation>(l.translation),
        ]),
      ),
    [levels],
  );
  const nameOf = (l: Level) => trans.get(l.id)?.[locale]?.name ?? l.name ?? "";
  const complete = isPathComplete(levels, path);
  const single = levels.filter((l) => l.parent_id === null).length === 1;
  const examName = exam.exam_short_name ?? exam.exam_name ?? "";

  const retry = async () => {
    await qc.cancelQueries({ queryKey: LEVELS_QUERY_KEY(exam.exam_id) });
    await qc.refetchQueries({ queryKey: LEVELS_QUERY_KEY(exam.exam_id) });
  };

  const confirm = () => {
    if (!complete) {
      setPickHint(true);
      return;
    }
    onPick({
      ids: path.map((p) => Number(p.id)),
      label: path.map(nameOf).filter(Boolean).join(" · "),
    });
  };

  return (
    <Container
      isOpen
      onClose={onClose}
      maxWidth={isMobile ? "max-w-full" : "max-w-[560px]"}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={
          isMobile
            ? "flex max-h-[90dvh] flex-col"
            : "flex max-h-[85dvh] flex-col"
        }
      >
        <div className={isMobile ? "shrink-0 px-4 pt-2" : "shrink-0 px-6 pt-6"}>
          {isMobile && (
            <span
              aria-hidden="true"
              className="mx-auto mb-3 block h-1 w-10 rounded-full bg-[var(--border-gray-subtle)]"
            />
          )}
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <ExamLogo src={exam.exam_logo} />
              <div className="min-w-0">
                <h2
                  id={titleId}
                  className="heading-medium !font-bold text-surface-gray-normal"
                >
                  {rt("paperTitle", { exam: examName })}
                </h2>
                <p className="body-small text-surface-gray-muted">
                  {rt("paperSub")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Referral.ask.close")}
              className="-mr-1.5 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-surface-gray-normal hover:bg-[var(--background-gray-subtle)]"
            >
              <X size={22} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          className={`min-h-0 flex-1 overflow-y-auto ${isMobile ? "px-4 pt-3" : "px-6 pt-4"}`}
        >
          {error ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="body-medium !font-semibold text-surface-gray-normal">
                {t("Referral.loadError")}
              </p>
              <button
                type="button"
                onClick={retry}
                className={cta("brand", "sm")}
              >
                {t("Referral.retry")}
              </button>
            </div>
          ) : loading ? (
            <div className="flex flex-col gap-2 pb-2">
              <Skeleton className="h-5 w-40 rounded" />
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ) : (
            groupsToShow(levels, path).map(({ depth, options }) => {
              if (depth === 0 && single) return null;
              const heading =
                depth === 0
                  ? t(
                      "modals.buySingleCourseModal.paperSelection.selectPaperTitle",
                      { exam: `${examName} Exam` },
                    )
                  : (trans.get(options[0].id)?.[locale]?.group ?? "");
              const query = queries[depth] ?? "";
              const shown = filterOptions(
                options,
                query,
                nameOf,
                path[depth]?.id,
              );
              return (
                <div key={depth} className="mb-4 flex flex-col gap-2">
                  <p className="body-medium !font-bold text-surface-gray-normal">
                    {heading}
                  </p>
                  {options.length > SEARCH_MIN_OPTIONS && (
                    <Input
                      type="search"
                      value={query}
                      onChange={(e) =>
                        setQueries((q) => ({ ...q, [depth]: e.target.value }))
                      }
                      placeholder={t("Onboarding.subject.search")}
                      aria-label={t("Onboarding.subject.search")}
                      className="h-10 !text-base"
                    />
                  )}
                  {shown.length === 0 ? (
                    <p
                      role="status"
                      className="py-2 body-small text-surface-gray-muted"
                    >
                      {t("Onboarding.subject.noResults")}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      {shown.map((level) => {
                        const tr = trans.get(level.id)?.[locale];
                        return (
                          <OptionSelectionCard
                            key={level.id}
                            borderRadius={12}
                            selected={path[depth]?.id === level.id}
                            showIcon
                            onClick={() => {
                              setPath((prev) =>
                                pathAfterSelect(prev, depth, level),
                              );
                              setPickHint(false);
                            }}
                            content={
                              <span className="flex flex-col items-start">
                                <span className="body-medium !font-bold text-surface-gray-normal">
                                  {nameOf(level)}
                                </span>
                                {depth === 0 && tr?.detail && (
                                  <span className="body-small text-surface-gray-muted">
                                    {tr.detail}
                                  </span>
                                )}
                              </span>
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div
          className={`shrink-0 border-t border-[var(--border-gray-subtle)] ${isMobile ? "px-4 pt-2 pb-4" : "px-6 pt-3 pb-6"}`}
        >
          {/* The hint has its own reserved line, so the button never moves under the finger. */}
          <p
            role="status"
            className="h-5 text-center body-small !font-semibold text-brand"
          >
            {pickHint && !complete ? rt("paperHint") : ""}
          </p>
          <button
            type="button"
            onClick={confirm}
            disabled={loading || Boolean(error)}
            className={`mt-1 ${cta(complete ? "brand" : "disabled")}`}
          >
            <Plus size={17} aria-hidden="true" />
            {rt("paperAdd")}
          </button>
        </div>
      </div>
    </Container>
  );
}
