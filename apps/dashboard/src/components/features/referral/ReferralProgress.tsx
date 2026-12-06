"use client";

import React, { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Clock, Gift, Phone, Save, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { WhatsappIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { trackEvent } from "@/lib/analytics/browser";
import { whatsappShareUrl } from "@/lib/referral/share";
import type { ReferralFriend, ReferralSummary } from "@/lib/api/referral";
import ReferralLayout from "./ReferralLayout";
import HoldCountdown from "./HoldCountdown";
import { InviteLinkRow, ShareButtons, useFriendOfferCopy } from "./InvitePanel";
import { ReferralError, ReferralSkeleton } from "./ReferralStates";
import { useReferralFriends, useReferralSummary } from "./hooks/useReferral";
import { cta } from "./cta";

const INTL_LOCALE: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };

/** Phase 163: "Your referrals" — design 3A (with friends), 3B (none yet), 6A (cap), 6B (in hold). */
export default function ReferralProgress() {
  const t = useTranslations("Referral");
  const pt = useTranslations("Referral.progress");
  const { data: summary, isLoading, isError, refetch } = useReferralSummary();
  const offerCopy = useFriendOfferCopy(summary);

  const frame = (body: React.ReactNode, footer?: React.ReactNode) => (
    <ReferralLayout title={pt("title")} backHref="/dashboard/referral" crumbs={[{ label: pt("title") }]} footer={footer}>
      {body}
    </ReferralLayout>
  );

  if (isLoading) return frame(<ReferralSkeleton page="progress" />);
  if (isError || !summary) return frame(<ReferralError />);

  const share = summary.is_active ? <ShareButtons summary={summary} place="referral_progress" /> : undefined;

  if (summary.stats.friends_joined === 0) {
    return frame(
      <div className="mx-auto w-full max-w-[560px] px-4 pt-8 pb-6 md:px-6">
        <div className="text-center">
          <span className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] text-brand">
            <Users size={40} aria-hidden="true" />
          </span>
          <h2 className="mt-4 heading-large !font-bold text-surface-gray-normal">{pt("emptyTitle")}</h2>
          <p className="mt-1.5 body-medium text-surface-gray-muted">{pt("emptyBody")}</p>
          <p className="mt-1.5 body-medium !font-bold text-brand">{t(`heroLine.${summary.user_type}`)}</p>
        </div>
        {summary.is_active && (
          <div className="mt-5 rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-3.5">
            <p className="mb-2 body-small !font-bold text-surface-gray-muted">{offerCopy("linkLabel")}</p>
            <InviteLinkRow summary={summary} place="referral_progress" />
            <div className="mt-3 hidden md:block">{share}</div>
          </div>
        )}
      </div>,
      share,
    );
  }

  const s = summary.stats;
  const capReached = summary.cap.used >= summary.cap.limit && summary.saved.length > 0;

  return frame(
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-6 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start md:gap-6 md:px-6">
      <div className="flex flex-col gap-3">
      <div className="grid grid-cols-4 gap-2">
        <Stat value={s.friends_joined} label={pt("statJoined")} />
        <Stat value={s.friends_paid} label={pt("statPaid")} tone="brand" />
        <Stat value={s.months_earned} label={pt("statEarned")} tone="success" />
        <Stat value={s.months_ready} label={pt("statReady")} tone="success" highlight={s.months_ready > 0} />
      </div>

      {s.months_ready > 0 && (
        <div className="rounded-2xl border-[1.5px] border-[var(--color-success-faded)] bg-[var(--color-success-bg-soft)] p-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-success)] text-white">
              <Gift size={20} aria-hidden="true" />
            </span>
            <p className="min-w-0 flex-1 body-large !font-bold text-surface-gray-normal">{pt("readyTitle", { count: s.months_ready })}</p>
          </div>
          <Link
            href="/dashboard/referral/redeem"
            className={`mt-3 ${cta("success")}`}
          >
            {pt("readyCta")}
          </Link>
        </div>
      )}

      {summary.in_hold.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-3.5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-highlight-yellow-bg)] text-[var(--color-highlight-yellow-text)]">
              <Clock size={19} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="body-large !font-bold text-surface-gray-normal">{pt("pendingTitle", { count: summary.in_hold.length })}</p>
              {summary.in_hold.map((h, i) => (
                <p key={`${h.hold_until}-${i}`} className="body-small text-surface-gray-muted">
                  {pt.rich(h.friend_name ? "pendingLine" : "pendingLineNoName", {
                    name: h.friend_name ?? "",
                    time: () => (
                      <b className="text-[var(--color-highlight-yellow-text)]">
                        <HoldCountdown until={h.hold_until} onDone={() => refetch()} />
                      </b>
                    ),
                  })}
                </p>
              ))}
              <p className="mt-2 rounded-lg bg-[var(--background-gray-subtle)] px-2.5 py-2 body-xsmall text-surface-gray-muted">
                <b className="text-surface-gray-normal">{pt("why48Title", { hours: summary.offer.hold_hours })}</b> {pt("why48Body")}
              </p>
            </div>
          </div>
        </div>
      )}

      {capReached && (
        <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-3.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-highlight-yellow-bg)] px-2 py-0.5 body-xsmall !font-bold text-[var(--color-highlight-yellow-text)]">
            <Save size={11} aria-hidden="true" /> {pt("capBadge")}
          </span>
          <p className="mt-2 body-large !font-bold text-surface-gray-normal">{pt("capTitle", { used: summary.cap.used, limit: summary.cap.limit })}</p>
          <p className="mt-1 body-small text-surface-gray-muted">{pt("capBody", { limit: summary.cap.limit })}</p>
          <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: summary.cap.used }).map((_, i) => (
              <span key={`u${i}`} className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-success)] text-white">
                <Check size={15} />
              </span>
            ))}
            <span className="px-1 text-surface-gray-muted">+</span>
            {summary.saved.map((_, i) => (
              <span key={`s${i}`} className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-dashed border-[var(--color-highlight-yellow-border)] bg-[var(--color-highlight-yellow-bg)] text-[var(--color-highlight-yellow-text)]">
                <Save size={14} />
              </span>
            ))}
          </div>
        </div>
      )}

      </div>

      <div className="mt-6 flex flex-col gap-3 md:mt-0">
        <div>
          <h2 className="heading-medium !font-bold text-surface-gray-normal">{pt("friendsTitle")}</h2>
          <p className="body-small text-surface-gray-muted">{pt("friendsSub", { count: s.friends_joined })}</p>
        </div>
        <FriendsList summary={summary} />
      </div>
    </div>,
    share,
  );
}

function Stat({ value, label, tone, highlight }: { value: number; label: string; tone?: "brand" | "success"; highlight?: boolean }) {
  const color = tone === "brand" ? "text-brand" : tone === "success" ? "text-[var(--color-success-strong)]" : "text-surface-gray-normal";
  return (
    <div
      className={`rounded-xl border px-1 py-2.5 text-center ${highlight ? "border-[var(--color-success-faded)] bg-[var(--color-success-bg-soft)]" : "border-[var(--border-gray-subtle)] bg-white"}`}
    >
      <p className={`heading-medium !font-extrabold ${color}`}>{value}</p>
      <p className="mt-0.5 body-xsmall leading-tight text-surface-gray-muted">{label}</p>
    </div>
  );
}

function FriendsList({ summary }: { summary: ReferralSummary }) {
  const [pages, setPages] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const pt = useTranslations("Referral.progress");

  return (
    <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white px-3.5">
      {Array.from({ length: pages }).map((_, i) => (
        <FriendsChunk key={i} page={i + 1} summary={summary} onLastPage={setLastPage} />
      ))}
      {pages < lastPage && (
        <button type="button" onClick={() => setPages((p) => p + 1)} className="w-full border-t border-[var(--border-gray-subtle)] py-3 body-medium !font-bold text-brand">
          {pt("loadMore")}
        </button>
      )}
    </div>
  );
}

function FriendsChunk({ page, summary, onLastPage }: { page: number; summary: ReferralSummary; onLastPage: (n: number) => void }) {
  const { data, isLoading, isError } = useReferralFriends(page);
  React.useEffect(() => {
    if (data) onLastPage(data.last_page);
  }, [data, onLastPage]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3 py-3">
        <Skeleton className="h-10 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
    );
  }
  if (isError || !data) return page === 1 ? <ReferralError /> : null;

  return (
    <>
      {data.items.map((f, i) => (
        <FriendRow key={f.id} friend={f} summary={summary} first={page === 1 && i === 0} />
      ))}
    </>
  );
}

function FriendRow({ friend, summary, first }: { friend: ReferralFriend; summary: ReferralSummary; first: boolean }) {
  const pt = useTranslations("Referral.progress");
  const offerCopy = useFriendOfferCopy(summary);
  const locale = useLocale();
  const fmt = (iso: string | null) =>
    iso ? new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? "en-GB", { day: "numeric", month: "short" }).format(new Date(iso)) : "";
  // No name on the account yet ("User"): show the masked number instead of a dash.
  const name = friend.name ?? friend.phone_masked ?? "—";
  const initials = (friend.name ?? "?")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const saved = friend.reward_state === "saved";
  const ended = friend.status === "cancelled" || friend.status === "rejected";
  const reason = friend.end_reason ?? "not_eligible";
  const sub =
    friend.status === "joined"
      ? pt("joinedOn", { date: fmt(friend.joined_at) })
      : ended
        ? pt(`endedLine.${reason}`, { paid: fmt(friend.paid_at), date: fmt(friend.ended_at ?? null) })
        : pt("paidOn", { date: fmt(friend.paid_at) });

  let right: React.ReactNode;
  if (friend.status === "joined") {
    const text = offerCopy("progress.remindText", summary.link);
    right = (
      <a
        href={whatsappShareUrl(text)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent("Referral Link Shared", { share_method: "remind", place: "referral_progress", user_type: summary.user_type })}
        className="flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-[var(--border-gray-subtle)] bg-white px-2.5 py-1.5 body-small !font-bold text-surface-gray-muted"
      >
        <WhatsappIcon size={14} color="var(--color-whatsapp-brand)" />
        {pt("remind")}
      </a>
    );
  } else {
    const key = saved ? "saved" : friend.status;
    const tone =
      key === "credited"
        ? "bg-[var(--color-success-bg-soft)] text-[var(--color-success-strong)]"
        : key === "paid" || key === "saved"
          ? "bg-[var(--color-highlight-yellow-bg)] text-[var(--color-highlight-yellow-text)]"
          : "bg-[var(--color-danger-bg-soft)] text-[var(--color-danger)]";
    right = (
      <span className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 body-xsmall !font-bold whitespace-nowrap ${tone}`}>
        {key === "credited" && <Check size={11} aria-hidden="true" />}
        {key === "paid" && friend.reward_hold_until ? (
          <HoldCountdown until={friend.reward_hold_until} />
        ) : ended ? (
          pt(`endReason.${reason}`)
        ) : (
          pt(`status.${key}`)
        )}
      </span>
    );
  }

  return (
    <div className={`flex items-center gap-3 py-3 ${first ? "" : "border-t border-[var(--border-gray-subtle)]"}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] body-small !font-bold text-brand">
        {friend.name ? initials : <Phone size={15} aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate body-medium !font-bold text-surface-gray-normal">{name}</p>
        <p className="truncate body-xsmall text-surface-gray-muted">{sub}</p>
      </div>
      {right}
    </div>
  );
}
