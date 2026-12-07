"use client";

import { useEffect } from "react";

/** Viewport inside the app: same as the root layout's, plus no pinch / double-tap zoom (client 2026-12-07). */
const APP_VIEWPORT = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";

/**
 * Inside the React Native app's WebView:
 *
 * 1. Marks <html data-native-app>. The app already keeps the WebView above the system navigation bar
 *    (SafeAreaView in its ScreenWrapper), yet Android's WebView still reports that bar's height in
 *    env(safe-area-inset-bottom). Bottom bars would add it a second time, so globals.css sets
 *    --safe-area-bottom to 0 under this attribute.
 * 2. Turns zoom off (pinch, double tap, and iOS's auto-zoom into small inputs), so the app feels native.
 *    Android WebView and iOS WKWebView both honour `user-scalable=no`. Browsers keep zoom: the root
 *    layout's viewport is unchanged, so web users (and accessibility zoom) are not affected. Done here,
 *    not in the app, so it ships with a web deploy and needs no app store release.
 */
export default function NativeAppFlag() {
  // No dependency list: a locale switch re-renders <html>, so re-apply after any render.
  useEffect(() => {
    if (!("ReactNativeWebView" in window)) return;
    document.documentElement.setAttribute("data-native-app", "");

    let meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "viewport";
      document.head.appendChild(meta);
    }
    if (meta.content !== APP_VIEWPORT) meta.content = APP_VIEWPORT;
  });

  return null;
}
