"use client";

import { useEffect } from "react";

/**
 * Marks <html data-native-app> inside the React Native app's WebView.
 *
 * The app already keeps the WebView above the system navigation bar
 * (SafeAreaView in its ScreenWrapper), yet Android's WebView still reports that
 * bar's height in env(safe-area-inset-bottom). Bottom bars would add it a second
 * time, so globals.css sets --safe-area-bottom to 0 under this attribute.
 */
export default function NativeAppFlag() {
  // No dependency list: a locale switch re-renders <html>, so re-apply after any render.
  useEffect(() => {
    if ("ReactNativeWebView" in window) {
      document.documentElement.setAttribute("data-native-app", "");
    }
  });

  return null;
}
