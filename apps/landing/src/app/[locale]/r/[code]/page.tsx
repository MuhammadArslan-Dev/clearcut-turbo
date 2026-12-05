import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Check, Gift } from "lucide-react";
import { normalizeReferralCode } from "@clearcut/auth/referral";
import { routing } from "@/i18n/routing";
import { Link, redirect } from "@/i18n/navigation";
import MainAppLogo from "@/components/icons/main-app-logo";
import RememberReferralCode from "@/components/pages/referral/RememberReferralCode";
import { lookupReferralCode } from "@/lib/api/referral";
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

const DEFAULT_DISCOUNT = 50;

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, code } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "referralInvite" });
  const normalized = normalizeReferralCode(code);
  const lookup = normalized ? await lookupReferralCode(normalized) : { status: "invalid" as const };
  const name = lookup.status === "valid" ? lookup.referrerFirstName : null;
  const amount = lookup.status === "valid" ? lookup.discountRupees : DEFAULT_DISCOUNT;
  const title = name ? t("metaTitle", { name }) : t("metaTitleNoName");
  const description = t("metaDescription", { amount });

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
  const name = lookup.status === "valid" ? lookup.referrerFirstName : null;
  const amount = lookup.status === "valid" ? lookup.discountRupees : DEFAULT_DISCOUNT;
  const storedCode = lookup.status === "valid" ? lookup.code : (normalized as string);
  const benefits = [t("benefit1"), t("benefit2"), t("benefit3"), t("benefit4")];

  return (
    <main className="min-h-screen bg-background-gray-subtle">
      <RememberReferralCode code={storedCode} />

      <div className="mx-auto flex min-h-screen w-full max-w-[480px] flex-col px-4 pb-8 pt-5">
        <MainAppLogo width={150} height={38} />

        <section className="mt-6 flex items-center gap-3" aria-labelledby="ref-invited">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-white heading-xs !font-bold"
          >
            {(name ?? "?").slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <h1 id="ref-invited" className="heading-sm !font-bold text-text-gray-normal">
              {name ? t("invitedBy", { name }) : t("invitedGeneric")}
            </h1>
            <p className="body-sm text-text-gray-muted">{t("invitedSub")}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-bg-soft px-2.5 py-1 body-xs !font-bold text-success-strong">
            <Check size={12} strokeWidth={3} aria-hidden="true" />
            {t("offerApplied")}
          </span>
        </section>

        <section className="mt-4 rounded-2xl border border-brand bg-white p-4">
          <div className="flex items-center gap-3">
            <span className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand text-white">
              <Gift size={22} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="heading-sm !font-bold text-text-gray-normal">{t("offerTitle", { amount })}</p>
              <p className="body-sm !font-semibold text-brand">{t("offerSub")}</p>
            </div>
          </div>
          <p className="mt-3 body-xs text-text-gray-muted">
            {name ? t("offerAuto", { name }) : t("offerAutoGeneric")}
          </p>
        </section>

        <ul className="mt-4 flex flex-col gap-2.5 rounded-2xl border border-border-gray-subtle bg-white p-4">
          {benefits.map((b) => (
            <li key={b} className="flex items-start gap-2 body-sm text-text-gray-normal">
              <Check size={16} strokeWidth={2.6} className="mt-0.5 shrink-0 text-success" aria-hidden="true" />
              <span>{b}</span>
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-6">
          <Link
            href="/start"
            className="flex w-full items-center justify-center rounded-full bg-brand px-4 py-3 body-md !font-bold text-white hover:bg-brand-hover"
          >
            {t("cta")}
          </Link>
          <p className="mt-2 text-center body-xs text-text-gray-muted">{t("ctaNote", { amount })}</p>
        </div>
      </div>
    </main>
  );
}
