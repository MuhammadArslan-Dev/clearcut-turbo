"use client";

import { useTranslations } from "next-intl";
import React from "react";
import {
  AppDownloadHighlight,
  AppDownloadWidget as AppDownloadCard,
} from "@clearcut/ui/app-download-widget";
import { APP_SCHEME } from "@clearcut/ui/app-download";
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
 * "Get the app" on the Learn page: the shared client-approved design (`@clearcut/ui/app-download-widget`,
 * docs/app-download-widget) on phone AND desktop — the card itself switches to the wide desktop layout when it
 * has room (container query). Behaviour lives in `@clearcut/ui/app-download`: hidden inside the mobile app's
 * WebView and on a phone where the app is already installed; the button goes to the Play Store (Android) or the
 * app scheme (iOS, no store link yet); `App Download Initiated` fires once per tap.
 */
export default function AppDownloadWidget() {
  const th = useTranslations("DashboardHome");

  return (
    <AppDownloadCard
      className="rounded-md"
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
  );
}
