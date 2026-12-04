"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

/** The element that scrolls the page: the dashboard's `<main class="overflow-y-auto">`, else the window (null). */
export function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if (oy === "auto" || oy === "scroll") return p;
  }
  return null;
}

/**
 * Smooth-scroll the page so `target` lands just under the sticky state filter (`[data-sticky-filter]` inside
 * `scope`). Scrolls the container itself (`scrollTo`), never `scrollIntoView` (shifts overflow-hidden shells,
 * DEVELOPMENT_RULES §9) and never `scroll-margin` (not honoured the same way in every WebView).
 */
export function scrollUnderStickyFilter(scope: HTMLElement, target: HTMLElement) {
  const sticky = scope.querySelector<HTMLElement>("[data-sticky-filter]");
  const root = scrollParent(target);
  const offset = sticky ? sticky.offsetHeight - 1 : 12;
  const top = target.getBoundingClientRect().top - (root ? root.getBoundingClientRect().top : 0) - offset;
  if (root) root.scrollTo({ top: root.scrollTop + top, behavior: "smooth" });
  else window.scrollTo({ top: window.scrollY + top, behavior: "smooth" });
}

/**
 * The ONE sticky block of the Exams tab: phase 154b (state filter) + 154c (section jump chips on top, state chips
 * below; the children bring their own padding). Frozen at the top of the scrolling `<main>`. Plain CSS `position: sticky`
 * (no `fixed`, works in the RN WebView); no layout change when it sticks, only the look: phones are always white
 * with the bottom shadow (the search box above is white too); desktop sits on the page colour under the rounded
 * blue header and turns white with the shadow only once stuck (`data-stuck`). On desktop it bleeds over `main`'s
 * 12px side padding (`-mx-3 px-3`) and sits at `-top-3`: Chrome offsets a sticky child by the scroll container's
 * padding (`md:pt-3`), so `top: 0` would leave a 12px strip above it where cards show through.
 * Must stay a direct child of the tab root (not inside a `space-y-*` column).
 */
export default function StickyStateFilter({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = scrollParent(el);
    const target: HTMLElement | Window = root ?? window;
    let last = false;
    const check = () => {
      const rootTop = root ? root.getBoundingClientRect().top : 0;
      const scrolled = root ? root.scrollTop > 0 : window.scrollY > 0;
      const now = scrolled && el.getBoundingClientRect().top <= rootTop + 1;
      if (now !== last) {
        last = now;
        setStuck(now);
      }
    };
    check();
    target.addEventListener("scroll", check, { passive: true });
    return () => target.removeEventListener("scroll", check);
  }, []);

  return (
    <div
      ref={ref}
      data-sticky-filter=""
      data-stuck={stuck ? "true" : "false"}
      data-testid="exams-state-filter"
      className={clsx(
        "sticky top-0 z-10 bg-white shadow-sm md:-top-3 md:-mx-3 md:px-3 md:transition-shadow",
        stuck ? "md:bg-white md:shadow-sm" : "md:bg-transparent md:shadow-none",
      )}
    >
      {children}
    </div>
  );
}
