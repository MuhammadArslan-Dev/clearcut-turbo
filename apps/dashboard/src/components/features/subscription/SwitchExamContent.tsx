"use client";

import React, { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import MainButton from "@/components/ui/button/main-button";
import { CrossIcon } from "@/components/ui/icons";
import OptionSelectionCard from "@/components/ui/cards/option-selection-card";
import { trackEvent } from "@/lib/analytics/browser";
import { isApiError } from "@/lib/api/api-error";
import { switchSubscriptionCourse, type Subscription } from "@/lib/payment/payment";
import { changeCourse } from "@/lib/dashboard/learning";
import { PAYMENT_HISTORY_KEY } from "@/hooks/payment/usePaymentHistory";
import { MY_COURSES_KEY, useMyActiveCourses } from "@/hooks/course/useMyActiveCourses";

/** Phase 181: refusals the backend names in its `error` field (see SubscriptionSwitchService). */
const KNOWN_ERRORS = new Set([
  "not_active",
  "same_course",
  "cooldown",
  "target_not_found",
  "target_has_autopay",
  "target_already_paid",
]);

function parseError(error: unknown): { code: string; availableAt?: string } {
  if (!isApiError(error) || !error.responseBody) return { code: "generic" };
  try {
    const body = JSON.parse(error.responseBody) as { error?: string; available_at?: string };
    const code = body.error && KNOWN_ERRORS.has(body.error) ? body.error : "generic";
    return { code, availableAt: code === "cooldown" ? body.available_at : undefined };
  } catch {
    return { code: "generic" };
  }
}

type Candidate = { groupCode: string; name: string; detail: string };

/** Header + body in the same layout as the change-exam modal (title, close icon, short line, content). */
function SwitchShell({
  title,
  subtitle,
  closeLabel,
  onClose,
  children,
}: {
  title: string;
  subtitle: string;
  closeLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white">
      <div className="flex flex-col gap-1 px-5 pt-5 pb-3">
        <div className="flex w-full justify-between">
          <div className="heading-medium !font-semibold text-surface-gray-normal">{title}</div>
          <button type="button" aria-label={closeLabel} className="cursor-pointer" onClick={onClose}>
            <CrossIcon />
          </button>
        </div>
        <p className="body-small text-surface-gray-muted">{subtitle}</p>
      </div>
      <div className="space-y-4 px-5 pb-5">{children}</div>
    </div>
  );
}

/**
 * Move a running autopay to another exam the student already has, instead of cancelling.
 * Used from the cancel flow (after the reason) and from the plan's own menu.
 * Same price and billing day; the old exam ends today, the new one is paid till the same date.
 */
export default function SwitchExamContent({
  sub,
  courseName,
  source,
  onBack,
  onClose,
}: {
  sub: Subscription;
  courseName: string;
  source: "cancel_flow" | "subscription_screen";
  /** Cancel flow only: go back to the cancel steps. */
  onBack?: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("subscriptionsTab");
  const intlLocale = `${useLocale()}-IN`;
  const queryClient = useQueryClient();
  const { courses } = useMyActiveCourses();
  const [step, setStep] = useState<"pick" | "confirm">("pick");
  const [picked, setPicked] = useState<Candidate | null>(null);
  const [opening, setOpening] = useState(false);
  // A fast double tap lands before the button shows its loading state: one request only.
  const sent = useRef(false);

  // One entry per exam (a course has a row per level). An exam that is already paid is not a target.
  const candidates = useMemo<Candidate[]>(() => {
    const byGroup = new Map<string, Candidate & { paid: boolean }>();
    for (const c of courses?.courses ?? []) {
      if (!c?.group_code || c.group_code === sub.group_code) continue;
      const entry = byGroup.get(c.group_code) ?? {
        groupCode: c.group_code,
        name: c.exam?.short_name || c.exam?.name || c.group_code,
        detail: [c.exam?.state, c.exam?.exam_type && `(${c.exam.exam_type})`].filter(Boolean).join(" "),
        paid: false,
      };
      if (c.status === "active") entry.paid = true;
      byGroup.set(c.group_code, entry);
    }
    return [...byGroup.values()].filter((e) => !e.paid).map(({ groupCode, name, detail }) => ({ groupCode, name, detail }));
  }, [courses, sub.group_code]);

  const mutation = useMutation({
    mutationFn: (groupCode: string) => switchSubscriptionCourse(sub.id, groupCode),
    onError: () => {
      sent.current = false;
    },
    onSuccess: (_res, groupCode) => {
      // Properties on the existing events (the backend sends "Subscription Status Updated" for the switch itself).
      trackEvent("Save Offer Accepted", {
        subscription_id: String(sub.id),
        course_name: courseName,
        offer: "switch_exam",
        source,
        to_exam_id: groupCode,
      });
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      queryClient.invalidateQueries({ queryKey: MY_COURSES_KEY });
      queryClient.invalidateQueries({ queryKey: PAYMENT_HISTORY_KEY });
    },
  });

  const date = (iso: string | null | undefined) =>
    iso
      ? new Date(iso).toLocaleDateString(intlLocale, { day: "2-digit", month: "short", year: "numeric" })
      : "";
  const amount = sub.plan ? `₹${(sub.plan.amount / 100).toLocaleString(intlLocale, { minimumFractionDigits: 0 })}` : "";

  const shell = (children: React.ReactNode) => (
    <SwitchShell title={t("action_switch")} subtitle={t("desc_switch")} closeLabel={t("switchClose")} onClose={onClose}>
      {children}
    </SwitchShell>
  );

  if (mutation.isSuccess && picked) {
    const open = async () => {
      if (opening) return;
      setOpening(true);
      try {
        await changeCourse(picked.groupCode);
        queryClient.removeQueries({ queryKey: MY_COURSES_KEY });
      } catch {
        // The exam is already switched; opening it can be done from the exam picker.
      } finally {
        onClose();
      }
    };
    return shell(
      <div role="status" className="space-y-4">
        <div className="space-y-1.5">
          <p className="font-semibold text-surface-gray-normal">{t("switchDoneTitle", { exam: picked.name })}</p>
          <p className="text-sm text-surface-gray-subtle leading-relaxed">
            {t("switchDoneBody", {
              exam: picked.name,
              date: date(mutation.data?.switch.valid_till),
              billing: date(sub.next_billing_at),
            })}
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <MainButton text={t("switchOpenExam", { exam: picked.name })} showIcon={false} size="md" fullWidth loading={opening} disabled={opening} onClick={open} />
          <MainButton text={t("done")} showIcon={false} size="md" fullWidth variant="outlined" color="neutral" disabled={opening} onClick={onClose} />
        </div>
      </div>,
    );
  }

  if (step === "pick" || !picked) {
    return shell(
      <>
        <p className="font-semibold text-surface-gray-normal">{t("switchPickTitle")}</p>
        {candidates.length === 0 ? (
          <p className="text-sm text-surface-gray-subtle leading-relaxed">{t("switchNoExams")}</p>
        ) : (
          <div className="space-y-2" role="radiogroup" aria-label={t("switchPickTitle")}>
            {candidates.map((c) => (
              <div
                key={c.groupCode}
                role="radio"
                aria-checked={picked?.groupCode === c.groupCode}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    setPicked(c);
                  } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    const sibling = e.key === "ArrowDown" ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling;
                    (sibling as HTMLElement | null)?.focus();
                  }
                }}
                className="rounded-[4px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]"
              >
                <OptionSelectionCard
                  padding="8px 20px"
                  onClick={() => setPicked(c)}
                  selected={picked?.groupCode === c.groupCode}
                  showIcon
                  content={
                    <span className="flex flex-col items-start">
                      <h6 className="heading-medium !font-semibold text-surface-gray-normal">{c.name}</h6>
                      {c.detail && <p className="body-small !font-normal text-surface-gray-muted">{c.detail}</p>}
                    </span>
                  }
                />
              </div>
            ))}
          </div>
        )}
        <div className="flex gap-3">
          <MainButton className="flex-1" text={t("back")} showIcon={false} size="md" fullWidth variant="outlined" color="neutral" onClick={onBack ?? onClose} />
          {candidates.length === 0 ? (
            <MainButton className="flex-1" text={t("switchAddExam")} showIcon={false} size="md" fullWidth href="/dashboard/my-courses" onClick={onClose} />
          ) : (
            <MainButton className="flex-1" text={t("continue")} showIcon={false} size="md" fullWidth disabled={!picked} onClick={() => setStep("confirm")} />
          )}
        </div>
      </>,
    );
  }

  const failure = mutation.isError ? parseError(mutation.error) : null;
  const errorText = !failure
    ? null
    : failure.code === "cooldown" && failure.availableAt
      ? t("switch_err_cooldown_at", {
          when: new Date(failure.availableAt).toLocaleString(intlLocale, {
            day: "2-digit",
            month: "short",
            hour: "numeric",
            minute: "2-digit",
          }),
        })
      : t(`switch_err_${failure.code}`);

  const rows: [string, string][] = [
    [courseName, t("switchRowEnds")],
    [picked.name, t("switchRowActiveTill", { date: date(sub.current_end) })],
    [t("switchRowNext"), t("switchRowNextValue", { amount, billing: date(sub.next_billing_at) })],
  ];

  return shell(
    <>
      <p className="font-semibold text-surface-gray-normal">{t("switchConfirmTitle", { exam: picked.name })}</p>
      <dl className="space-y-2 rounded-lg bg-[var(--color-background-gray-subtle)] p-4 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-surface-gray-muted">{label}</dt>
            <dd className="text-right font-semibold text-surface-gray-normal">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-surface-gray-subtle leading-relaxed">{t("switchNoApproval")}</p>
      {errorText && (
        <p role="alert" className="text-sm text-[var(--color-danger)]">
          {errorText}
        </p>
      )}
      <div className="flex gap-3">
        <MainButton
          className="flex-1"
          text={t("back")}
          showIcon={false}
          size="md"
          fullWidth
          variant="outlined"
          color="neutral"
          disabled={mutation.isPending}
          onClick={() => {
            mutation.reset();
            setStep("pick");
          }}
        />
        <MainButton
          className="flex-1"
          text={t("switchConfirmCta")}
          showIcon={false}
          size="md"
          fullWidth
          loading={mutation.isPending}
          disabled={mutation.isPending}
          onClick={() => {
            if (sent.current) return;
            sent.current = true;
            mutation.mutate(picked.groupCode);
          }}
        />
      </div>
    </>,
  );
}
