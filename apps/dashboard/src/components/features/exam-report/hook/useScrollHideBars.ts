"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/**
 * The footer slides down WITH the content while the user scrolls (Performance Report, user request 2026-12-12): scroll
 * 5px down and it moves 5px out of the way, scroll back up and it returns by the same amount, 1:1, no timers or
 * transitions. The header does NOT hide (user, same day): it stays, and the tab switch is sticky under it.
 *
 * Header and footer are absolute overlays over a scroll body that reserves their height with padding (CSS vars
 * `--hdr-h` / `--ftr-h`, measured with a ResizeObserver). Moving the footer therefore never changes the body's size, so
 * the browser never clamps `scrollTop` because of it (which would feed back into the offset and make it jitter near
 * the end of the list). At scrollTop 0 the footer is always fully shown.
 */
export function useScrollHideBars(active: boolean, resetKey: unknown) {
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const s = useRef({ last: 0, offF: 0, h: 0, f: 0 });

  const apply = useCallback(() => {
    const { offF } = s.current;
    if (footerRef.current) footerRef.current.style.transform = offF ? `translateY(${offF}px)` : "";
  }, []);

  // Measure the bars (and keep measuring: the language chip, wrapping text and the safe-area inset change them).
  useLayoutEffect(() => {
    if (!active) return;
    const root = rootRef.current;
    const header = headerRef.current;
    const footer = footerRef.current;
    if (!root || !header || !footer) return;
    const measure = () => {
      const st = s.current;
      st.h = header.offsetHeight;
      st.f = footer.offsetHeight;
      root.style.setProperty("--hdr-h", `${st.h}px`);
      root.style.setProperty("--ftr-h", `${st.f}px`);
      st.offF = Math.min(st.offF, st.f);
      apply();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(header);
    ro.observe(footer);
    return () => ro.disconnect();
  }, [active, apply]);

  const onScroll = useCallback(() => {
    const body = bodyRef.current;
    if (!body) return;
    const st = s.current;
    const top = Math.max(0, body.scrollTop);
    const delta = top - st.last;
    st.last = top;
    if (top <= 0) {
      st.offF = 0;
    } else {
      st.offF = Math.min(Math.max(st.offF + delta, 0), st.f);
    }
    apply();
  }, [apply]);

  // A different tab / section is a different list: start from the top with the footer shown.
  useEffect(() => {
    const body = bodyRef.current;
    if (body) body.scrollTop = 0;
    s.current.last = 0;
    s.current.offF = 0;
    apply();
  }, [resetKey, apply]);

  return { rootRef, headerRef, footerRef, bodyRef, onScroll };
}
