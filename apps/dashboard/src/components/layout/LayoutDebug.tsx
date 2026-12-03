"use client";

import { useEffect, useState } from "react";

/**
 * Diagnostic only (2026-12-03): the React Native app showed a ~12 CSS px strip of page content under every bottom
 * sheet and bottom bar, and the production app's WebView cannot be inspected. Open any dashboard URL with
 * `?ccdebug=layout` (inside the app) to show the viewport numbers in a small panel; `?ccdebug=off` hides it again.
 * Remembered for the tab in sessionStorage so it survives in-app navigation. Renders nothing otherwise.
 * Remove once the native-app bottom gap is fixed.
 */
const KEY = "cc-debug-layout";

type Numbers = Record<string, string | number | boolean>;

function measure(): Numbers {
  const probe = (css: string) => {
    const el = document.createElement("div");
    el.style.cssText = `position:fixed;left:0;width:1px;pointer-events:none;visibility:hidden;${css}`;
    document.body.appendChild(el);
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    el.remove();
    return { rect, style };
  };
  const bottom = probe("bottom:0;height:1px;padding-bottom:env(safe-area-inset-bottom,0px)");
  const dvh = probe("top:0;height:100dvh").rect.height;
  const svh = probe("top:0;height:100svh").rect.height;
  const lvh = probe("top:0;height:100lvh").rect.height;
  const vv = window.visualViewport;
  return {
    inner: window.innerHeight,
    outer: window.outerHeight,
    client: document.documentElement.clientHeight,
    vvH: vv ? Math.round(vv.height * 10) / 10 : "-",
    vvTop: vv ? Math.round(vv.offsetTop * 10) / 10 : "-",
    screen: window.screen.height,
    dpr: window.devicePixelRatio,
    envBottom: bottom.style.paddingBottom,
    safeVar: getComputedStyle(document.documentElement).getPropertyValue("--safe-area-bottom").trim() || "-",
    fixedBottom: Math.round(bottom.rect.bottom * 10) / 10,
    dvh: Math.round(dvh * 10) / 10,
    svh: Math.round(svh * 10) / 10,
    lvh: Math.round(lvh * 10) / 10,
    docH: document.documentElement.scrollHeight,
    scrollY: Math.round(window.scrollY),
    native: document.documentElement.hasAttribute("data-native-app"),
  };
}

export default function LayoutDebug() {
  const [on, setOn] = useState(false);
  const [numbers, setNumbers] = useState<Numbers | null>(null);

  useEffect(() => {
    try {
      const param = new URLSearchParams(window.location.search).get("ccdebug");
      if (param === "layout") sessionStorage.setItem(KEY, "1");
      if (param === "off") sessionStorage.removeItem(KEY);
      setOn(sessionStorage.getItem(KEY) === "1");
    } catch {
      setOn(new URLSearchParams(window.location.search).get("ccdebug") === "layout");
    }
  }, []);

  useEffect(() => {
    if (!on) return;
    const update = () => {
      const next = measure();
      setNumbers(next);
      console.info("[cc-layout]", JSON.stringify(next));
    };
    update();
    const id = window.setInterval(update, 1000);
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [on]);

  if (!on || !numbers) return null;

  return (
    <>
      {/* Red 2px line on the fixed-position bottom edge: everything below it is the gap. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[2147483647] h-[2px] bg-[var(--color-danger)]" aria-hidden="true" />
      <pre className="pointer-events-none fixed left-1 top-1 z-[2147483647] m-0 max-w-[60vw] whitespace-pre-wrap rounded bg-black/80 p-1.5 font-mono text-[10px] leading-[13px] text-white">
        {Object.entries(numbers)
          .map(([k, v]) => `${k}: ${v}`)
          .join("\n")}
      </pre>
    </>
  );
}
