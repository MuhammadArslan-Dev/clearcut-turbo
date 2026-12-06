import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Image from "next/image";
import { Check, ChevronRight, Gift, UserRound } from "lucide-react";
import { normalizeReferralCode } from "@clearcut/auth/referral";
import { routing } from "@/i18n/routing";
import { Link, redirect } from "@/i18n/navigation";
import MainAppLogo from "@/components/icons/main-app-logo";
import RememberReferralCode from "@/components/pages/referral/RememberReferralCode";
import { DEFAULT_FRIEND_OFFER, lookupReferralCode } from "@/lib/api/referral";
import { getActiveExams } from "@/lib/api/exams";
import { toLocale } from "@/lib/i18n/config";
import { pageTitle } from "@/lib/seo/metadata";

/**
 * Phase 163 (R3): the invite link clearcutoff.in/r/<code> (design 5A).
 * Stores the code (first touch) and sends the friend to the normal login.
 * There is never an error screen: an invalid code or a switched-off program
 * shows the normal site (design 6). Not indexed — every URL is personal.
 */

// Every invite code is a new param, but the root [locale] layout sets
// dynamicParams = false and Next applies the most restrictive value of the whole
// route (build/static-paths/app.js), so a page-level `dynamicParams = true` is
// ignored and unknown codes got the prerendered 404 in production. Rendering per
// request skips static params entirely; the lookup is a cheap, throttled API call.
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ locale: string; code: string }> };


export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, code } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "referralInvite" });
  const ot = await getTranslations({ locale: toLocale(locale), namespace: "referralInviteOffer" });
  const normalized = normalizeReferralCode(code);
  const lookup = normalized ? await lookupReferralCode(normalized) : { status: "invalid" as const };
  const name = lookup.status === "valid" ? lookup.referrerFirstName : null;
  const offer = lookup.status === "valid" ? lookup.offer : DEFAULT_FRIEND_OFFER;
  const title = name ? t("metaTitle", { name }) : t("metaTitleNoName");
  const description =
    offer.kind === "flat"
      ? t("metaDescription", { amount: offer.amount })
      : offer.kind === "pay"
        ? ot("metaDescriptionPay", { pay: offer.pay })
        : ot("metaDescriptionSpecial");

  return {
    title: pageTitle(title),
    description,
    robots: { index: false, follow: false },
    openGraph: { title, description, siteName: "Clear Cutoff", type: "website" },
  };
}

export default async function ReferralInvitePage({ params }: Params) {
  const { locale, code } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const normalized = normalizeReferralCode(code);
  const lookup = normalized ? await lookupReferralCode(normalized) : ({ status: "invalid" } as const);

  if (!normalized || lookup.status === "invalid") {
    redirect({ href: "/", locale });
  }

  const t = await getTranslations({ locale: toLocale(locale), namespace: "referralInvite" });
  const ot = await getTranslations({ locale: toLocale(locale), namespace: "referralInviteOffer" });
  const name = lookup.status === "valid" ? lookup.referrerFirstName : null;
  // What the friend gets, as the admin set it: ₹X off every plan, the same ₹Y on every plan, or a per-plan price.
  const offer = lookup.status === "valid" ? lookup.offer : DEFAULT_FRIEND_OFFER;
  const offerTitle =
    offer.kind === "flat"
      ? t("offerTitle", { amount: offer.amount })
      : offer.kind === "pay"
        ? ot("offerTitlePay", { pay: offer.pay })
        : ot("offerTitleSpecial");
  const ctaNote =
    offer.kind === "flat"
      ? t("ctaNote", { amount: offer.amount })
      : offer.kind === "pay"
        ? ot("ctaNotePay", { pay: offer.pay })
        : ot("ctaNoteSpecial");
  const storedCode = lookup.status === "valid" ? lookup.code : (normalized as string);
  const benefits = [t("benefit1"), t("benefit2"), t("benefit3"), t("benefit4")];
  // Every exam that is active in the backend (cached 1 h; static snapshot if the API is down).
  const exams = await getActiveExams();

  return (
    <main className="min-h-screen bg-background-gray-subtle pb-28 md:pb-12">
      <RememberReferralCode code={storedCode} />

      {/* Design pass (phase 163): the app's own look — white top bar with the logo, the brand-dark band
          (dashboard Refer & earn / Learn hero), the offer as a ticket like Learn's "FROM ₹99" plan card. */}
      <header className="border-b border-border-gray-subtle bg-white">
        <div className="mx-auto flex h-14 w-full max-w-[520px] items-center px-4">
          <MainAppLogo width={132} height={34} />
        </div>
      </header>

      <section className="bg-brand-dark text-white" aria-labelledby="ref-invited">
        <div className="mx-auto w-full max-w-[520px] px-4 pt-6 pb-20">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white heading-small !font-bold text-brand-dark"
            >
              {name ? name.slice(0, 1).toUpperCase() : <UserRound size={22} aria-hidden="true" />}
            </span>
            <div className="min-w-0 flex-1">
              <h1 id="ref-invited" className="heading-medium !font-bold text-white">
                {name ? t("invitedBy", { name }) : t("invitedGeneric")}
              </h1>
              <p className="body-small text-white/80">{t("invitedSub")}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto -mt-14 w-full max-w-[520px] px-4">
        {/* Offer ticket: green stub + details, dashed tear with notches (same shape as the Learn plan ticket). */}
        <section className="relative rounded-2xl bg-white shadow-[var(--shadow-control-popup)]">
          <div className="flex">
            <div className="flex w-[96px] shrink-0 flex-col items-center justify-center rounded-tl-2xl bg-success py-4 text-white">
              <Gift size={20} aria-hidden="true" />
              {offer.kind === "special" ? (
                <span className="mt-1 body-small !font-extrabold tracking-wide">{ot("stubSpecial")}</span>
              ) : (
                <>
                  <span className="mt-1 heading-medium !font-extrabold leading-none">₹{offer.kind === "flat" ? offer.amount : offer.pay}</span>
                  <span className="mt-0.5 body-xsmall !font-bold tracking-wide">{offer.kind === "flat" ? "OFF" : ot("stubOnly")}</span>
                </>
              )}
            </div>
            <div className="min-w-0 flex-1 px-4 py-4">
              <span className="inline-flex items-center gap-1 rounded-full bg-success-bg-soft px-2.5 py-0.5 body-xsmall !font-bold text-success-strong">
                <Check size={12} strokeWidth={3} aria-hidden="true" />
                {t("offerApplied")}
              </span>
              <p className="mt-1.5 heading-small !font-bold text-text-gray-normal">{offerTitle}</p>
              <p className="body-small !font-semibold text-brand">{t("offerSub")}</p>
            </div>
          </div>
          <div className="relative border-t border-dashed border-border-gray-subtle" aria-hidden="true">
            <i className="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-background-gray-subtle" />
            <i className="absolute -top-2.5 -right-2.5 size-5 rounded-full bg-background-gray-subtle" />
          </div>
          <p className="px-4 py-3 body-xsmall text-text-gray-muted">{name ? t("offerAuto", { name }) : t("offerAutoGeneric")}</p>
        </section>

        <section className="mt-4 rounded-2xl border border-border-gray-subtle bg-white p-4" aria-labelledby="ref-exams">
          <p id="ref-exams" className="body-xsmall !font-bold tracking-wide text-text-gray-muted uppercase">
            {t("examsTitle")}
          </p>
          <ul className="mt-3 grid grid-cols-4 gap-x-2 gap-y-3 sm:grid-cols-5">
            {exams.map((e) => (
              <li key={e.id} className="flex min-w-0 flex-col items-center gap-1.5" title={e.name}>
                <Image src={e.logoUrl} alt="" width={44} height={44} className="size-11 rounded-full object-cover" />
                <span className="w-full truncate text-center body-xsmall !font-bold text-text-gray-normal">{e.shortName}</span>
              </li>
            ))}
          </ul>
        </section>

        <ul className="mt-4 flex flex-col gap-3 rounded-2xl border border-border-gray-subtle bg-white p-4">
          {benefits.map((b) => (
            <li key={b} className="flex items-start gap-2.5 body-small text-text-gray-normal">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-bg-soft text-success">
                <Check size={13} strokeWidth={3} aria-hidden="true" />
              </span>
              <span>{b}</span>
            </li>
          ))}
        </ul>

        {/* Phones: the CTA stays at the bottom of the screen. Desktop: right under the content. */}
        <div className="fixed inset-x-0 bottom-0 border-t border-border-gray-subtle bg-white px-4 pt-3 pb-4 md:static md:mt-6 md:border-0 md:bg-transparent md:p-0">
          <div className="mx-auto w-full max-w-[520px]">
            <Link
              href="/start"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-4 body-large !font-bold text-white hover:bg-brand-hover"
            >
              {t("cta")}
              <ChevronRight size={20} aria-hidden="true" />
            </Link>
            <p className="mt-1.5 text-center body-xsmall text-text-gray-muted">{ctaNote}</p>
          </div>
        </div>
      </div>
    </main>
  );
}
