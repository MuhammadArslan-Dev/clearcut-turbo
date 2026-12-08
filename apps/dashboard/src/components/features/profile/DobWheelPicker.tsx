"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { DATE_LOCALES, localDateString } from "./profileFields";

/**
 * Wheel-style date picker (Day | Month | Year), approved design
 * docs/profile-sheets/profile-3-gender-and-dob.png. No dependency: each
 * column is a vertical scroll-snap list; the item nearest the centre line is
 * the selected one. Value in and out is a local `YYYY-MM-DD` string, always
 * inside [min, max] (the same bounds `validate()` uses), so the wheel can
 * never land on a date the server rejects.
 */

export type DobWheelPickerProps = {
  /** `YYYY-MM-DD`; blank / invalid shows `fallback`. */
  value: string;
  /** Called with the new `YYYY-MM-DD` only when the user moves a wheel. */
  onChange: (value: string) => void;
  /** Inclusive local `YYYY-MM-DD` bounds. */
  min: string;
  max: string;
  /** Shown when `value` is blank or unparseable (e.g. 1 Jan, 25 years ago). */
  fallback: string;
  /** Page language (en / hi / mr) for the month names. */
  locale: string;
  labels: { day: string; month: string; year: string };
  className?: string;
};

const ITEM_H = 44;
const VISIBLE = 3;
const PAD = ((VISIBLE - 1) / 2) * ITEM_H;

type Parts = { y: number; m: number; d: number }; // m: 1-12

const daysInMonth = (y: number, m: number) => new Date(y, m, 0).getDate();

function parse(v: string): Parts | null {
  const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? "");
  if (!r) return null;
  const p = { y: Number(r[1]), m: Number(r[2]), d: Number(r[3]) };
  const dt = new Date(p.y, p.m - 1, p.d);
  return dt.getFullYear() === p.y && dt.getMonth() === p.m - 1 && dt.getDate() === p.d ? p : null;
}

const toStr = ({ y, m, d }: Parts) => localDateString(new Date(y, m - 1, d));

/** Day clamped to the month's length (31 Mar -> Feb = 28/29), then into [min, max]. */
export function clampParts(p: Parts, min: string, max: string): Parts {
  const fixed = { ...p, d: Math.min(p.d, daysInMonth(p.y, p.m)) };
  const s = toStr(fixed);
  if (s < min) return parse(min)!;
  if (s > max) return parse(max)!;
  return fixed;
}

/** 1 Jan, `age` years before today, kept inside [min, max]. */
export function defaultDob(min: string, max: string, age = 25, now: Date = new Date()): string {
  return toStr(clampParts({ y: now.getFullYear() - age, m: 1, d: 1 }, min, max));
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function DobWheelPicker({
  value,
  onChange,
  min,
  max,
  fallback,
  locale,
  labels,
  className = "",
}: DobWheelPickerProps) {
  const current = useMemo(() => {
    const p = parse(value) ?? parse(fallback) ?? parse(max)!;
    return clampParts(p, min, max);
  }, [value, fallback, min, max]);

  const minY = Number(min.slice(0, 4));
  const maxY = Number(max.slice(0, 4));

  const monthNames = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? "en-GB", { month: "short" });
    return Array.from({ length: 12 }, (_, i) => fmt.format(new Date(2000, i, 1)));
  }, [locale]);

  const days = useMemo(
    () => Array.from({ length: daysInMonth(current.y, current.m) }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
    [current.y, current.m],
  );
  const months = useMemo(() => monthNames.map((label, i) => ({ value: i + 1, label })), [monthNames]);
  const years = useMemo(
    () => Array.from({ length: maxY - minY + 1 }, (_, i) => ({ value: minY + i, label: String(minY + i) })),
    [minY, maxY],
  );

  const set = (patch: Partial<Parts>) => {
    const next = toStr(clampParts({ ...current, ...patch }, min, max));
    if (next !== value) onChange(next);
  };

  return (
    <div className={`relative z-0 flex select-none overflow-hidden ${className}`} style={{ height: ITEM_H * VISIBLE }}>
      <WheelColumn label={labels.day} items={days} selected={current.d} onSelect={(d) => set({ d })} />
      <span aria-hidden="true" className="my-3 w-px shrink-0 bg-[var(--border-gray-subtle)]" />
      <WheelColumn label={labels.month} items={months} selected={current.m} onSelect={(m) => set({ m })} />
      <span aria-hidden="true" className="my-3 w-px shrink-0 bg-[var(--border-gray-subtle)]" />
      <WheelColumn label={labels.year} items={years} selected={current.y} onSelect={(y) => set({ y })} />
    </div>
  );
}

/* =======================
   One column
======================= */

type Item = { value: number; label: string };

/** A wheel event this big (or in line / page units) is a mouse-wheel notch: move exactly one row. */
const NOTCH_PX = 40;
/** No scroll event for this long (and no touch, and two still frames) = the column has stopped. */
const QUIET_MS = 160;
/** Longest our own smooth scroll may count as "ours" (safety net if neither scrollend nor arrival is seen). */
const OWN_SCROLL_MAX_MS = 700;

/*
 * Scroll state machine (2026-12-08, real-device fix: a fling used to commit
 * mid-momentum, then the smooth re-scroll dragged the column back a row):
 * - A value is committed from scrolling ONLY when no finger / mouse button is
 *   down AND the column has stopped: native `scrollend`, or QUIET_MS without a
 *   scroll event; either way scrollTop must then be unchanged across two
 *   animation frames, otherwise the wait is re-armed.
 * - A commit that came from scrolling never calls scrollTo: mandatory
 *   scroll-snap has already aligned the column. Only when the parent clamped
 *   the value to ANOTHER row (e.g. past the 18-years limit) is it re-aligned.
 * - Our own scrolls (taps, keys, clamping, list length changes) are ignored by
 *   the scroll handler, through a time-bounded flag that cannot get stuck.
 * - Nothing ever scrolls the column while it is being touched.
 */
function WheelColumn({
  label,
  items,
  selected,
  onSelect,
}: {
  label: string;
  items: Item[];
  selected: number;
  onSelect: (value: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const baseId = useId();
  /** A finger is on the column (touchstart..touchend/cancel). */
  const touching = useRef(false);
  /** Mouse drag in progress (desktop). */
  const drag = useRef<{ y: number; top: number } | null>(null);
  /** The user moved the column since the last commit (finger, momentum, wheel, touchpad, drag). */
  const userMoved = useRef(false);
  /** Our own scroll in flight: target + deadline. */
  const own = useRef<{ top: number; until: number } | null>(null);
  /** Scroll events before this time come from a layout change (list length), not the user. */
  const ignoreUntil = useRef(0);
  /** The last selection came from a scroll settle: the [selectedIndex] effect must not scroll. */
  const committedFromScroll = useRef(false);
  /** Row a run of mouse-wheel notches is heading to (several notches add up). */
  const wheelTarget = useRef<number | null>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const settleRaf = useRef<number | undefined>(undefined);
  /** Item under the centre line WHILE the user scrolls (visual only; the value is committed on settle). */
  const [liveIndex, setLiveIndex] = useState<number | null>(null);
  const liveRaf = useRef<number | undefined>(undefined);

  const selectedIndex = Math.max(0, items.findIndex((it) => it.value === selected));
  /** Latest committed index, updated before paint so rAF callbacks read the new one. */
  const latestIndex = useRef(selectedIndex);
  useLayoutEffect(() => {
    latestIndex.current = selectedIndex;
  });

  const clampIndex = useCallback((i: number) => Math.min(items.length - 1, Math.max(0, i)), [items.length]);

  /** Our own scroll (tap / key / clamp). Never while touched; no-op when already there or already heading there. */
  const scrollToIndex = useCallback((index: number, smooth: boolean) => {
    const el = ref.current;
    if (!el || touching.current || drag.current) return;
    const top = index * ITEM_H;
    if (Math.abs(el.scrollTop - top) < 1) return;
    if (own.current && own.current.top === top && performance.now() < own.current.until) return;
    const animate = smooth && !prefersReducedMotion();
    own.current = { top, until: performance.now() + (animate ? OWN_SCROLL_MAX_MS : 100) };
    el.scrollTo({ top, behavior: animate ? "smooth" : "auto" });
  }, []);

  /** Tap / keyboard: select, then (if the parent clamped it back to the same value) re-align. */
  const pick = useCallback(
    (v: number) => {
      committedFromScroll.current = false;
      userMoved.current = false;
      onSelect(v);
      window.requestAnimationFrame(() => scrollToIndex(latestIndex.current, true));
    },
    [onSelect, scrollToIndex],
  );

  /* Open ALREADY on the selected value: set before paint, no visible travel. */
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const top = selectedIndex * ITEM_H;
    if (Math.abs(el.scrollTop - top) < 1) return;
    ignoreUntil.current = performance.now() + 150;
    el.scrollTop = top;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* The list changed length (Day: 31 -> 28): the browser may clamp scrollTop and
     fire a scroll event that is NOT user input. Re-seat instantly, ignore it. */
  const prevLength = useRef(items.length);
  useLayoutEffect(() => {
    if (prevLength.current === items.length) return;
    prevLength.current = items.length;
    const el = ref.current;
    if (!el || touching.current || drag.current) return;
    ignoreUntil.current = performance.now() + 150;
    const top = latestIndex.current * ITEM_H;
    if (Math.abs(el.scrollTop - top) >= 1) el.scrollTop = top;
  }, [items.length]);

  /* Value changed by a tap, a key or another column's clamp: bring the column
     there. A change committed from this column's own scroll is skipped (the
     commit re-aligns only if the value was clamped to another row). */
  useEffect(() => {
    if (committedFromScroll.current || userMoved.current) return;
    scrollToIndex(selectedIndex, true);
  }, [selectedIndex, scrollToIndex]);

  /** The column has stopped: the centred item becomes the value (no scrollTo here). */
  const commit = useCallback(() => {
    const el = ref.current;
    if (!el || touching.current || drag.current) return;
    const moved = userMoved.current;
    userMoved.current = false;
    wheelTarget.current = null;
    setLiveIndex(null);
    const index = clampIndex(Math.round(el.scrollTop / ITEM_H));
    if (moved && items[index] && items[index].value !== selected) {
      committedFromScroll.current = true;
      onSelect(items[index].value);
      /* After the parent re-renders: re-align ONLY if the value was clamped to
         another row (e.g. a date past the age limit). Otherwise snap already did it. */
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => {
          committedFromScroll.current = false;
          const c = ref.current;
          if (c && !touching.current && !userMoved.current && Math.abs(c.scrollTop - latestIndex.current * ITEM_H) >= 1) {
            scrollToIndex(latestIndex.current, true);
          }
        }),
      );
    } else if (Math.abs(el.scrollTop - selectedIndex * ITEM_H) >= 1) {
      scrollToIndex(selectedIndex, true); // stopped between rows with no change: back onto the value
    }
  }, [items, selected, selectedIndex, onSelect, scrollToIndex, clampIndex]);

  /** Commit only when nothing is touching the column and it is really still. */
  const trySettle = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    if (settleRaf.current !== undefined) window.cancelAnimationFrame(settleRaf.current);
    settleRaf.current = undefined;
    const el = ref.current;
    if (!el || touching.current || drag.current) return; // touchend / pointerup re-arms
    const arm = () => {
      window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(trySettle, QUIET_MS);
    };
    if (wheelTarget.current !== null && Math.abs(el.scrollTop - wheelTarget.current * ITEM_H) >= 1) {
      arm(); // a run of wheel notches is still travelling
      return;
    }
    const t0 = el.scrollTop;
    settleRaf.current = window.requestAnimationFrame(() => {
      settleRaf.current = window.requestAnimationFrame(() => {
        settleRaf.current = undefined;
        if (touching.current || drag.current) return;
        if (Math.abs(el.scrollTop - t0) >= 1) arm(); // still moving (momentum): wait again
        else commit();
      });
    });
  }, [commit]);

  const armSettle = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(trySettle, QUIET_MS);
  }, [trySettle]);

  const showLive = useCallback(() => {
    if (liveRaf.current !== undefined) return;
    liveRaf.current = window.requestAnimationFrame(() => {
      liveRaf.current = undefined;
      const el = ref.current;
      if (!el || !userMoved.current) return;
      // During a wheel-notch animation the highlight stays on where it is heading.
      const i = wheelTarget.current ?? clampIndex(Math.round(el.scrollTop / ITEM_H));
      setLiveIndex((prev) => (prev === i ? prev : i));
    });
  }, [clampIndex]);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const t = performance.now();
    const ours = t < ignoreUntil.current || (own.current !== null && t < own.current.until);
    if (!touching.current && !drag.current && ours) {
      // Ours (tap / key / clamp / layout): done once it reaches the target.
      if (own.current && Math.abs(el.scrollTop - own.current.top) < 1) own.current = null;
      return;
    }
    own.current = null;
    userMoved.current = true;
    showLive();
    armSettle(); // fallback for browsers without `scrollend` (iOS < 17, older WebViews)
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScrollEnd = () => {
      if (userMoved.current) trySettle();
      else own.current = null; // our own scroll finished
    };
    const onTouchStart = () => {
      touching.current = true;
      own.current = null; // the finger wins over any running animation of ours
      wheelTarget.current = null;
      window.clearTimeout(settleTimer.current);
      if (settleRaf.current !== undefined) window.cancelAnimationFrame(settleRaf.current);
      settleRaf.current = undefined;
    };
    const onTouchEnd = () => {
      touching.current = false;
      // Momentum may still be running: wait for it to stop (its scroll events re-arm this).
      if (userMoved.current) armSettle();
    };
    el.addEventListener("scrollend", onScrollEnd);
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("scrollend", onScrollEnd);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [trySettle, armSettle]);

  /* Mouse wheel / touchpad. A notch (line/page units, or a big pixel delta)
     moves exactly ONE row with a smooth scroll; notches during the animation
     add up. Small continuous touchpad deltas scroll natively and snap. The
     event is only cancelled when this column can still move that way, so at
     either end the sheet body scrolls as usual. Non-passive, hence
     addEventListener (React's onWheel is passive). */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return; // pinch-zoom / sideways
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      const notch = e.deltaMode !== 0 || Math.abs(e.deltaY) >= NOTCH_PX;
      const from = wheelTarget.current ?? clampIndex(Math.round(el.scrollTop / ITEM_H));
      const canMove = dir > 0 ? from < items.length - 1 : from > 0;
      if (!canMove) return; // let the page / sheet scroll
      own.current = null;
      userMoved.current = true;
      if (!notch) {
        wheelTarget.current = null; // touchpad: native scrolling + snap, committed on settle
        return;
      }
      e.preventDefault();
      const next = clampIndex(from + dir);
      wheelTarget.current = next;
      setLiveIndex(next);
      el.scrollTo({ top: next * ITEM_H, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      armSettle();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [items.length, clampIndex, armSettle]);

  useEffect(
    () => () => {
      window.clearTimeout(settleTimer.current);
      if (settleRaf.current !== undefined) window.cancelAnimationFrame(settleRaf.current);
      if (liveRaf.current !== undefined) window.cancelAnimationFrame(liveRaf.current);
    },
    [],
  );

  /* Mouse drag on desktop (touch scrolls natively). */
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    drag.current = { y: e.clientY, top: ref.current.scrollTop };
    own.current = null;
    ref.current.style.scrollSnapType = "none";
    ref.current.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    userMoved.current = true;
    ref.current.scrollTop = drag.current.top - (e.clientY - drag.current.y);
  };
  const endDrag = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    const moved = Math.abs(e.clientY - drag.current.y) > 4;
    drag.current = null;
    ref.current.style.scrollSnapType = ""; // snap re-applies natively; the settle waits for it
    if (moved) armSettle();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, PageUp: -3, PageDown: 3 };
    let next: number | null = null;
    if (e.key in step) next = selectedIndex + step[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    if (next === null) return;
    e.preventDefault();
    const it = items[clampIndex(next)];
    if (it && it.value !== selected) pick(it.value);
  };

  const optionId = (i: number) => `${baseId}-opt-${i}`;
  /** Bold item: follows the centre live while the user scrolls, else the committed value. */
  const shownIndex = liveIndex ?? selectedIndex;

  return (
    /* overflow-hidden + an absolutely boxed listbox: the column's hit area is
       exactly the visible 3 rows, nothing spills over the footer below. */
    <div className="relative min-w-0 flex-1 overflow-hidden">
      {/* Highlight band behind the centre row. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1.5 rounded-xl bg-[var(--color-primary-bg-soft)]"
        style={{ top: PAD, height: ITEM_H }}
      />
      <div
        ref={ref}
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={optionId(selectedIndex)}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="no-scrollbar absolute inset-0 snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-bg-soft)] cursor-grab active:cursor-grabbing"
        style={{ paddingTop: PAD, paddingBottom: PAD }}
      >
        {items.map((it, i) => {
          const on = i === shownIndex;
          return (
            <div
              key={it.value}
              id={optionId(i)}
              role="option"
              aria-selected={i === selectedIndex}
              onClick={() => it.value !== selected && pick(it.value)}
              className={`flex snap-center snap-always items-center justify-center ${
                on
                  ? "heading-medium !font-bold text-[var(--color-brand-dark)]"
                  : "body-large text-surface-gray-muted"
              }`}
              style={{ height: ITEM_H }}
            >
              {it.label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
