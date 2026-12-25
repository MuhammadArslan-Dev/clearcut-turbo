"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import MainButton from "@/components/ui/button/main-button";
import { trackEvent } from "@/lib/analytics/browser";
import { supportWhatsAppUrl } from "@/lib/support";
import { useAuth } from "@/providers/AuthProvider";
import type { Subscription } from "@/lib/payment/payment";
import SwitchExamContent from "./SwitchExamContent";

export type CancelReason =
  | "exam_over"
  | "expensive"
  | "no_time"
  | "content"
  | "no_autopay"
  | "other";

const REASONS: CancelReason[] = ["exam_over", "expensive", "no_time", "content", "no_autopay", "other"];

type Offer = "pause" | "whatsapp" | "autopay_info" | "congrats" | null;

/**
 * One offer per reason (CC-97). Only offers that map to an action that
 * already exists: pause, WhatsApp, or plain information. "Too expensive"
 * gets no offer until RD decides one (discount / plan switch).
 */
const offerFor = (reason: CancelReason, canPause: boolean): Offer => {
  if (reason === "no_time") return canPause ? "pause" : null;
  if (reason === "content") return "whatsapp";
  if (reason === "no_autopay") return "autopay_info";
  if (reason === "exam_over") return "congrats";
  return null;
};

export default function CancelFlowContent({
  switchSub,
  subscriptionId,
  courseName,
  canPause,
  loading,
  result,
  onCancel,
  onPause,
  onClose,
}: {
  /** Phase 181: set when this autopay can be moved to another exam (switch is on and the plan is active). */
  switchSub?: Subscription | null;
  subscriptionId: number | string;
  courseName: string;
  canPause: boolean;
  loading: boolean;
  /** Set once the cancel/pause went through: the backend's own message (it carries the access end date). */
  result: { action: "cancel" | "pause"; message: string } | null;
  onCancel: (reason: CancelReason, note: string) => void;
  onPause: (reason: CancelReason) => void;
  onClose: () => void;
}) {
  const t = useTranslations("subscriptionsTab");
  const { user } = useAuth();
  const [step, setStep] = useState<"reason" | "switch_offer" | "switch" | "offer" | "confirm">("reason");
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState("");
  const offer = reason ? offerFor(reason, canPause) : null;
  const props = { subscription_id: String(subscriptionId), course_name: courseName };

  useEffect(() => {
    trackEvent("Cancel Started", props);
    // once per opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The old steps after the reason: that reason's own offer, else the cancel confirm. */
  const continueCancel = () => {
    if (!reason) return;
    if (offer && offer !== "congrats") {
      trackEvent("Save Offer Shown", { ...props, reason, offer });
      setStep("offer");
    } else {
      setStep("confirm");
    }
  };

  const goNext = () => {
    if (!reason) return;
    trackEvent("Cancel Reason Selected", { ...props, reason });
    // Phase 181: moving the autopay to another exam is offered first, for every reason.
    if (switchSub) {
      trackEvent("Save Offer Shown", { ...props, reason, offer: "switch_exam" });
      setStep("switch_offer");
      return;
    }
    continueCancel();
  };

  if (result) {
    return (
      <div className="p-6 space-y-5" role="status">
        <div className="space-y-1.5">
          <p className="font-semibold text-surface-gray-normal">
            {result.action === "pause" ? t("doneTitle_pause") : t("doneTitle_cancel")}
          </p>
          <p className="text-sm text-surface-gray-subtle leading-relaxed">{result.message}</p>
        </div>
        <MainButton text={t("done")} showIcon={false} size="md" fullWidth onClick={onClose} />
      </div>
    );
  }

  if (step === "reason") {
    return (
      <div className="p-6 space-y-4">
        <p className="font-semibold text-surface-gray-normal">{t("cancelReasonTitle")}</p>
        <div className="space-y-2" role="radiogroup" aria-label={t("cancelReasonTitle")}>
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={reason === r}
              onClick={() => setReason(r)}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm cursor-pointer ${
                reason === r ? "border-brand bg-brand/5 font-semibold" : "border-[var(--border-gray-normal)]"
              }`}
            >
              <span>{t(`reason_${r}`)}</span>
              <span
                className={`shrink-0 h-4 w-4 rounded-full border ${
                  reason === r ? "border-[5px] border-brand" : "border-gray-400"
                }`}
              />
            </button>
          ))}
        </div>
        {reason === "other" && (
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 300))}
            placeholder={t("otherPlaceholder")}
            rows={3}
            className="w-full rounded-xl border border-[var(--border-gray-normal)] p-3 text-sm"
          />
        )}
        <div className="flex gap-3">
          <MainButton className="flex-1" text={t("back")} showIcon={false} size="md" fullWidth variant="outlined" color="neutral" onClick={onClose} />
          <MainButton className="flex-1" text={t("continue")} showIcon={false} size="md" fullWidth disabled={!reason} onClick={goNext} />
        </div>
      </div>
    );
  }

  if (step === "switch_offer" && switchSub) {
    return (
      <div className="p-6 space-y-5">
        <div className="space-y-1.5">
          <p className="font-semibold text-surface-gray-normal">{t("offer_switch_exam_title")}</p>
          <p className="text-sm text-surface-gray-subtle leading-relaxed">{t("offer_switch_exam_body")}</p>
        </div>
        <div className="flex flex-col gap-3">
          <MainButton text={t("offer_switch_exam_cta")} showIcon={false} size="md" fullWidth onClick={() => setStep("switch")} />
          <MainButton text={t("cancelAnyway")} showIcon={false} size="md" fullWidth variant="outlined" color="danger" onClick={continueCancel} />
        </div>
      </div>
    );
  }

  if (step === "switch" && switchSub) {
    return (
      <SwitchExamContent
        sub={switchSub}
        courseName={courseName}
        source="cancel_flow"
        onBack={() => setStep("switch_offer")}
        onClose={onClose}
      />
    );
  }

  if (step === "offer" && reason && offer) {
    const accept = () => {
      trackEvent("Save Offer Accepted", { ...props, reason, offer });
      if (offer === "pause") onPause(reason);
      if (offer === "whatsapp") {
        window.open(
          supportWhatsAppUrl(t("whatsappMessage", { course: courseName, phone: user?.phone ?? "" })),
          "_blank",
          "noopener",
        );
        onClose();
      }
    };
    return (
      <div className="p-6 space-y-5">
        <div className="space-y-1.5">
          <p className="font-semibold text-surface-gray-normal">{t(`offer_${offer}_title`)}</p>
          <p className="text-sm text-surface-gray-subtle leading-relaxed">{t(`offer_${offer}_body`)}</p>
        </div>
        <div className="flex flex-col gap-3">
          {offer !== "autopay_info" && (
            <MainButton text={t(`offer_${offer}_cta`)} showIcon={false} size="md" fullWidth loading={loading} disabled={loading} onClick={accept} />
          )}
          <MainButton
            text={offer === "autopay_info" ? t("confirm_cancel") : t("cancelAnyway")}
            showIcon={false}
            size="md"
            fullWidth
            variant="outlined"
            color="danger"
            disabled={loading}
            onClick={() => setStep("confirm")}
          />
        </div>
      </div>
    );
  }

  // confirm
  return (
    <div className="p-6 space-y-5">
      <div className="space-y-1.5">
        {reason === "exam_over" && <p className="font-semibold text-surface-gray-normal">{t("congrats")}</p>}
        <p className="font-semibold text-surface-gray-normal">
          {t("confirmTitle", { action: t("action_cancel") })}
        </p>
        <p className="text-sm text-surface-gray-subtle leading-relaxed">{t("desc_cancel")}</p>
      </div>
      <div className="flex gap-3">
        <MainButton className="flex-1" text={t("back")} showIcon={false} size="md" fullWidth variant="outlined" color="neutral" disabled={loading} onClick={onClose} />
        <MainButton
          className="flex-1"
          text={t("confirm_cancel")}
          showIcon={false}
          size="md"
          fullWidth
          color="danger"
          loading={loading}
          disabled={loading}
          onClick={() => reason && onCancel(reason, note.trim())}
        />
      </div>
    </div>
  );
}
