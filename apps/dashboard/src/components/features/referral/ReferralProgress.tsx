"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Clock, Info, Phone, Save, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { WhatsappIcon } from "@/components/ui/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { trackEvent } from "@/lib/analytics/browser";
import { whatsappShareUrl } from "@/lib/referral/share";
import type { ReferralFriend, ReferralFriendFilter, ReferralFriendsPage, ReferralSummary } from "@/lib/api/referral";
import ReferralLayout from "./ReferralLayout";
import HoldCountdown from "./HoldCountdown";
import { InviteLinkRow, ShareButtons, useFriendOfferCopy } from "./InvitePanel";
import { ReferralError, ReferralSkeleton } from "./ReferralStates";
import { useReferralFriends, useReferralSummary } from "./hooks/useReferral";
import { cta } from "./cta";

const INTL_LOCALE: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };
/** Approved gift artwork (288 px WebP), placed like the students picture on the Refer & earn hero. */
const GIFT_ART = "/images/referral/referral-gift.webp";
const FILTERS: ReferralFriendFilter[] = ["not_paid", "waiting", "earned", "no_reward"];
type Counts = NonNullable<ReferralFriendsPage["counts"]>;

/**
 * Phase 163: "Your referrals" — client-approved redesign 2026-12-06: one deep-blue summary card
 * (ready months + Use, joined / paid / earned), compact "on the way" and "limit reached" cards, and
 * the friends list with filter chips (filtered on the server across all friends). Desktop: left
 * column sticky, friends on the right with the invite buttons in its header. Empty state = 3B.
 */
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

  const share = summary.is_active ? <ShareButtons summary={summary} place="referral_progress" bar /> : undefined;

  if (summary.stats.friends_joined === 0) {
    return frame(
      <div className="mx-auto w-full max-w-[560px] px-4 pt-8 pb-6 md:px-6">
        <div className="rounded-md border border-[var(--border-gray-subtle)] bg-white px-4 py-6 text-center md:px-6">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] text-brand">
            <Users size={36} aria-hidden="true" />
          </span>
          <h2 className="mt-4 heading-large !font-bold text-surface-gray-normal">{pt("emptyTitle")}</h2>
          <p className="mt-1.5 body-medium text-surface-gray-muted">{pt("emptyBody")}</p>
          <p className="mt-1.5 body-medium !font-bold text-brand">{t(`heroLine.${summary.user_type}`)}</p>
          {summary.is_active && (
            <div className="mt-5 text-left">
              <p className="mb-2 body-small !font-bold text-surface-gray-muted">{offerCopy("linkLabel")}</p>
              <InviteLinkRow summary={summary} place="referral_progress" />
              <div className="mt-3 hidden md:block">{share}</div>
            </div>
          )}
        </div>
      </div>,
      share,
    );
  }

  const capReached = summary.cap.used >= summary.cap.limit && summary.saved.length > 0;

  return frame(
    <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 pb-6 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-start md:gap-6 md:px-6 md:pt-5">
      <div className="flex flex-col gap-3 md:sticky md:top-4">
        <SummaryCard summary={summary} />
        {summary.in_hold.length > 0 && <OnTheWay summary={summary} onDone={() => refetch()} />}
        {capReached && <LimitCard summary={summary} />}
      </div>

      <section className="mt-6 md:mt-0 md:rounded-md md:border md:border-[var(--border-gray-subtle)] md:bg-white md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="heading-large !font-bold text-surface-gray-normal">{pt("friendsTitle")}</h2>
            <p className="body-medium text-surface-gray-muted">{pt("friendsSub", { count: summary.stats.friends_joined })}</p>
          </div>
          {summary.is_active && (
            <div className="hidden shrink-0 md:block">
              <ShareButtons summary={summary} place="referral_progress" inline />
            </div>
          )}
        </div>
        <FriendsSection summary={summary} />
      </section>
    </div>,
    share,
  );
}

/** Deep-blue card (same treatment as the Refer & earn hero): ready months + Use, then joined / paid / earned. */
function SummaryCard({ summary }: { summary: ReferralSummary }) {
  const t = useTranslations("Referral");
  const pt = useTranslations("Referral.progress");
  const s = summary.stats;
  const ready = s.months_ready > 0;
  // Nothing ready: never "0 free months ready" - the invite line instead (no Use button).
  const headline = ready ? pt("readyTitle", { count: s.months_ready }) : t(`heroLine.${summary.user_type}`);

  return (
    // Phone: edge to edge under the header, like the Refer & earn hero (client 2026-12-06); desktop: rounded card.
    <section className="relative -mx-4 -mt-4 overflow-hidden bg-[var(--color-brand-dark)] px-4 py-5 text-white md:mx-0 md:mt-0 md:rounded-md md:p-6">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_30%,var(--color-brand)_0%,transparent_55%)] opacity-70 [mask-image:linear-gradient(to_bottom,transparent,black_72px)] md:[mask-image:none]"
      />
      <div className="relative flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="heading-xlarge !font-extrabold !leading-tight text-white">{headline}</h2>
          {ready && (
            <Link href="/dashboard/referral/redeem" className={`mt-4 md:!hidden ${cta("success")}`}>
              {pt("readyCta")}
            </Link>
          )}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={GIFT_ART}
          alt=""
          width={288}
          height={288}
          className="-mr-2 h-[124px] w-[124px] shrink-0 object-contain md:h-[150px] md:w-[150px]"
        />
      </div>
      {/* Desktop: Use spans the card under the picture (approved design); phone: beside the picture. */}
      {ready && (
        <Link href="/dashboard/referral/redeem" className={`relative mt-4 !hidden md:mt-5 md:!flex ${cta("success")}`}>
          {pt("readyCta")}
        </Link>
      )}
      <div className="relative mt-5 grid grid-cols-3 border-t border-white/25 pt-4">
        <SummaryStat value={s.friends_joined} label={pt("statShort.joined")} />
        <SummaryStat value={s.friends_paid} label={pt("statShort.paid")} divider />
        <SummaryStat value={s.months_earned} label={pt("statShort.earned")} divider />
      </div>
    </section>
  );
}

function SummaryStat({ value, label, divider }: { value: number; label: string; divider?: boolean }) {
  return (
    <div className={`px-1 text-center ${divider ? "border-l border-white/25" : ""}`}>
      <p className="heading-large !font-extrabold !leading-tight text-white">{value}</p>
      <p className="body-small text-white/90">{label}</p>
    </div>
  );
}

/** "1 more month on the way": yellow clock, countdown per friend, ⓘ opens "Why N hours?" (hours from the summary). */
function OnTheWay({ summary, onDone }: { summary: ReferralSummary; onDone: () => void }) {
  const pt = useTranslations("Referral.progress");
  const [why, setWhy] = useState(false);
  const whyId = React.useId();
  const whyTitle = pt("why48Title", { hours: summary.offer.hold_hours });

  return (
    <div className="rounded-md border border-[var(--border-gray-subtle)] bg-white p-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-highlight-yellow-bg)] text-[var(--color-highlight-yellow-text)]">
          <Clock size={21} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 border-l border-[var(--border-gray-subtle)] pl-3">
          <p className="body-large !font-bold text-surface-gray-normal">{pt("pendingTitle", { count: summary.in_hold.length })}</p>
          {summary.in_hold.map((h, i) => (
            <p key={`${h.hold_until}-${i}`} className="body-small text-surface-gray-muted">
              {pt.rich(h.friend_name ? "pendingLine" : "pendingLineNoName", {
                name: h.friend_name ?? "",
                time: () => (
                  <b className="text-[var(--color-highlight-yellow-text)]">
                    <HoldCountdown until={h.hold_until} onDone={onDone} />
                  </b>
                ),
              })}
            </p>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setWhy((v) => !v)}
          aria-expanded={why}
          aria-controls={whyId}
          aria-label={whyTitle}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-surface-gray-muted hover:bg-[var(--background-gray-subtle)]"
        >
          <Info size={20} aria-hidden="true" />
        </button>
      </div>
      {why && (
        <p id={whyId} className="mt-3 rounded-lg bg-[var(--background-gray-subtle)] px-2.5 py-2 body-small text-surface-gray-muted">
          <b className="text-surface-gray-normal">{whyTitle}</b> {pt("why48Body")}
        </p>
      )}
    </div>
  );
}

/** Monthly cap reached: yellow pill, title, used/limit bar, months saved for next month. */
function LimitCard({ summary }: { summary: ReferralSummary }) {
  const pt = useTranslations("Referral.progress");
  const { used, limit } = summary.cap;
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;

  return (
    <div className="rounded-md border border-[var(--border-gray-subtle)] bg-white p-4 md:p-5">
      <span className="inline-flex items-center rounded-full bg-[var(--color-highlight-yellow-bg)] px-3 py-1 body-small !font-bold text-[var(--color-highlight-yellow-text)]">
        {pt("capBadge")}
      </span>
      <p className="mt-2.5 body-large !font-bold text-surface-gray-normal">{pt("capTitle", { used, limit })}</p>
      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--background-gray-subtle)]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={used}
        >
          <div className="h-full rounded-full bg-[var(--color-success)]" style={{ width: `${pct}%` }} />
        </div>
        <span className="shrink-0 body-medium !font-bold text-[var(--color-success-strong)]">
          {used}/{limit}
        </span>
      </div>
      <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-highlight-yellow-bg)] px-3 py-1.5 body-small !font-bold text-[var(--color-highlight-yellow-text)]">
        <Save size={15} aria-hidden="true" />
        {pt("capSaved", { count: summary.saved.length })}
      </span>
    </div>
  );
}

/**
 * Filter chips + list. Counts and filtering come from the server (all friends, not the loaded page);
 * a chip with 0 friends is hidden (except All). The counts of the last loaded page stay on screen
 * while another chip loads, so the chips never jump.
 */
function FriendsSection({ summary }: { summary: ReferralSummary }) {
  const pt = useTranslations("Referral.progress");
  const [filter, setFilter] = useState<ReferralFriendFilter | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const onCounts = useCallback((c: Counts | undefined) => {
    if (c) setCounts(c);
  }, []);

  // A chip that emptied (e.g. a friend's hold passed) falls back to All.
  useEffect(() => {
    if (filter && counts && counts[filter] === 0) setFilter(null);
  }, [filter, counts]);

  const chips: { key: ReferralFriendFilter | null; label: string; count: number }[] = counts
    ? [{ key: null, label: pt("filter.all"), count: counts.all }, ...FILTERS.filter((f) => counts[f] > 0).map((f) => ({ key: f, label: pt(`filter.${f}`), count: counts[f] }))]
    : [];

  return (
    <>
      {chips.length > 1 && (
        <div role="group" aria-label={pt("filterLabel")} className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {chips.map((c) => {
            const on = c.key === filter;
            return (
              <button
                key={c.key ?? "all"}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(c.key)}
                className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-[1.5px] px-3.5 py-1.5 body-small whitespace-nowrap transition-colors ${on ? "border-brand bg-brand !font-bold text-white" : "border-[var(--border-gray-subtle)] bg-white text-surface-gray-muted hover:bg-[var(--background-gray-subtle)]"}`}
              >
                {c.label}
                <span className="!font-bold">{c.count}</span>
              </button>
            );
          })}
        </div>
      )}
      <FriendsList key={filter ?? "all"} summary={summary} filter={filter ?? undefined} onCounts={onCounts} />
    </>
  );
}

function FriendsList({ summary, filter, onCounts }: { summary: ReferralSummary; filter?: ReferralFriendFilter; onCounts: (c: Counts | undefined) => void }) {
  const [pages, setPages] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const pt = useTranslations("Referral.progress");

  return (
    <div className="mt-4 rounded-md border border-[var(--border-gray-subtle)] bg-white px-3.5 md:rounded-none md:border-0 md:px-0">
      {Array.from({ length: pages }).map((_, i) => (
        <FriendsChunk key={i} page={i + 1} filter={filter} summary={summary} onLastPage={setLastPage} onCounts={i === 0 ? onCounts : undefined} />
      ))}
      {pages < lastPage && (
        <button type="button" onClick={() => setPages((p) => p + 1)} className="w-full cursor-pointer border-t border-[var(--border-gray-subtle)] py-3 body-medium !font-bold text-brand">
          {pt("loadMore")}
        </button>
      )}
    </div>
  );
}

function FriendsChunk({
  page,
  filter,
  summary,
  onLastPage,
  onCounts,
}: {
  page: number;
  filter?: ReferralFriendFilter;
  summary: ReferralSummary;
  onLastPage: (n: number) => void;
  onCounts?: (c: Counts | undefined) => void;
}) {
  const { data, isLoading, isError } = useReferralFriends(page, filter);
  useEffect(() => {
    if (!data) return;
    onLastPage(data.last_page);
    onCounts?.(data.counts);
  }, [data, onLastPage, onCounts]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3 py-3">
        <Skeleton className="h-11 w-full rounded-lg" />
        <Skeleton className="h-11 w-full rounded-lg" />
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
        className="flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[var(--color-primary-subtle)] bg-white px-3 py-1.5 body-small !font-bold text-brand hover:bg-[var(--color-primary-bg-soft)]"
      >
        <WhatsappIcon size={16} color="var(--color-whatsapp-brand)" />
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
      <span className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 body-small !font-bold whitespace-nowrap ${tone}`}>
        {key === "credited" && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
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
    <div className={`flex items-center gap-3 py-3.5 ${first ? "" : "border-t border-[var(--border-gray-subtle)]"}`}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] body-medium !font-bold text-brand">
        {friend.name ? initials : <Phone size={17} aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate body-large !font-bold text-surface-gray-normal">{name}</p>
        <p className="truncate body-small text-surface-gray-muted">{sub}</p>
      </div>
      {right}
    </div>
  );
}
