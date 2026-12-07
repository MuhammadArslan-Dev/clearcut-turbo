"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import React from "react";
import { Bell, Gift, Video } from "lucide-react";
import {
  AppDownloadHighlight,
  AppDownloadWidget as AppDownloadCard,
} from "@clearcut/ui/app-download-widget";
import { APP_SCHEME, openAppDownload, useAppDownloadHidden } from "@clearcut/ui/app-download";
import { LEARN_CARD, LEARN_SOFT } from "@/components/features/learn/styles";
import MainButton from "../../button/main-button";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { trackEvent } from "@/lib/analytics/browser";
import { createAppHandoffCode } from "@/lib/api/authHandoff";

// Carries the current web session into the app so a user who already has it
// installed lands signed in instead of hitting OTP login again — see
// AuthContext's deep-link handler on the app side (loginWithHandoffCode).
//
// Mints a short-lived, single-use code from the backend rather than putting
// the real (long-lived) auth token in the URL — a URL can end up in browser
// history, referrer headers, or app logs, any of which would otherwise leak
// a permanent credential. If no code can be minted (logged out, offline,
// backend hiccup) the shared helper falls back to the plain scheme with no
// auth payload rather than ever reusing the old raw-token shape.
async function buildAppDeepLink(): Promise<string> {
  const code = await createAppHandoffCode();
  return `${APP_SCHEME}auth?code=${encodeURIComponent(code)}`;
}

const trackDownload = () =>
  trackEvent("App Download Initiated", {
    widget_location: "learn_dashboard",
    widget_type: "app_promo_banner",
  });

/**
 * "Get the app" on the Learn page. Phones (< md): the shared client-approved mobile design
 * (`@clearcut/ui/app-download-widget`, docs/app-download-widget). From md up: the Design #11 card (phase 143),
 * unchanged. Behaviour is unchanged and lives in `@clearcut/ui/app-download`: hidden inside the mobile app's
 * WebView and on a phone where the app is already installed (ONE install probe for both layouts); the button
 * goes to the Play Store (Android) or the app scheme (iOS, no store link yet); `App Download Initiated` fires once
 * per tap.
 */
export default function AppDownloadWidget() {
  const t = useTranslations();
  const th = useTranslations("DashboardHome");

  const hidden = useAppDownloadHidden({ getDeepLink: buildAppDeepLink });

  const handleContinueInApp = async () => {
    await trackDownload();
    // By the time this widget is visible, the mount-time probe has already
    // decided the app isn't installed (or couldn't tell) — so the button
    // goes straight to the store (iOS: the app scheme, no store link yet).
    await openAppDownload({ getDeepLink: buildAppDeepLink });
  };

  if (hidden) return null;

  const tiles = [
    { Icon: Video, label: th("appVideo") },
    { Icon: Bell, label: th("appReminders") },
    { Icon: Gift, label: th("appFreeTopic") },
  ];

  return (
    <>
      <AppDownloadCard
        detect={false}
        className="md:hidden"
        ariaLabel={th("appName")}
        badge={th("appBadge")}
        title={th("appTitle")}
        subtitle={th.rich("appSubtitle", {
          free: (chunks) => <AppDownloadHighlight>{chunks}</AppDownloadHighlight>,
        })}
        chips={[{ label: th("appVideo") }, { label: th("appReminders") }, { label: th("appFreeTopic") }]}
        buttonLabel={th("appGetCta")}
        imageAlt={th("appPhoneAlt")}
        onDownloadClick={trackDownload}
        getDeepLink={buildAppDeepLink}
      />

      <section
        className={`hidden md:block ${LEARN_CARD}`}
        data-testid="app-listing-card"
        aria-label={th("appName")}
      >
        <div className="flex items-center gap-3">
          <Image
            src="/web-app-manifest-192x192.png"
            alt=""
            width={52}
            height={52}
            className="size-[52px] shrink-0 rounded-[14px] shadow-sm"
          />
          <div className="min-w-0 flex-1">
            <p className="heading-medium !font-bold text-surface-gray-normal">{th("appName")}</p>
            <p className="body-small !font-normal text-surface-gray-subtle">{t("appDownload.titleLine1")}</p>
            <p className="body-xsmall mt-0.5 !font-bold text-[var(--color-success-strong)]">{th("appFreeDaily")}</p>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {tiles.map(({ Icon, label }) => (
            <div key={label} className={`rounded-xl px-1 py-2.5 text-center ${LEARN_SOFT}`}>
              <span className="mb-1 flex justify-center text-brand">
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className="body-xsmall !font-semibold text-surface-gray-subtle">{label}</span>
            </div>
          ))}
        </div>

        <div className="mt-3.5">
          <MainButton
            fullWidth
            bgColor="var(--color-brand)"
            rounded="50px"
            rightIcon={<ChevronRightIcon width={16} strokeWidth={3} />}
            size="md"
            text={th("appGet")}
            onClick={handleContinueInApp}
          />
        </div>
      </section>
    </>
  );
}
