"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import MainButton from "@/components/ui/button/main-button";
import { trackEvent } from "@/lib/analytics/browser";
import { payPlanLabel } from "@/lib/analytics/paymentFunnel";
import { getPriceForVariant } from "@/lib/payment/examPriceOverrides";
import {
  LEARN_DEFAULT_PLAN,
  learnPlanStorageKey,
  parseSavedPlan,
  planPriceDisplay,
  type LearnPlanVariant,
} from "@/lib/dashboard/learnPriority";
import TicketTear, { TicketStubLines } from "@/components/ui/ticket/TicketTear";
import type { ExamEnrollmentWithExam } from "@/lib/dashboard/learning";
import { useLearnCourse } from "./useLearnCourse";

// Read the saved plan before the browser paints (no flash of the default plan); plain useEffect on the server.
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The three plans the payment page sells (its `?plan=` values), in the order the card shows them. */
const PLANS: { variant: LearnPlanVariant; label: "o12PlanMonthly" | "o12PlanMonth" | "o12PlanYear"; tag: "o12TagAutopay" | "o12TagOnetime" | "o12TagBest"; recommended?: boolean }[] = [
  { variant: "1month", label: "o12PlanMonthly", tag: "o12TagAutopay", recommended: true },
  { variant: "1month-onetime", label: "o12PlanMonth", tag: "o12TagOnetime" },
  { variant: "1year", label: "o12PlanYear", tag: "o12TagBest" },
];

/**
 * Learn page payment widget, client pick 2026-12-04: "Option 7's payment widget" of the v10 mockup = `PAY2.Q7`
 * "Price ticket + plans" (the later `PAY2` object overrides the earlier "Your path to 90" Q7, and the rendered
 * Option 7 tab shows this ticket inside the blue block, under the course card).
 *
 * Green "FROM ₹99 / MONTH" stub, "Full {exam} course", the payment page's three real plans (prices from
 * `examPriceOverrides`, never hardcoded), Continue -> `/payment/initiated?plan=<picked>` (the page preselects it).
 * No "Maybe later" / dismiss (user 2026-12-04): the card stays while the course is unpaid.
 * Visibility = FreeVsFullCard's rule: a level is picked and the course is not paid.
 * Phase 155b: the picked plan is remembered per course on this device (localStorage, optional), so coming back from
 * the payment page shows the same plan; an unknown saved value falls back to the Recommended ₹99 autopay.
 */
export default function PlanTicketCard({
  className,
  course: courseProp,
}: {
  className?: string;
  /**
   * The course this ticket sells. Omitted = the Learn course (`useLearnCourse`, as before). Passed by the phone
   * carousel so each course slide carries its OWN ticket and both swipe together (client 2026-12-08).
   */
  course?: ExamEnrollmentWithExam | null;
}) {
  const t = useTranslations("DashboardHome");
  // The payment page's own "Recommended" plan badge wording (payment.design.recommended), reused.
  const tp = useTranslations("payment.design");
  const learn = useLearnCourse();
  const course = courseProp !== undefined ? courseProp : learn.course;
  const courseKey = course?.group_code ? String(course.group_code) : "";
  // One choice per course (swiping to another course shows that course's own choice).
  const [chosen, setChosen] = useState<Record<string, LearnPlanVariant>>({});
  const picked: LearnPlanVariant = chosen[courseKey] ?? LEARN_DEFAULT_PLAN;
  const going = useRef(false);

  useBeforePaint(() => {
    if (!courseKey || chosen[courseKey]) return;
    let saved: LearnPlanVariant | null = null;
    try {
      saved = parseSavedPlan(window.localStorage.getItem(learnPlanStorageKey(courseKey)));
    } catch {
      saved = null; // storage blocked: the default plan
    }
    if (saved) setChosen((c) => ({ ...c, [courseKey]: saved }));
  }, [courseKey]);

  const pick = (v: LearnPlanVariant) => {
    if (!courseKey) return;
    setChosen((c) => ({ ...c, [courseKey]: v }));
    try {
      window.localStorage.setItem(learnPlanStorageKey(courseKey), v);
    } catch {
      /* storage blocked: the choice lasts for this visit only */
    }
  };

  if (!course?.group_code || !course.stage_id || course.status === "active") return null;

  const exam = course.exam?.short_name ?? "";
  const monthly = getPriceForVariant("1month", null, exam || undefined);
  const price = getPriceForVariant(picked, null, exam || undefined);
  const renew = course.status === "expired";

  // Phase 169: the button is a link (MainButton href, same URL as the old router.push); this runs first and keeps the
  // side effects: remember the plan, fire the event once.
  const q = new URLSearchParams({ exam_id: String(course.group_code), course_name: exam, source: "my_courses_card_clicked", plan: picked });
  const payHref = `/payment/initiated?${q.toString()}`;
  const buy = () => {
    if (going.current) return; // double tap: one event
    going.current = true;
    window.setTimeout(() => (going.current = false), 2000); // if the navigation never happens, the button works again
    pick(picked); // remember it also when the default was never tapped
    trackEvent("Purchase Intent Initiated", {
      entry_point: "learn_dashboard",
      product_id: exam,
      plan: payPlanLabel(picked, price),
      price,
    });
  };

  return (
    <section
      className={clsx("relative rounded-[12px] border border-[var(--color-success)]/40 bg-white", className)}
      data-testid="plan-ticket"
      aria-label={t("o12PayTitle", { exam })}
    >
      <div className="flex items-stretch">
        <div className="-mt-px -ml-px flex w-[76px] shrink-0 flex-col items-center justify-center rounded-tl-[11px] bg-gradient-to-br from-[var(--color-success)] to-[var(--color-success-strong)] py-3 text-center text-white">
          <TicketStubLines top={t("o12StubFrom")} value={`₹${monthly}`} bottom={t("o12StubMonth")} valueClassName="heading-xlarge" />
        </div>
        <div className="min-w-0 flex-1 py-3.5 pr-3.5 pl-4">
          <h2 className="heading-medium !font-bold text-surface-gray-normal">{t("o12PayTitle", { exam })}</h2>
          <p className="body-small !font-normal text-surface-gray-subtle">{t("o12PaySub")}</p>
        </div>
      </div>

      {/* Tear line; the notches show the blue block behind the card (same clipped-circle technique as the Daily Test ticket). */}
      <TicketTear
        lineClassName="border-[var(--color-success)]/30"
        className="px-4 pt-3 pb-3.5"
        fillClassName="bg-[var(--color-brand-dark)]"
        bordered={false}
      >
        <div role="radiogroup" aria-label={t("o12PaySub")} className="mt-1.5 grid grid-cols-3 gap-1.5">
          {PLANS.map((p) => {
            const on = p.variant === picked;
            const { price: amount, original } = planPriceDisplay(
              p.variant,
              getPriceForVariant(p.variant, null, exam || undefined),
            );
            return (
              <button
                key={p.variant}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pick(p.variant)}
                className={clsx(
                  "relative flex min-h-[64px] cursor-pointer flex-col items-center justify-center rounded-md border-[1.5px] px-0.5 pt-3 pb-2 text-center",
                  on ? "border-[var(--color-success)] bg-[var(--color-success-bg-soft)]" : "border-[var(--color-border-gray-subtle)] bg-white",
                )}
              >
                {p.recommended && (
                  <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--color-success)] px-1.5 body-xsmall !font-bold leading-[18px] text-white">
                    {tp("recommended")}
                  </span>
                )}
                <span className="body-xsmall !font-bold text-surface-gray-subtle">{t(p.label)}</span>
                {/* Current + struck price always on ONE line (user 2026-12-04); the struck one is the smaller text. */}
                <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                  <span className={clsx("heading-small !font-bold tabular-nums", on ? "text-[var(--color-success-strong)]" : "text-surface-gray-normal")}>
                    ₹{amount}
                  </span>
                  {original != null && (
                    <span className="body-xsmall tabular-nums text-surface-gray-muted line-through" aria-label={t("o12WasPrice", { price: original })}>
                      ₹{original}
                    </span>
                  )}
                </span>
                <span className="body-xsmall !font-bold text-[var(--color-success-strong)]">{t(p.tag)}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3">
          <MainButton
            fullWidth
            size="md"
            color="success"
            showShimmer
            text={t(renew ? "o12RenewCta" : "o12PayCta", { price })}
            rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
            onClick={buy}
            href={payHref}
          />
        </div>
      </TicketTear>
    </section>
  );
}
