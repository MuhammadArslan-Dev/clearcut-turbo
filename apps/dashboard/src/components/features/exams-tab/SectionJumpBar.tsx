"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Skeleton from "@clearcut/ui/skeleton";
import { bandVars, type BandKey } from "./SectionBand";

export type JumpChip = { key: BandKey; label: string; count: number };

/** After a chip tap the spy keeps the tapped chip until the smooth scroll has settled (mockup: 700 ms). */
const TAP_LOCK_MS = 700;
/** A band becomes "current" once its top is this far under the bar (mockup: bar bottom + 40px). */
const SPY_OFFSET = 40;

/** The element that scrolls the page: the dashboard's `<main class="overflow-y-auto">`, else the window (null). */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if (oy === "auto" || oy === "scroll") return p;
  }
  return null;
}

/**
 * Section jump chips (Exams tab, phase 154, Option 12): one chip per visible band with its count. Phone = sticky at
 * the top of the scroll container; desktop = a static row under the blue header. Tap = smooth scroll to the band
 * (offset by the sticky bar) + that chip turns active and scrolls into view in the row; while the user scrolls,
 * the chip of the band under the bar is highlighted (IntersectionObserver on a 1px line under the bar).
 *
 * Scrolling is done on the scroll container itself (`scrollTo`), never `scrollIntoView` (shifts overflow-hidden
 * shells, DEVELOPMENT_RULES §9) and never `scroll-margin` (not honoured the same way in every WebView).
 */
export default function SectionJumpBar({ chips, loading }: { chips: JumpChip[]; loading?: boolean }) {
  const t = useTranslations("examType");
  const barRef = useRef<HTMLDivElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const lockUntil = useRef(0);
  const [picked, setPicked] = useState<BandKey | null>(null);
  const keys = chips.map((c) => c.key);
  const keySig = keys.join(",");
  const active: BandKey | undefined = picked && keys.includes(picked) ? picked : keys[0];

  const isSticky = () => !!barRef.current && getComputedStyle(barRef.current).position === "sticky";

  // Scroll-spy: an IntersectionObserver whose root is shrunk to a 1px line under the bar. Any band crossing that
  // line (or the end-of-list sentinel coming into view) triggers one recompute with the mockup's rule:
  // the last band whose top is above the line; at the very bottom of the page, the last band.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !keySig) return;
    const root = scrollParent(bar);
    const scope = bar.parentElement ?? document;
    const bands = () => Array.from(scope.querySelectorAll<HTMLElement>("[data-band]"));
    const sentinel = scope.querySelector<HTMLElement>("[data-band-end]");

    const recompute = () => {
      if (Date.now() < lockUntil.current) return;
      const list = bands();
      if (!list.length) return;
      const rootTop = root ? root.getBoundingClientRect().top : 0;
      const line = rootTop + (isSticky() ? bar.offsetHeight : 0) + SPY_OFFSET;
      let cur = list[0].dataset.band as BandKey;
      for (const b of list) if (b.getBoundingClientRect().top <= line) cur = b.dataset.band as BandKey;
      const sc = root ?? document.scrollingElement;
      if (sc && sc.scrollTop > 0 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2) {
        cur = list[list.length - 1].dataset.band as BandKey;
      }
      setPicked(cur);
    };

    let lineIo: IntersectionObserver | null = null;
    let endIo: IntersectionObserver | null = null;
    const build = () => {
      lineIo?.disconnect();
      endIo?.disconnect();
      const h = root ? root.clientHeight : window.innerHeight;
      const line = Math.min(h - 1, (isSticky() ? bar.offsetHeight : 0) + SPY_OFFSET);
      lineIo = new IntersectionObserver(recompute, { root, rootMargin: `-${line}px 0px -${Math.max(0, h - line - 1)}px 0px` });
      bands().forEach((b) => lineIo!.observe(b));
      if (sentinel) {
        endIo = new IntersectionObserver(recompute, { root });
        endIo.observe(sentinel);
      }
    };
    build();
    const ro = new ResizeObserver(build);
    ro.observe(root ?? document.documentElement);

    // Leaving the very bottom triggers no observer (no band crosses the line, the sentinel stays in view), so the
    // "last band at the bottom" chip would stick. A cheap passive listener catches just that transition.
    const sc = root ?? document.scrollingElement;
    const atBottom = () => !!sc && sc.scrollTop > 0 && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 2;
    let wasBottom = atBottom();
    const target: HTMLElement | Window = root ?? window;
    const onScroll = () => {
      const now = atBottom();
      if (now !== wasBottom) {
        wasBottom = now;
        recompute();
      }
    };
    target.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      lineIo?.disconnect();
      endIo?.disconnect();
      ro.disconnect();
      target.removeEventListener("scroll", onScroll);
    };
  }, [keySig]);

  // Keep the active chip visible inside the (horizontally scrolling) chip row.
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector<HTMLElement>(`[data-chip="${active}"]`);
    if (!row || !chip) return;
    const pad = parseFloat(getComputedStyle(row).paddingLeft) || 16;
    row.scrollTo({ left: Math.max(0, chip.offsetLeft - pad), behavior: "smooth" });
  }, [active]);

  const jump = useCallback((key: BandKey) => {
    const bar = barRef.current;
    const target = bar?.parentElement?.querySelector<HTMLElement>(`[data-band="${key}"]`);
    if (!bar || !target) return;
    lockUntil.current = Date.now() + TAP_LOCK_MS;
    setPicked(key);
    const root = scrollParent(bar);
    // Sticky (phone): land the band right under the bar. Static (desktop): leave a little air above it.
    const offset = getComputedStyle(bar).position === "sticky" ? bar.offsetHeight - 1 : 12;
    const top = target.getBoundingClientRect().top - (root ? root.getBoundingClientRect().top : 0) - offset;
    if (root) root.scrollTo({ top: root.scrollTop + top, behavior: "smooth" });
    else window.scrollTo({ top: window.scrollY + top, behavior: "smooth" });
  }, []);

  if (!loading && chips.length === 0) return null;

  return (
    <div
      ref={barRef}
      className="sticky top-0 z-10 border-b border-gray-200 bg-white shadow-sm md:static md:border-b-0 md:bg-transparent md:shadow-none"
      data-testid="exams-jumpbar"
    >
      <div
        ref={rowRef}
        role="navigation"
        aria-label={t("jumpTo")}
        className="relative flex gap-2 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] md:gap-2.5 md:px-9 md:py-3.5 [&::-webkit-scrollbar]:hidden"
      >
        {loading && chips.length === 0
          ? Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} variant="rectangular" width={112} height={35} borderRadius="999px" className="block shrink-0" />
            ))
          : chips.map((c) => {
              const on = c.key === active;
              return (
                <button
                  key={c.key}
                  type="button"
                  data-chip={c.key}
                  aria-current={on ? "true" : undefined}
                  onClick={() => jump(c.key)}
                  style={bandVars(c.key)}
                  className={clsx(
                    "body-small flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-3 py-1.5 !font-bold transition-colors",
                    on
                      ? "border-[var(--band-edge)] bg-[var(--band-bg)] text-[var(--band-label)]"
                      : "border-gray-200 bg-white text-surface-gray-subtle",
                  )}
                >
                  <i aria-hidden="true" className="block size-2 rounded-full bg-[var(--band-edge)]" />
                  {c.label}
                  <span
                    className={clsx(
                      "body-xsmall rounded-full px-1.5 !font-bold",
                      on ? "bg-white" : "bg-[var(--background-gray-subtle)]",
                    )}
                  >
                    {c.count}
                  </span>
                </button>
              );
            })}
      </div>
    </div>
  );
}
