"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Gift, Info, Share2, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import ReferralLayout from "./ReferralLayout";
import RulesSheet from "./RulesSheet";
import { InviteLinkRow, ShareButtons, useFriendOfferCopy } from "./InvitePanel";
import { ReferralError, ReferralSkeleton } from "./ReferralStates";
import { useReferralSummary } from "./hooks/useReferral";
import type { ReferralSummary } from "@/lib/api/referral";
import { cta } from "./cta";

/** Approved students illustration (same asset as the Learn referral banner). */
const HERO_ART = "/images/referral/refer-students.webp";

/**
 * Phase 163: the referral page. Layout = client-approved redesign (2026-12-06):
 * phones — full-bleed hero (illustration right, reward cards inside), invite link
 * card, How it works, Your progress, T&C row, sticky WhatsApp/Share bar;
 * desktop — hero + How it works + T&C left, sticky invite card + progress right.
 */
export default function ReferralHome() {
  const t = useTranslations("Referral");
  const { data: summary, isLoading, isError } = useReferralSummary();
  const [rulesOpen, setRulesOpen] = useState(false);
  const offerCopy = useFriendOfferCopy(summary);

  if (isLoading) return <ReferralLayout title={t("title")} backHref="/dashboard/profile"><ReferralSkeleton /></ReferralLayout>;
  if (isError || !summary) {
    return (
      <ReferralLayout title={t("title")} backHref="/dashboard/profile">
        <ReferralError />
      </ReferralLayout>
    );
  }

  return (
    <ReferralLayout
      title={t("title")}
      backHref="/dashboard/profile"
      footer={summary.is_active ? <ShareButtons summary={summary} place="referral_page" bar /> : undefined}
    >
      <div className="mx-auto w-full max-w-[1100px] pb-6 md:px-6 md:pt-5">
        {!summary.is_active && (
          <p className="m-4 rounded-xl border border-[var(--border-gray-subtle)] bg-white p-3 body-medium text-surface-gray-muted md:mx-0 md:mt-0">
            {t("inactive")}
          </p>
        )}

        <div className="md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:items-start md:gap-6">
          <div className="flex flex-col gap-4 md:gap-5">
            <Hero summary={summary} />

            {/* Phones: the invite link card sits below the hero. */}
            {summary.is_active && (
              <div className="px-4 md:hidden">
                <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-3.5">
                  <p className="mb-2.5 body-medium text-surface-gray-muted">{offerCopy("linkLabel")}</p>
                  <InviteLinkRow summary={summary} place="referral_page" large />
                </div>
              </div>
            )}

            <div className="px-4 md:px-0">
              <Steps summary={summary} />
            </div>

            <div className="px-4 md:hidden">
              <ProgressMini summary={summary} />
            </div>

            <div className="px-4 md:px-0">
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-[var(--border-gray-subtle)] bg-white px-4 py-4 text-left body-large text-surface-gray-muted hover:bg-[var(--background-gray-subtle)]"
              >
                <Info size={20} className="shrink-0" aria-hidden="true" />
                <span className="flex-1">{t("rulesButton")}</span>
                <ChevronRight size={20} className="shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Desktop right column: invite card + progress, sticky. */}
          <aside className="hidden md:sticky md:top-4 md:flex md:flex-col md:gap-5">
            {summary.is_active && (
              <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-6">
                <p className="heading-xlarge !font-extrabold text-surface-gray-normal">{t("inviteFriends")}</p>
                <p className="mt-1 body-large text-surface-gray-muted">{t(`heroLine.${summary.user_type}`)}</p>
                <div className="mt-5">
                  <InviteLinkRow summary={summary} place="referral_page" large />
                </div>
                <div className="mt-5">
                  <ShareButtons summary={summary} place="referral_page" stacked />
                </div>
                <PosterRow link={summary.link} />
              </div>
            )}
            <ProgressMini summary={summary} />
          </aside>
        </div>
      </div>

      <RulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} summary={summary} />
    </ReferralLayout>
  );
}

/**
 * "Use our poster to invite friends": opens the share poster (landing's
 * `/r/{code}/opengraph-image`) in a new tab, where it can be saved or shared.
 * Hidden when the poster cannot load (e.g. before landing is deployed).
 */
function PosterRow({ link }: { link: string }) {
  const t = useTranslations("Referral");
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const poster = `${link.replace(/\/$/, "")}/opengraph-image`;
  return (
    // External URL (landing): a plain <a> (DEVELOPMENT_RULES 2.1).
    <a
      href={poster}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-xl bg-[var(--background-gray-subtle)] p-3 no-underline hover:bg-[var(--color-primary-bg-soft)]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={poster}
        alt=""
        width={64}
        height={34}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-[34px] w-16 shrink-0 rounded-md object-cover"
      />
      <span className="min-w-0 flex-1 body-medium text-surface-gray-muted">{t("posterRow")}</span>
      <ChevronRight size={18} className="shrink-0 text-surface-gray-muted" aria-hidden="true" />
    </a>
  );
}

function Hero({ summary }: { summary: ReferralSummary }) {
  const t = useTranslations("Referral");
  const offerCopy = useFriendOfferCopy(summary);
  return (
    <section className="relative overflow-hidden bg-[var(--color-brand-dark)] px-4 pt-5 pb-5 text-white md:rounded-2xl md:px-8 md:pt-8 md:pb-7">
      {/* Lighter blue glow behind the picture (same treatment as the Learn banner). */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_30%,var(--color-brand)_0%,transparent_55%)] opacity-70 [mask-image:linear-gradient(to_bottom,transparent,black_72px)] md:[mask-image:none]"
      />
      <div className="relative flex items-center gap-1">
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center rounded-full bg-[var(--color-highlight-yellow-bg)] px-3 py-1 body-small !font-bold text-[var(--color-highlight-yellow-text)] md:px-4 md:py-1.5">
            {t("heroPill")}
          </span>
          {/* Typography classes take no breakpoint variants (plain CSS), so the size switch is two spans. */}
          <h2 className="mt-3 !font-extrabold text-white md:mt-4">
            <span className="block heading-xlarge !leading-tight md:hidden">
              {t("heroTitleA")}
              <br />
              {t("heroTitleB")}
            </span>
            <span className="hidden display-small !leading-[1.1] md:block">
              {t("heroTitleA")}
              <br />
              {t("heroTitleB")}
            </span>
          </h2>
          <p className="mt-2 body-medium !font-semibold text-white/90">{t(`heroLine.${summary.user_type}`)}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={HERO_ART}
          alt=""
          width={288}
          height={288}
          className="-mr-2 h-[150px] w-[150px] shrink-0 object-contain md:-mr-3 md:h-[230px] md:w-[230px]"
        />
      </div>

      <div className="relative mt-4 grid grid-cols-2 gap-3 md:mt-5 md:gap-4">
        <RewardCard
          head={t("youGet")}
          headClass="bg-[var(--color-success)]"
          value={t("youGetValue", { days: summary.offer.reward_days })}
          sub={t(`youGetSub.${summary.user_type}`)}
        />
        <RewardCard head={t("friendGets")} headClass="bg-brand" value={offerCopy("friendGetsValue")} sub={t("friendGetsSub")} />
      </div>
    </section>
  );
}

function RewardCard({ head, headClass, value, sub }: { head: string; headClass: string; value: string; sub: string }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white">
      <p className={`${headClass} px-3 py-1.5 body-small !font-bold text-white md:px-4 md:py-2`}>{head}</p>
      <div className="px-3 pt-2 pb-3 md:px-4 md:pt-3 md:pb-4">
        <p className="heading-large !font-extrabold text-surface-gray-normal">{value}</p>
        <p className="mt-0.5 body-small text-surface-gray-muted">{sub}</p>
      </div>
    </div>
  );
}

function Steps({ summary }: { summary: ReferralSummary }) {
  const t = useTranslations("Referral");
  const offerCopy = useFriendOfferCopy(summary);
  const steps = [
    { icon: <Share2 size={22} aria-hidden="true" />, title: t("step1"), sub: t("step1Sub") },
    { icon: <Users size={22} aria-hidden="true" />, title: t("step2"), sub: offerCopy("step2Sub") },
    { icon: <Gift size={22} aria-hidden="true" />, title: t("step3"), sub: t("step3Sub", { hours: summary.offer.hold_hours }), last: true },
  ];
  return (
    <section>
      {/* Phones: title above the card; desktop: inside it (approved design). */}
      <h2 className="mt-2 mb-3 heading-large !font-bold text-surface-gray-normal md:hidden">{t("howItWorks")}</h2>
      <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white px-1 py-5 md:px-6 md:py-6">
        <p className="mb-5 hidden heading-large !font-bold text-surface-gray-normal md:block">{t("howItWorks")}</p>
        <ol className="flex items-start">
          {steps.map((s, i) => (
            <React.Fragment key={s.title}>
              <li className="flex min-w-0 flex-1 flex-col items-center text-center">
                <span
                  className={`mb-2.5 flex h-12 w-12 items-center justify-center rounded-full md:h-14 md:w-14 ${s.last ? "bg-[var(--color-success)] text-white" : "bg-[var(--color-primary-bg-soft)] text-brand"}`}
                >
                  {s.icon}
                </span>
                <p className="body-medium !font-bold leading-tight text-surface-gray-normal">{s.title}</p>
                <p className="mt-1 body-small leading-tight text-surface-gray-muted">{s.sub}</p>
              </li>
              {i < steps.length - 1 && <ChevronRight size={16} className="mt-4 shrink-0 text-surface-gray-muted md:mt-5" aria-hidden="true" />}
            </React.Fragment>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ProgressMini({ summary }: { summary: ReferralSummary }) {
  const t = useTranslations("Referral");
  const s = summary.stats;
  return (
    <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-4 md:p-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="heading-large !font-bold text-surface-gray-normal">{t("progressTitle")}</p>
          <p className="mt-1 body-medium text-surface-gray-muted">
            {t("progressLine", { joined: s.friends_joined, paid: s.friends_paid, earned: s.months_earned })}
          </p>
        </div>
        <Link href="/dashboard/referral/progress" className="mt-1 shrink-0 body-large !font-bold text-brand">
          {t("seeAll")}
        </Link>
      </div>
      {s.months_ready > 0 && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-[var(--color-success-bg-soft)] px-4 py-3">
          <Gift size={24} className="shrink-0 text-[var(--color-success-strong)]" aria-hidden="true" />
          <p className="min-w-0 flex-1 body-large !font-bold text-[var(--color-success-strong)]">{t("readyLine", { count: s.months_ready })}</p>
          <Link href="/dashboard/referral/redeem" className={cta("success", "sm")}>
            {t("use")}
          </Link>
        </div>
      )}
    </div>
  );
}
