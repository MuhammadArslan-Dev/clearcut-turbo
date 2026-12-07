"use client";

import { useEffect, useRef, useState } from "react";

/**
 * App-independent "get the app" logic shared by every app that promotes the Clear Cutoff Android app
 * (moved here from apps/dashboard's app-download-widget.tsx, behaviour unchanged):
 *
 * - inside the app's own WebView the promo is hidden;
 * - on a phone browser a silent custom-scheme probe runs once on mount: if the OS switches away to the app,
 *   the app is installed and the promo stays hidden;
 * - the button goes to the Play Store (Android, desktop) or to the app scheme on iOS (no App Store listing yet).
 *
 * Anything app-specific (the signed-in hand-off link, analytics) is passed in by the app.
 */

/** Values from the RN app's app.json (`expo.scheme`, `expo.android.package`). */
export const APP_SCHEME = "clearcutoffapp://";
export const ANDROID_STORE_URL = "https://play.google.com/store/apps/details?id=com.clearcutoff.app";

/** How long the install probe waits for the tab to be hidden before deciding "not installed". */
const PROBE_GRACE_MS = 1200;

/** Returns the URL that opens the app: a string, or a promise of one (e.g. a link with a one-time login code). */
export type AppDeepLinkGetter = () => string | Promise<string>;

/**
 * True inside the mobile app's WebView. `window.ReactNativeWebView` is injected by react-native-webview on
 * Android and iOS (iOS WKWebView does not mark its user agent the way Android's WebView does with "wv").
 */
export function isInAppWebView(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    typeof (window as unknown as { ReactNativeWebView?: unknown }).ReactNativeWebView !== "undefined" ||
    /wv/.test(ua) ||
    /Android.*Version\/[\d.]+/.test(ua)
  );
}

export function isMobileDevice(): boolean {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function isIOSDevice(): boolean {
  return typeof navigator !== "undefined" && /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/** Resolves the app link; a failing getter (offline, logged out) falls back to the plain scheme. */
export async function resolveAppDeepLink(getDeepLink?: AppDeepLinkGetter, appScheme: string = APP_SCHEME) {
  if (!getDeepLink) return appScheme;
  try {
    return await getDeepLink();
  } catch {
    return appScheme;
  }
}

/** Sends the visitor to the app: the app scheme on iOS (no store listing yet), else the Play Store. */
export async function openAppDownload(options: {
  playStoreUrl?: string;
  appScheme?: string;
  getDeepLink?: AppDeepLinkGetter;
} = {}) {
  const { playStoreUrl = ANDROID_STORE_URL, appScheme = APP_SCHEME, getDeepLink } = options;
  if (isIOSDevice()) {
    window.location.href = await resolveAppDeepLink(getDeepLink, appScheme);
    return;
  }
  window.location.href = playStoreUrl;
}

export interface AppDownloadVisibilityOptions {
  /** false = never hide and never probe (e.g. a preview). Default true. */
  enabled?: boolean;
  appScheme?: string;
  /** Link used for the install probe (dashboard: the signed-in hand-off link). Default: the plain scheme. */
  getDeepLink?: AppDeepLinkGetter;
}

/**
 * `true` when the promo must not show: inside the app's WebView, or on a phone where the probe found the app
 * installed. Runs at most once per mounted component. Call it ONCE per page area: each call on a phone fires
 * its own probe (a navigation to the app scheme).
 */
export function useAppDownloadHidden(options: AppDownloadVisibilityOptions = {}): boolean {
  const { enabled = true, appScheme = APP_SCHEME } = options;
  const [hidden, setHidden] = useState(false);
  const probed = useRef(false);
  // Latest getter without re-running the effect when the caller passes an inline function.
  const getDeepLinkRef = useRef(options.getDeepLink);
  getDeepLinkRef.current = options.getDeepLink;

  useEffect(() => {
    if (!enabled || probed.current) return;
    probed.current = true;

    if (isInAppWebView()) {
      setHidden(true);
      return;
    }
    if (!isMobileDevice()) return;

    // Silent install probe: open the custom scheme. If the OS switches to the app this tab is hidden almost at
    // once -> "installed", keep the promo off screen. Nothing within the grace window -> show it. It never
    // falls back to the store on its own; only the button does that.
    let settled = false;
    let cancelled = false;
    let cleanupListeners: (() => void) | null = null;

    const onVisibilityChange = () => {
      if (document.hidden && !settled) {
        settled = true;
        setHidden(true);
      }
    };

    (async () => {
      // The getter may be a network round-trip (a one-time login code): the grace window starts when the
      // navigation fires, not at mount, or a slow network would give false "not installed" results.
      const deepLink = await resolveAppDeepLink(getDeepLinkRef.current, appScheme);
      if (cancelled) return;

      document.addEventListener("visibilitychange", onVisibilityChange);
      const timeout = setTimeout(() => {
        settled = true;
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }, PROBE_GRACE_MS);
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
  }, [enabled, appScheme]);

  return hidden;
}
