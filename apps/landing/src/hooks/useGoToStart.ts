"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/** One idle prefetch of /start per page load, however many CTA buttons mount this hook. */
let startPrefetchScheduled = false;
/** A tap on any CTA within this window is a double tap on a navigation that is already under way. */
let navigatingUntil = 0;
const NAVIGATION_GUARD_MS = 10_000;

/** True while a /start navigation started by a CTA is (probably) still loading. */
export function isStartNavigating() {
  return Date.now() < navigatingUntil;
}

/**
 * Slow-network fix (2026-12-11): a CTA tap is a client-side `router.push`, so on 3G the visitor waited for the
 * /start payload + its CSS + 3 JS chunks one after the other (~2.7s on Slow 3G) with nothing on screen changing.
 * After the landing page has loaded and the browser is idle, fetch /start once so the tap finds it ready.
 * Skipped when the visitor asked for less data (Save-Data). /start is static and reads its params off the URL,
 * so the payload is the same whatever query the CTA adds.
 */
function schedulePrefetchStart(prefetch: (href: string) => void) {
  if (startPrefetchScheduled || typeof window === "undefined") return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (conn?.saveData) return;
  startPrefetchScheduled = true;
  const run = () => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    if (idle) idle(() => prefetch("/start"), { timeout: 4000 });
    else setTimeout(() => prefetch("/start"), 1500);
  };
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
}

export type GoToStartOptions = {
  /** Which exam/course the page represents (e.g. "htet") — /start reads `?course=`. */
  course?: string;
  /** Attribution for the 'Authentication Initiated' event, which /start fires itself from these params. */
  element_location?: string;
  element_type?: string;
};

/**
 * Every landing CTA that used to open the login modal now sends the visitor to
 * /start (locale-aware: /start, /hi/start, /mr/start — the next-intl router adds
 * the prefix). /start fires 'Authentication Initiated' from `element_location` /
 * `element_type`, so the click is attributed exactly as before, without a
 * second event. utm_* params already on the URL are carried along.
 */
export default function useGoToStart() {
  const router = useRouter();

  useEffect(() => {
    // The CTA is mounted again after Back from /start: the guard of the earlier tap must not block a new one.
    navigatingUntil = 0;
    schedulePrefetchStart((href) => router.prefetch(href));
  }, [router]);

  return useCallback(
    ({ course, element_location, element_type }: GoToStartOptions = {}) => {
      // Double tap while /start is still loading: the first push is already on its way.
      if (isStartNavigating()) return;
      navigatingUntil = Date.now() + NAVIGATION_GUARD_MS;
      const params = new URLSearchParams();
      if (typeof window !== "undefined") {
        new URLSearchParams(window.location.search).forEach((value, key) => {
          if (key.startsWith("utm_")) params.set(key, value);
        });
      }
      if (course) params.set("course", course);
      if (element_location) params.set("element_location", element_location);
      if (element_type) params.set("element_type", element_type);
      const qs = params.toString();
      router.push(qs ? `/start?${qs}` : "/start");
    },
    [router],
  );
}
