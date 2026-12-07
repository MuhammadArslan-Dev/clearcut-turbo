"use client";

import { useEffect } from "react";

/** Viewport inside the app: same as the root layout's, plus no pinch / double-tap zoom (client 2026-12-07). */
const APP_VIEWPORT = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";

function lockViewport() {
  const metas = document.head.querySelectorAll<HTMLMetaElement>('meta[name="viewport"]');
  if (metas.length === 0) {
    const meta = document.createElement("meta");
    meta.name = "viewport";
    meta.content = APP_VIEWPORT;
    document.head.appendChild(meta);
    return;
  }
  // Only write when different: the observer below sees our own writes, this stops the loop.
  metas.forEach((meta) => {
    if (meta.content !== APP_VIEWPORT) meta.content = APP_VIEWPORT;
  });
}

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
 *    Next re-writes the viewport <meta> on client navigation (new page = metadata re-rendered), which
 *    brought zoom back after the first page change — so a MutationObserver on <head> locks it again
 *    every time the tag is replaced or its content reset.
 */
export default function NativeAppFlag() {
  // No dependency list: a locale switch re-renders <html>, so re-apply after any render.
  useEffect(() => {
    if (!("ReactNativeWebView" in window)) return;
    document.documentElement.setAttribute("data-native-app", "");
  });

  useEffect(() => {
    if (!("ReactNativeWebView" in window)) return;
    lockViewport();
    const observer = new MutationObserver(lockViewport);
    observer.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["content"] });
    return () => observer.disconnect();
  }, []);

  return null;
}
