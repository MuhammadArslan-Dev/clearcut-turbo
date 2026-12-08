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
  /** True while the user scrolls / drags / wheels; the column then must not be re-positioned under them. */
  const userScrolling = useRef(false);
  /** Scroll events caused by our own scrollTo are not user input. */
  const programmatic = useRef(false);
  const settleTimer = useRef<number | undefined>(undefined);
  const drag = useRef<{ y: number; top: number } | null>(null);
  /** Where our own smooth scroll is heading, so a second call for the same spot doesn't restart it. */
  const targetTop = useRef<number | null>(null);
  /** Row a run of mouse-wheel notches is heading to (several notches add up). */
  const wheelTarget = useRef<number | null>(null);
  /** Item under the centre line WHILE the user scrolls (visual only; the value is committed on settle). */
  const [liveIndex, setLiveIndex] = useState<number | null>(null);
  const liveRaf = useRef<number | undefined>(undefined);

  const selectedIndex = Math.max(0, items.findIndex((it) => it.value === selected));
  /** Latest index, for re-aligning after a pick that was clamped back to the same value. */
  const latestIndex = useRef(selectedIndex);
  useEffect(() => {
    latestIndex.current = selectedIndex;
  });

  const clampIndex = useCallback((i: number) => Math.min(items.length - 1, Math.max(0, i)), [items.length]);

  const scrollToIndex = useCallback((index: number, smooth: boolean) => {
    const el = ref.current;
    if (!el) return;
    const top = index * ITEM_H;
    if (Math.abs(el.scrollTop - top) < 1 || targetTop.current === top) return;
    targetTop.current = top;
    programmatic.current = true;
    el.scrollTo({ top, behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto" });
  }, []);

  /** Select, then make sure the column sits on the (possibly clamped) result. */
  const pick = useCallback(
    (v: number) => {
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
    if (Math.abs(el.scrollTop - top) < 1) return; // no scroll event would clear the flag
    programmatic.current = true;
    el.scrollTop = top;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Keep the wheel on the selected item after taps, keys and clamping (no-op when already there). */
  useEffect(() => {
    if (!userScrolling.current) scrollToIndex(selectedIndex, true);
  }, [selectedIndex, items.length, scrollToIndex]);

  /** Scroll stopped: the item nearest the centre line becomes the value. */
  const settle = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    const el = ref.current;
    if (!el || drag.current) return;
    /* A wheel run still travelling (a notch arrived mid-animation): wait for it. */
    if (wheelTarget.current !== null && Math.abs(el.scrollTop - wheelTarget.current * ITEM_H) > 1) {
      settleTimer.current = window.setTimeout(settle, 120);
      return;
    }
    const wasUser = userScrolling.current;
    userScrolling.current = false;
    programmatic.current = false;
    targetTop.current = null;
    wheelTarget.current = null;
    setLiveIndex(null);
    const index = clampIndex(Math.round(el.scrollTop / ITEM_H));
    if (wasUser && items[index] && items[index].value !== selected) {
      pick(items[index].value);
    } else {
      scrollToIndex(selectedIndex, true); // no-op when within 1px: no second correction
    }
  }, [items, selected, selectedIndex, pick, scrollToIndex, clampIndex]);

  /** Finger input wins over a running programmatic animation. */
  const markUser = () => {
    programmatic.current = false;
    targetTop.current = null;
    userScrolling.current = true;
  };

  const showLive = useCallback(() => {
    if (liveRaf.current !== undefined) return;
    liveRaf.current = window.requestAnimationFrame(() => {
      liveRaf.current = undefined;
      const el = ref.current;
      if (!el || !userScrolling.current) return;
      // During a wheel-notch animation the highlight stays on where it is heading.
      const i = wheelTarget.current ?? clampIndex(Math.round(el.scrollTop / ITEM_H));
      setLiveIndex((prev) => (prev === i ? prev : i));
    });
  }, [clampIndex]);

  const onScroll = () => {
    if (!programmatic.current) {
      userScrolling.current = true;
      /* Live highlight: at most one update per frame, and React state only
         changes when the centred item changes (no re-render storm). */
      showLive();
    }
    window.clearTimeout(settleTimer.current);
    // Fallback for browsers without `scrollend` (older Safari / WebViews).
    settleTimer.current = window.setTimeout(settle, 120);
  };

  useEffect(() => {
    const el = ref.current;
    if (!el || !("onscrollend" in window)) return;
    el.addEventListener("scrollend", settle);
    return () => el.removeEventListener("scrollend", settle);
  }, [settle]);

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
      const notch = e.deltaMode !== 0 || Math.abs(e.deltaY) >= NOTCH_PX;
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      const from = wheelTarget.current ?? clampIndex(Math.round(el.scrollTop / ITEM_H));
      const canMove = dir > 0 ? from < items.length - 1 : from > 0;
      if (!canMove) return; // let the page / sheet scroll
      programmatic.current = false;
      targetTop.current = null;
      userScrolling.current = true;
      if (!notch) {
        // Touchpad: native scrolling + scroll-snap, committed on settle.
        wheelTarget.current = null;
        return;
      }
      e.preventDefault();
      const next = clampIndex(from + dir);
      wheelTarget.current = next;
      setLiveIndex(next);
      el.scrollTo({ top: next * ITEM_H, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      window.clearTimeout(settleTimer.current);
      settleTimer.current = window.setTimeout(settle, 160);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [items.length, clampIndex, settle]);

  useEffect(
    () => () => {
      window.clearTimeout(settleTimer.current);
      if (liveRaf.current !== undefined) window.cancelAnimationFrame(liveRaf.current);
    },
    [],
  );

  /* Mouse drag on desktop (touch scrolls natively). */
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    drag.current = { y: e.clientY, top: ref.current.scrollTop };
    ref.current.style.scrollSnapType = "none";
    ref.current.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    userScrolling.current = true;
    programmatic.current = false;
    ref.current.scrollTop = drag.current.top - (e.clientY - drag.current.y);
  };
  const endDrag = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    const moved = Math.abs(e.clientY - drag.current.y) > 4;
    drag.current = null;
    ref.current.style.scrollSnapType = "";
    if (moved) settle();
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
        onTouchMove={markUser}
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
              className={`flex snap-center items-center justify-center ${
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
