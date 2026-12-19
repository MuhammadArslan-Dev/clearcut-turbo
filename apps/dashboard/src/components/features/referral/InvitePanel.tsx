"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, Link2, Share2 } from "lucide-react";
import { WhatsappIcon } from "@/components/ui/icons";
import { trackEvent } from "@/lib/analytics/browser";
import type { ReferralSummary } from "@/lib/api/referral";
import { friendOfferAmount } from "@/lib/payment/referralPrice";
import { copyText, loadInvitePoster, shareInvite, whatsappShareUrl } from "@/lib/referral/share";

type Place =
  | "referral_page"
  | "referral_progress"
  | "referral_redeem"
  | "learn_banner"
  | "payment_success"
  | "meter_zone"
  | "exam_passed"
  | "best_score"
  | "streak_7"
  | "streak_30";

/** The invite message for this user (same text for WhatsApp and the share sheet). */
export function useInviteText(summary: ReferralSummary | undefined) {
  const t = useTranslations("Referral");
  if (!summary) return "";
  const offer = friendOfferAmount(summary.offer.friend_offer, summary.offer.friend_discount_rupees);
  return offer.kind === "flat"
    ? t("shareText", { amount: offer.amount, link: summary.link })
    : t("special.shareText", { link: summary.link });
}

/**
 * Texts that name the friend's offer: "₹50 off" when every plan gets the same amount, the
 * "special price" wording (`Referral.special.*`) when the admin set a different price per plan.
 */
export function useFriendOfferCopy(summary: ReferralSummary | undefined) {
  const t = useTranslations("Referral");
  return (key: "linkLabel" | "friendGetsValue" | "step2Sub" | "progress.remindText", link = ""): string => {
    if (!summary) return "";
    const offer = friendOfferAmount(summary.offer.friend_offer, summary.offer.friend_discount_rupees);
    if (offer.kind === "flat") return t(key, { amount: offer.amount, link });
    switch (key) {
      case "linkLabel":
        return t("special.linkLabel");
      case "friendGetsValue":
        return t("special.friendGetsValue");
      case "step2Sub":
        return t("special.step2Sub");
      default:
        return t("special.remindText", { link });
    }
  };
}

/** WhatsApp + "Share" (phone share sheet; copies when there is none). Design: shareBtns. */
export function ShareButtons({
  summary,
  place,
  compact = false,
  posterOnDemand = false,
  stacked = false,
  inline = false,
  bar = false,
}: {
  summary: ReferralSummary;
  place: Place;
  compact?: boolean;
  /** Load the poster only when the finger touches Share (asks on busy pages: no image download on every visit). */
  posterOnDemand?: boolean;
  /** Desktop invite card (approved referral page design): both buttons full width, Share below WhatsApp. */
  stacked?: boolean;
  /** "Your referrals" desktop header (approved design): both buttons sized to their label, side by side; a message replaces the Share label (no line below). */
  inline?: boolean;
  /** Phone bottom bar of the referral screens: full-size buttons, the message replaces the Share label (no reserved line, lower bar). */
  bar?: boolean;
}) {
  const t = useTranslations("Referral");
  const text = useInviteText(summary);
  const noteInLabel = compact || inline || bar;
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  // Poster for the share sheet, loaded once in the background (only where files can be shared at all).
  const poster = useRef<File | null>(null);
  const posterRequested = useRef(false);
  const requestPoster = () => {
    if (posterRequested.current || typeof navigator === "undefined" || typeof navigator.canShare !== "function") return;
    posterRequested.current = true;
    loadInvitePoster(summary.link).then((f) => {
      poster.current = f;
    });
  };
  useEffect(() => {
    if (!posterOnDemand) requestPoster();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary.link, posterOnDemand]);

  const track = (share_method: "whatsapp" | "share_sheet" | "copy") =>
    trackEvent("Referral Link Shared", { share_method, place, user_type: summary.user_type });

  const onShare = async () => {
    const outcome = await shareInvite(text, summary.link, poster.current);
    if (outcome === "shared") track("share_sheet");
    if (outcome === "copied") {
      track("copy");
      setNote(t("copied"));
    }
    if (outcome === "failed") setNote(t("copyFailed"));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(null), 2500);
  };

  return (
    <div>
      <div className={stacked ? "flex flex-col gap-3" : inline ? "flex flex-wrap items-center justify-end gap-2" : "flex items-center gap-2"}>
        {/* External link: a plain <a> (DEVELOPMENT_RULES 2.1). */}
        <a
          href={whatsappShareUrl(text)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => track("whatsapp")}
          className={`flex ${inline ? "" : "flex-1"} items-center justify-center gap-2 rounded-full bg-[var(--color-whatsapp-brand)] text-white !font-bold ${compact || inline ? "min-h-11 px-4 body-medium" : "min-h-12 px-4 body-large"}`}
        >
          <WhatsappIcon size={compact ? 18 : 20} color="currentColor" />
          {compact ? t("whatsapp") : t("inviteOnWhatsApp")}
        </a>
        <button
          type="button"
          onClick={onShare}
          onPointerDown={requestPoster}
          className={`flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border-[1.5px] border-[var(--color-primary-subtle)] bg-white text-brand !font-bold hover:bg-[var(--color-primary-bg-soft)] ${compact || inline ? "min-h-11 px-4 body-medium" : "min-h-12 px-4 body-large"}`}
        >
          {noteInLabel && note ? <Check size={17} aria-hidden="true" /> : <Share2 size={compact || inline ? 17 : 19} aria-hidden="true" />}
          {/* Compact (cards inside other pages) / inline: the message replaces the label, so no empty line below the buttons. */}
          <span role={noteInLabel ? "status" : undefined}>{noteInLabel && note ? note : t("share")}</span>
        </button>
      </div>
      {/* Fixed height: the message never pushes the buttons around (DEVELOPMENT_RULES 8.1 layout). */}
      {!noteInLabel && (
        <p role="status" className="mt-1 h-5 text-center body-small !font-semibold text-[var(--color-success-strong)]">
          {note}
        </p>
      )}
    </div>
  );
}

/** Link row with Copy (design linkRow). */
export function InviteLinkRow({
  summary,
  place,
  large = false,
}: {
  summary: ReferralSummary;
  place: Place;
  /** Referral page (approved design): solid soft-blue row, bigger link text and Copy pill. */
  large?: boolean;
}) {
  const t = useTranslations("Referral");
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const onCopy = async () => {
    const ok = await copyText(summary.link);
    setState(ok ? "copied" : "failed");
    if (ok) trackEvent("Referral Link Shared", { share_method: "copy", place, user_type: summary.user_type });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  };

  const shown = summary.link.replace(/^https?:\/\//, "");

  return (
    <div>
      <div
        className={
          large
            ? "flex items-center gap-2.5 rounded-xl bg-[var(--color-primary-bg-soft)] py-2 pr-2 pl-3.5"
            : "flex items-center gap-2 rounded-xl border-[1.5px] border-dashed border-[var(--color-primary-subtle)] bg-[var(--color-primary-bg-soft)] py-1.5 pr-1.5 pl-3"
        }
      >
        <Link2 size={large ? 18 : 16} className="shrink-0 text-brand" aria-hidden="true" />
        <span className={`min-w-0 flex-1 truncate body-medium !font-bold text-surface-gray-normal`} title={summary.link}>
          {shown}
        </span>
        <button
          type="button"
          onClick={onCopy}
          className={`flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full !font-bold text-white ${large ? "min-h-10 min-w-[88px] px-3.5 body-medium" : "min-w-[88px] px-3 py-1.5 body-small"} ${state === "copied" ? "bg-[var(--color-success)]" : "bg-brand"}`}
        >
          {state === "copied" ? <Check size={large ? 16 : 14} aria-hidden="true" /> : <Copy size={large ? 16 : 14} aria-hidden="true" />}
          {state === "copied" ? t("copied") : t("copy")}
        </button>
      </div>
      {state === "failed" && <p className="mt-1 body-small text-[var(--color-danger)]">{t("copyFailed")}</p>}
    </div>
  );
}
