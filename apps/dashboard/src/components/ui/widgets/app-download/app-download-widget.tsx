"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import React, { useEffect, useRef, useState } from "react";
import { Bell, Gift, Video } from "lucide-react";
import { LEARN_CARD, LEARN_SOFT } from "@/components/features/learn/styles";
import MainButton from "../../button/main-button";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { trackEvent } from "@/lib/analytics/browser";
import { createAppHandoffCode } from "@/lib/api/authHandoff";

// Real values, confirmed against the RN app's app.json / constants/config.ts
// (scheme registered under `expo.scheme`; Android package under `expo.android.package`).
const APP_SCHEME = "clearcutoffapp://";
const ANDROID_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.clearcutoff.app";
// The iOS app isn't published yet (constants/config.ts has an empty
// IOS_APP_ID) — there's no store link to fall back to on iOS until then.

// Carries the current web session into the app so a user who already has it
// installed lands signed in instead of hitting OTP login again — see
// AuthContext's deep-link handler on the app side (loginWithHandoffCode).
//
// Mints a short-lived, single-use code from the backend rather than putting
// the real (long-lived) auth token in the URL — a URL can end up in browser
// history, referrer headers, or app logs, any of which would otherwise leak
// a permanent credential. `null` means "couldn't get a code" (logged out,
// offline, backend hiccup); callers fall back to the plain scheme with no
// auth payload rather than ever reusing the old raw-token shape.
async function buildAppDeepLink(): Promise<string> {
  try {
    const code = await createAppHandoffCode();
    return `${APP_SCHEME}auth?code=${encodeURIComponent(code)}`;
  } catch {
    return APP_SCHEME;
  }
}

/**
 * "Clear Cutoff App" store listing (Design #11, phase 143). The behaviour is unchanged: hidden inside the
 * mobile app's WebView and on a phone where the app is already installed (probe below); the button goes
 * to the Play Store (Android) or the app scheme (iOS, no store link yet).
 */
export default function AppDownloadWidget() {
  const t = useTranslations();
  const th = useTranslations("DashboardHome");

  // Hidden inside the mobile app's own WebView — promoting the app to a user
  // already inside it makes no sense. Also hidden on a mobile browser where
  // the app turns out to already be installed (the probe below sends that
  // device straight into the app instead of showing this promo).
  const [hidden, setHidden] = useState(false);
  const probed = useRef(false);

  useEffect(() => {
    if (probed.current) return;
    probed.current = true;

    const ua = navigator.userAgent;
    // `window.ReactNativeWebView` is injected automatically by the
    // react-native-webview package on both Android and iOS — no native app
    // change needed. It's checked first because iOS's WKWebView doesn't mark
    // itself in the user agent the way Android's WebView does with "wv".
    const isWebView =
      typeof (window as any).ReactNativeWebView !== "undefined" ||
      /wv/.test(ua) ||
      /Android.*Version\/[\d.]+/.test(ua);
    if (isWebView) {
      setHidden(true);
      return;
    }

    const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(ua);
    if (!isMobileDevice) return;

    // Silent install probe: fire the custom scheme: if the OS switches away
    // to open the app, this tab is hidden almost immediately — treat that as
    // "app installed" and keep the promo off screen. If nothing happens
    // within the window, assume it isn't installed and show the promo as
    // usual (this does NOT fall back to the Play Store on its own — that
    // only happens if the user explicitly taps "Continue in App").
    let settled = false;
    let cancelled = false;
    let cleanupListeners: (() => void) | null = null;

    const onVisibilityChange = () => {
      if (document.hidden && !settled) {
        settled = true;
        setHidden(true);
      }
    };

    // buildAppDeepLink() is a network round-trip now (minting the one-time
    // code), not a synchronous read — the grace window below has to start
    // counting from when the navigation actually fires, not from mount, or
    // slow network would eat into the 1200ms and produce false "not
    // installed" negatives.
    (async () => {
      const deepLink = await buildAppDeepLink();
      if (cancelled) return;

      document.addEventListener("visibilitychange", onVisibilityChange);
      const timeout = setTimeout(() => {
        settled = true;
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }, 1200);
      cleanupListeners = () => {
        clearTimeout(timeout);
        document.removeEventListener("visibilitychange", onVisibilityChange);
      };

      window.location.href = deepLink;
    })();

    return () => {
      cancelled = true;
      cleanupListeners?.();
    };
  }, []);

  const handleContinueInApp = async () => {
    await trackEvent("App Download Initiated", {
      widget_location: "learn_dashboard",
      widget_type: "app_promo_banner",
    });

    // By the time this widget is visible, the mount-time probe has already
    // decided the app isn't installed (or couldn't tell) — so this button
    // goes straight to the store instead of re-attempting the custom-scheme
    // deep link, which is unreliable as an explicit-click action too.
    const isIOSDevice = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isIOSDevice) {
      // No iOS store link yet — best effort is still the app scheme.
      window.location.href = await buildAppDeepLink();
      return;
    }

    window.location.href = ANDROID_STORE_URL;
  };

  if (hidden) return null;

  const tiles = [
    { Icon: Video, label: th("appVideo") },
    { Icon: Bell, label: th("appReminders") },
    { Icon: Gift, label: th("appFreeTopic") },
  ];

  return (
    <section className={LEARN_CARD} data-testid="app-listing-card" aria-label={th("appName")}>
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
  );
}
