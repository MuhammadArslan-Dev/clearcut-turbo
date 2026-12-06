"use client";

import React, { useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Check, Gift, Lock, Minus, Plus, Save, Share2, ShieldCheck, Unlock } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { AnimatePresence } from "framer-motion";
import { BottomSheet } from "@/components/features/Sheets/BottomSheet";
import { Modal } from "@/components/features/Sheets/Modal";
import { useIsMobile } from "@/hooks/useIsMobile";
import { trackEvent } from "@/lib/analytics/browser";
import { preparationHref } from "@/lib/courseLinks";
import type { RedeemCourse, RedeemResult } from "@/lib/api/referral";
import ReferralLayout from "./ReferralLayout";
import { ReferralError, ReferralSkeleton } from "./ReferralStates";
import { redeemErrorCode, useRedeemMonths, useRedeemOptions, useReferralSummary } from "./hooks/useReferral";

const INTL_LOCALE: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };
const DAY = 86_400_000;

function newKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID().replace(/-/g, "")
    : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

/** Phase 163: put free months on exams — design 4A (pick), 4B (confirm), 4C (success), 4D (one exam). */
export default function ReferralRedeem() {
  const rt = useTranslations("Referral.redeem");
  const { data: options, isLoading, isError, refetch } = useRedeemOptions();
  const { data: summary } = useReferralSummary();
  const redeem = useRedeemMonths();
  const locale = useLocale();
  const fmt = (d: Date) => new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? "en-GB", { day: "numeric", month: "short" }).format(d);

  const [alloc, setAlloc] = useState<Record<string, number>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  // App pattern: BottomSheet on phones, Modal on desktop.
  const isMobile = useIsMobile();
  const Container = useMemo(() => (isMobile ? BottomSheet : Modal), [isMobile]);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RedeemResult | null>(null);
  // One key per confirmed choice: a retry after a network failure re-sends the same key (no double redeem).
  const keyRef = useRef<string | null>(null);
  // Synchronous double-tap guard: `isPending` only changes on the next render, so two fast taps both saw false.
  const submittingRef = useRef(false);

  const available = options?.available_months ?? 0;
  const used = useMemo(() => Object.values(alloc).reduce((a, b) => a + b, 0), [alloc]);
  const left = available - used;
  const dayMs = (options?.days_per_month ?? 30) * DAY;

  const tillFor = (c: RedeemCourse, months: number) => {
    const end = c.valid_till ? new Date(c.valid_till).getTime() : 0;
    const base = c.mode === "extend" && end > Date.now() ? end : Date.now();
    return new Date(base + months * dayMs);
  };

  const step = (courseId: string, d: 1 | -1) => {
    setHint(null);
    setError(null);
    keyRef.current = null;
    setAlloc((a) => {
      const cur = a[courseId] ?? 0;
      const total = Object.values(a).reduce((x, y) => x + y, 0);
      if (d > 0 && total >= available) return a;
      return { ...a, [courseId]: Math.max(0, cur + d) };
    });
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
    const allocations = Object.entries(alloc)
      .filter(([, m]) => m > 0)
      .map(([course_id, months]) => ({ course_id, months }));
    redeem.mutate(
      { allocations, key: keyRef.current },
      {
        onSettled: () => {
          submittingRef.current = false;
        },
        onSuccess: (res) => {
          trackEvent("Referral Months Redeemed", { months: used, courses: allocations.length, months_left: Math.max(0, left) });
          setConfirmOpen(false);
          setResult(res);
          keyRef.current = null;
        },
        onError: (err) => {
          const code = redeemErrorCode(err);
          if (code !== "network") keyRef.current = null;
          if (code === "not_enough_months" || code === "course_not_found" || code === "autopay_course") {
            setAlloc({});
            refetch();
          }
          setError(
            code === "not_enough_months"
              ? rt("errNotEnough")
              : code === "autopay_course"
                ? rt("errAutopay")
                : code === "course_not_found"
                  ? rt("errNotFound")
                  : code === "network"
                    ? rt("errNetwork")
                    : rt("errGeneric"),
          );
        },
      },
    );
  };

  const frame = (body: React.ReactNode, footer?: React.ReactNode) => (
    <ReferralLayout title={rt("title")} backHref="/dashboard/referral" crumbs={[{ label: rt("title") }]} footer={footer}>
      {body}
    </ReferralLayout>
  );

  if (isLoading) return frame(<ReferralSkeleton />);
  if (isError || !options) return frame(<ReferralError />);

  if (result) {
    const months = result.allocations.reduce((a, b) => a + b.months, 0);
    const savedLeft = Math.max(0, available - months);
    return frame(
      <div className="mx-auto max-w-[560px] px-4 pt-8 pb-6 text-center md:px-6">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[var(--color-success-bg-soft)] text-[var(--color-success)]">
          <Check size={40} strokeWidth={3} aria-hidden="true" />
        </span>
        <h2 className="mt-4 heading-large !font-extrabold text-surface-gray-normal">{rt("successTitle", { count: months })}</h2>
        <div className="mt-4 rounded-2xl border border-[var(--border-gray-subtle)] bg-white px-3.5 text-left">
          {result.allocations.map((a, i) => (
            <div key={a.course_id} className={`flex items-center gap-3 py-3 ${i ? "border-t border-[var(--border-gray-subtle)]" : ""}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate body-medium !font-bold text-surface-gray-normal">{a.exam_name}</p>
                <p className="body-small text-surface-gray-muted">
                  {rt("successRow", { months: a.months, date: a.till ? fmt(new Date(a.till)) : "" })}
                </p>
              </div>
              <Link
                href={preparationHref(a.course_id)}
                className="shrink-0 rounded-full bg-[var(--color-primary-bg-soft)] px-3 py-1.5 body-small !font-bold text-brand"
              >
                {rt("start")}
              </Link>
            </div>
          ))}
        </div>
        {savedLeft > 0 && (
          <p className="mt-3 flex items-center justify-center gap-1.5 body-small !font-bold text-surface-gray-muted">
            <Save size={13} aria-hidden="true" /> {rt("savedLine", { count: savedLeft })}
          </p>
        )}
        <Link
          href="/dashboard/referral"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[var(--border-gray-subtle)] bg-white py-3 body-medium !font-bold text-surface-gray-muted"
        >
          <Share2 size={16} className="text-brand" aria-hidden="true" /> {rt("inviteMore")}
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
        <p className="mt-3 heading-medium !font-bold text-surface-gray-normal">{rt("noMonths")}</p>
        <p className="mt-1 body-medium text-surface-gray-muted">{rt("noMonthsBody")}</p>
        <Link href="/dashboard/referral" className="mt-5 inline-flex rounded-full bg-brand px-6 py-2.5 body-medium !font-bold text-white">
          {rt("inviteMore")}
        </Link>
      </div>,
    );
  }

  const unlockButton = (
    <div>
      <button
        type="button"
        onClick={openConfirm}
        className={`flex w-full items-center justify-center gap-2 rounded-full py-3 body-large !font-bold text-white ${used ? "bg-brand" : "bg-[var(--color-text-gray-disabled)]"}`}
      >
        <Unlock size={17} aria-hidden="true" />
        {used ? rt("unlock", { count: used }) : rt("choose")}
      </button>
      <p role="status" className="mt-1 h-5 text-center body-small !font-semibold text-[var(--color-danger)]">
        {hint ?? (!confirmOpen ? error : null)}
      </p>
    </div>
  );

  return frame(
    <div className="mx-auto max-w-[640px] px-4 pt-4 pb-6 md:px-6">
      <div className="rounded-2xl border-[1.5px] border-[var(--color-success-faded)] bg-[var(--color-success-bg-soft)] p-3.5">
        <div className="flex items-center gap-2.5">
          <Gift size={22} className="text-[var(--color-success-strong)]" aria-hidden="true" />
          <div>
            <p className="body-large !font-bold text-surface-gray-normal">{rt("have", { count: available })}</p>
            <p className="body-small text-surface-gray-muted">{rt("haveSub")}</p>
          </div>
        </div>
        {available <= 12 && (
          <div className="mt-2.5 grid grid-cols-6 gap-1.5" aria-hidden="true">
            {Array.from({ length: available }).map((_, i) => (
              <span
                key={i}
                className={`flex h-7 items-center justify-center rounded-lg border-2 ${i < used ? "border-[var(--color-success)] bg-[var(--color-success)] text-white" : "border-dashed border-[var(--color-success-faded)] bg-white"}`}
              >
                {i < used && <Check size={13} strokeWidth={3} />}
              </span>
            ))}
          </div>
        )}
        <div className="mt-1.5 flex body-small !font-bold">
          <span className="flex-1 text-[var(--color-success-strong)]">{rt("chosen", { count: used })}</span>
          <span className={left ? "text-surface-gray-muted" : "text-[var(--color-success-strong)]"}>{left ? rt("left", { count: left }) : rt("noneLeft")}</span>
        </div>
      </div>

      {options.courses.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-4 text-center">
          <p className="body-medium text-surface-gray-muted">{rt("noCourses")}</p>
          <Link href="/dashboard/my-courses" className="mt-3 inline-flex rounded-full bg-brand px-5 py-2 body-medium !font-bold text-white">
            {rt("addExam")}
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-4 mb-2 body-xsmall !font-bold tracking-wide text-surface-gray-muted">{rt("howMany")}</p>
          <ul className="flex flex-col gap-2">
            {options.courses.map((c) => {
              const m = alloc[c.course_id] ?? 0;
              const exam = c.exam_name ?? c.exam_short_name ?? "";
              return (
                <li
                  key={c.course_id}
                  className={`flex items-center gap-3 rounded-2xl border-[1.5px] p-3 ${m ? "border-brand bg-[var(--color-primary-bg-soft)]" : "border-[var(--border-gray-subtle)] bg-white"}`}
                >
                  <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[var(--background-gray-subtle)]">
                    {c.exam_logo && <Image src={c.exam_logo} alt="" fill sizes="40px" className="object-cover" unoptimized />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate body-medium !font-bold text-surface-gray-normal">{exam}</p>
                    <p className={`truncate body-xsmall ${m ? "!font-bold text-[var(--color-success-strong)]" : "text-surface-gray-muted"}`}>
                      {m
                        ? rt("chosenLine", { months: m, date: fmt(tillFor(c, m)) })
                        : c.mode === "extend" && c.valid_till
                          ? rt("extendLine", { date: fmt(new Date(c.valid_till)) })
                          : rt("activateLine")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-[var(--border-gray-subtle)] bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => step(c.course_id, -1)}
                      disabled={!m}
                      aria-label={rt("minus", { exam })}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] text-brand disabled:bg-[var(--background-gray-subtle)] disabled:text-[var(--color-text-gray-disabled)]"
                    >
                      <Minus size={16} />
                    </button>
                    <b className="min-w-[20px] text-center body-medium text-surface-gray-normal" aria-live="polite">
                      {m}
                    </b>
                    <button
                      type="button"
                      onClick={() => step(c.course_id, 1)}
                      disabled={left <= 0}
                      aria-label={rt("plus", { exam })}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] text-brand disabled:bg-[var(--background-gray-subtle)] disabled:text-[var(--color-text-gray-disabled)]"
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {options.hidden.length > 0 && (
        <p className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-[var(--border-gray-subtle)] bg-white px-3 py-2.5 body-small text-surface-gray-muted">
          <Lock size={15} className="shrink-0" aria-hidden="true" />
          {rt("hiddenNote", { exams: options.hidden.map((h) => h.exam_name).filter(Boolean).join(", ") })}
        </p>
      )}

      <div className="mt-5 hidden md:block">{unlockButton}</div>

      <AnimatePresence>
        {confirmOpen && (
      <Container isOpen={confirmOpen} onClose={() => !redeem.isPending && setConfirmOpen(false)} maxWidth={isMobile ? "max-w-full" : "max-w-[480px]"}>
        <div className={isMobile ? "px-4 pt-5 pb-5" : "px-6 pt-6 pb-6"}>
          <div className="text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-success-bg-soft)] text-[var(--color-success)]">
              <Unlock size={26} aria-hidden="true" />
            </span>
            <p className="mt-2.5 heading-medium !font-extrabold text-surface-gray-normal">{rt("confirmTitle", { count: used })}</p>
          </div>
          <div className="mt-3">
            {options.courses
              .filter((c) => alloc[c.course_id])
              .map((c) => (
                <div key={c.course_id} className="flex items-center gap-2.5 border-b border-[var(--border-gray-subtle)] py-2.5 body-medium">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-surface-gray-normal">{c.exam_name}</b>
                    <span className="body-xsmall text-surface-gray-muted">
                      {fmt(new Date(c.mode === "extend" && c.valid_till && new Date(c.valid_till).getTime() > Date.now() ? c.valid_till : Date.now()))} →{" "}
                      {fmt(tillFor(c, alloc[c.course_id]))}
                    </span>
                  </span>
                  <b className="shrink-0 text-brand">{rt("monthsCount", { count: alloc[c.course_id] })}</b>
                </div>
              ))}
            <div className="flex items-center gap-2.5 border-b border-[var(--border-gray-subtle)] py-2.5 body-medium">
              <span className="flex flex-1 items-center gap-2 text-surface-gray-muted">
                <Save size={16} aria-hidden="true" /> {rt("leftAfter")}
              </span>
              <b className="text-surface-gray-normal">{rt("leftAfterValue", { count: left })}</b>
            </div>
            {summary?.user_type === "sub" && (
              <div className="flex items-center gap-2.5 py-2.5 body-medium">
                <span className="flex flex-1 items-center gap-2 text-surface-gray-muted">
                  <ShieldCheck size={16} aria-hidden="true" /> {rt("autopayPlan")}
                </span>
                <b className="text-[var(--color-success-strong)]">{rt("notChanged")}</b>
              </div>
            )}
          </div>
          <p className="mt-2 text-center body-xsmall text-surface-gray-muted">{rt("backToBack")}</p>
          <p role="status" className="mt-2 min-h-5 text-center body-small !font-semibold text-[var(--color-danger)]">
            {error}
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={redeem.isPending}
            className="mt-2 w-full rounded-full bg-[var(--color-success)] py-3 body-large !font-bold text-white disabled:opacity-70"
          >
            {rt("yesUnlock")}
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            disabled={redeem.isPending}
            className="mt-1 w-full py-2.5 body-medium !font-bold text-surface-gray-muted"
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
