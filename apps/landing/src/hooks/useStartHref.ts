"use client";

import { useEffect, useState } from "react";

export type StartHrefOptions = {
  /** Which exam/course the page represents (e.g. "htet") — /start reads `?course=`. */
  course?: string;
  /** Attribution for the 'Authentication Initiated' event, which /start fires itself from these params. */
  element_location?: string;
  element_type?: string;
};

/**
 * The target of every landing CTA that used to open the login modal: /start (locale-aware: the next-intl `Link`
 * adds /hi or /mr). /start fires 'Authentication Initiated' from `element_location` / `element_type`, so the click
 * is attributed exactly as before. `utm_*` params already on the page URL are carried along.
 *
 * Phase 169: CTAs are real `<Link href>`s (prefetched in the viewport, ctrl/cmd-click and new tab work, they work
 * before hydration) instead of `router.push` buttons. The `utm_*` values only exist in the browser, so the first
 * render (server and hydration) has the href without them and an effect adds them right after mount.
 */
export default function useStartHref({ course, element_location, element_type }: StartHrefOptions = {}): string {
  const [utm, setUtm] = useState<[string, string][]>([]);

  useEffect(() => {
    const found: [string, string][] = [];
    new URLSearchParams(window.location.search).forEach((value, key) => {
      if (key.startsWith("utm_")) found.push([key, value]);
    });
    if (found.length) setUtm(found);
  }, []);

  const params = new URLSearchParams();
  utm.forEach(([key, value]) => params.set(key, value));
  if (course) params.set("course", course);
  if (element_location) params.set("element_location", element_location);
  if (element_type) params.set("element_type", element_type);
  const qs = params.toString();
  return qs ? `/start?${qs}` : "/start";
}
