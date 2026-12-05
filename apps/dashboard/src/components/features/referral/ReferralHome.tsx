"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronRight, Gift, Info, Share2, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import ReferralLayout from "./ReferralLayout";
import RulesSheet from "./RulesSheet";
import { InviteLinkRow, ShareButtons } from "./InvitePanel";
import { ReferralError, ReferralSkeleton } from "./ReferralStates";
import { useReferralSummary } from "./hooks/useReferral";
import type { ReferralSummary } from "@/lib/api/referral";

/** Phase 163: the referral page — design 2A (phones) and 7A (desktop). */
export default function ReferralHome() {
  const t = useTranslations("Referral");
  const { data: summary, isLoading, isError } = useReferralSummary();
  const [rulesOpen, setRulesOpen] = useState(false);

  if (isLoading) return <ReferralLayout title={t("title")} backHref="/dashboard/profile"><ReferralSkeleton /></ReferralLayout>;
  if (isError || !summary) {
    return (
      <ReferralLayout title={t("title")} backHref="/dashboard/profile">
        <ReferralError />
      </ReferralLayout>
    );
  }

  const share = <ShareButtons summary={summary} place="referral_page" />;

  return (
    <ReferralLayout title={t("title")} backHref="/dashboard/profile" footer={summary.is_active ? share : undefined}>
      <div className="mx-auto w-full max-w-[1100px] pb-6 md:px-6 md:pt-4">
        {!summary.is_active && (
          <p className="m-4 rounded-xl border border-[var(--border-gray-subtle)] bg-white p-3 body-medium text-surface-gray-muted md:mx-0">
            {t("inactive")}
          </p>
        )}

        <div className="md:grid md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] md:items-start md:gap-6">
          <div>
            <Hero summary={summary} />

            {/* Phones: the link card overlaps the hero's bottom edge (design 2A). */}
            {summary.is_active && (
              <div className="relative z-[1] -mt-5 px-4 md:hidden">
                <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-3.5">
                  <p className="mb-2 body-small !font-bold text-surface-gray-muted">
                    {t("linkLabel", { amount: summary.offer.friend_discount_rupees })}
                  </p>
                  <InviteLinkRow summary={summary} place="referral_page" />
                </div>
              </div>
            )}

            <h2 className="mx-4 mt-6 mb-2.5 heading-medium !font-bold text-surface-gray-normal md:mx-0">{t("howItWorks")}</h2>
            <div className="px-4 md:px-0">
              <Steps summary={summary} />
            </div>

            <div className="mt-3.5 px-4 md:hidden">
              <ProgressMini summary={summary} />
            </div>

            <div className="mt-3.5 px-4 md:px-0">
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="flex w-full items-center gap-2.5 rounded-xl border border-[var(--border-gray-subtle)] bg-white px-3.5 py-3 text-left body-medium !font-bold text-surface-gray-muted"
              >
                <Info size={16} aria-hidden="true" />
                <span className="flex-1">{t("rulesButton")}</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Desktop right column (design 7A): invite card + progress, sticky. */}
          <aside className="hidden md:sticky md:top-2 md:flex md:flex-col md:gap-4">
            {summary.is_active && (
              <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-5">
                <p className="heading-medium !font-bold text-surface-gray-normal">{t("inviteFriends")}</p>
                <p className="mt-0.5 body-small !font-semibold text-brand">{t(`heroLine.${summary.user_type}`)}</p>
                <div className="mt-3">
                  <InviteLinkRow summary={summary} place="referral_page" />
                </div>
                <div className="mt-3">{share}</div>
                <PosterPreview link={summary.link} />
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

/** Design 7A: the poster that goes with every share. Hidden if it cannot load (e.g. before landing is deployed). */
function PosterPreview({ link }: { link: string }) {
  const t = useTranslations("Referral");
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div className="mt-1 flex items-center gap-2.5 rounded-xl bg-[var(--background-gray-subtle)] p-2">
      <Image
        src={`${link.replace(/\/$/, "")}/opengraph-image`}
        alt=""
        width={96}
        height={50}
        unoptimized
        onError={() => setFailed(true)}
        className="h-[50px] w-[96px] shrink-0 rounded-md object-cover"
      />
      <p className="body-xsmall text-surface-gray-muted">{t("posterNote")}</p>
    </div>
  );
}

function Hero({ summary }: { summary: ReferralSummary }) {
  const t = useTranslations("Referral");
  return (
    <section className="relative overflow-hidden bg-[var(--color-brand-dark)] px-4 pt-4 pb-9 text-white md:rounded-2xl md:px-7 md:pt-7 md:pb-7">
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-highlight-yellow-bg)] px-2.5 py-0.5 body-xsmall !font-bold text-[var(--color-highlight-yellow-text)]">
        <Gift size={12} aria-hidden="true" />
        {t("heroPill")}
      </span>
      <h2 className="mt-2.5 text-white heading-xlarge !font-extrabold leading-tight md:display-small">
        {t("heroTitleA")}
        <br />
        {t("heroTitleB")}
      </h2>
      <p className="mt-1.5 body-medium !font-semibold text-white/85">{t(`heroLine.${summary.user_type}`)}</p>

      <div className="mt-4 grid max-w-[560px] grid-cols-2 gap-2.5">
        <div className="overflow-hidden rounded-2xl bg-white">
          <p className="bg-[var(--color-success)] px-3 py-1.5 body-xsmall !font-bold text-white">{t("youGet")}</p>
          <div className="px-3 pt-2 pb-2.5">
            <p className="heading-small !font-extrabold text-surface-gray-normal">{t("youGetValue", { days: summary.offer.reward_days })}</p>
            <p className="body-xsmall text-surface-gray-muted">{t(`youGetSub.${summary.user_type}`)}</p>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl bg-white">
          <p className="bg-brand px-3 py-1.5 body-xsmall !font-bold text-white">{t("friendGets")}</p>
          <div className="px-3 pt-2 pb-2.5">
            <p className="heading-small !font-extrabold text-surface-gray-normal">
              {t("friendGetsValue", { amount: summary.offer.friend_discount_rupees })}
            </p>
            <p className="body-xsmall text-surface-gray-muted">{t("friendGetsSub")}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Steps({ summary }: { summary: ReferralSummary }) {
  const t = useTranslations("Referral");
  const steps = [
    { icon: <Share2 size={18} aria-hidden="true" />, title: t("step1"), sub: t("step1Sub") },
    { icon: <Users size={18} aria-hidden="true" />, title: t("step2"), sub: t("step2Sub", { amount: summary.offer.friend_discount_rupees }) },
    { icon: <Gift size={18} aria-hidden="true" />, title: t("step3"), sub: t("step3Sub", { hours: summary.offer.hold_hours }), last: true },
  ];
  return (
    <ol className="flex items-start rounded-2xl border border-[var(--border-gray-subtle)] bg-white px-2 py-3.5">
      {steps.map((s, i) => (
        <React.Fragment key={s.title}>
          <li className="flex min-w-0 flex-1 flex-col items-center text-center">
            <span
              className={`mb-1.5 flex h-10 w-10 items-center justify-center rounded-full ${s.last ? "bg-[var(--color-success)] text-white" : "bg-[var(--color-primary-bg-soft)] text-brand"}`}
            >
              {s.icon}
            </span>
            <p className="body-small !font-bold leading-tight text-surface-gray-normal">{s.title}</p>
            <p className="mt-0.5 body-xsmall leading-tight text-surface-gray-muted">{s.sub}</p>
          </li>
          {i < steps.length - 1 && <ChevronRight size={14} className="mt-3 shrink-0 text-surface-gray-muted" aria-hidden="true" />}
        </React.Fragment>
      ))}
    </ol>
  );
}

function ProgressMini({ summary }: { summary: ReferralSummary }) {
  const t = useTranslations("Referral");
  const s = summary.stats;
  return (
    <div className="rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-3.5">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="body-large !font-bold text-surface-gray-normal">{t("progressTitle")}</p>
          <p className="body-small text-surface-gray-muted">
            {t("progressLine", { joined: s.friends_joined, paid: s.friends_paid, earned: s.months_earned })}
          </p>
        </div>
        <Link href="/dashboard/referral/progress" className="shrink-0 body-medium !font-bold text-brand">
          {t("seeAll")}
        </Link>
      </div>
      {s.months_ready > 0 && (
        <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-[var(--color-success-bg-soft)] px-3 py-2.5">
          <Gift size={20} className="shrink-0 text-[var(--color-success-strong)]" aria-hidden="true" />
          <p className="min-w-0 flex-1 body-medium !font-bold text-surface-gray-normal">{t("readyLine", { count: s.months_ready })}</p>
          <Link href="/dashboard/referral/redeem" className="shrink-0 rounded-full bg-[var(--color-success)] px-3.5 py-1.5 body-small !font-bold text-white">
            {t("use")}
          </Link>
        </div>
      )}
    </div>
  );
}
