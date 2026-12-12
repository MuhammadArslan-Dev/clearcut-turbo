"use client";

import { useEffect, useRef } from "react";
import { cancelBackSlide, pageTransitionTypeFor, prepareBackSlide } from "@/lib/pageTransition";
import { usePathname } from "@/i18n/navigation";
import { usePathname as useRawPathname, useSearchParams } from "next/navigation";
import { useNavLoadingStore, clearNavPending } from "@/store/navigation/useNavLoadingStore";

const BACK_BAR_ID = "nav-back-bar";
const BACK_BAR_CLASS =
  "pointer-events-none fixed inset-x-0 top-0 z-[9998] h-[3px] overflow-hidden bg-[var(--color-brand)]/15";
const BACK_BAR_INNER = "h-full w-1/3 animate-[nav-progress_1.1s_ease-in-out_infinite] bg-[var(--color-brand)]";

/**
 * The Back / Forward bar is plain DOM on purpose. A popstate starts Next's own navigation transition, and a React state
 * update made in the same tick (the store's isPending) was rendered over and over but never committed while that
 * transition was suspended on a slow network, so the bar never appeared (measured 2026-12-12: ~2 s of nothing).
 * No click-shield here: the old page stays usable until the new one arrives.
 */
function showBackBar() {
  if (document.getElementById(BACK_BAR_ID)) return;
  const bar = document.createElement("div");
  bar.id = BACK_BAR_ID;
  bar.className = BACK_BAR_CLASS;
  bar.setAttribute("aria-hidden", "true");
  const inner = document.createElement("div");
  inner.className = BACK_BAR_INNER;
  bar.appendChild(inner);
  document.body.appendChild(bar);
}

function hideBackBar() {
  document.getElementById(BACK_BAR_ID)?.remove();
}

/**
 * Mounted once at the app root (see the locale layout). Two pieces:
 *   1. A thin top progress bar — the "always get immediate visual feedback"
 *      signal, independent of which element was clicked.
 *   2. A transparent full-viewport click-shield — swallows further clicks
 *      while a navigation is in flight, so a second click (on this or any
 *      other link) can't fire a duplicate/overlapping navigation.
 * Both are driven by useNavLoadingStore, set by the wrapped Link/useRouter
 * in i18n/navigation.ts. This effect is what actually clears that state:
 * once the pathname OR the search params change, the navigation is done.
 */
export default function NavigationProgress() {
  const isPending = useNavLoadingStore((s) => s.isPending);
  const clear = useNavLoadingStore((s) => s.clear);
  const pathname = usePathname();
  // A same-path router.replace()/push() (e.g. useFlowNavigation's goUp/
  // replace, or any query-param-only update made through the wrapped
  // router) never changes `pathname` — without this, isPending would only
  // ever clear via the 10s safety timeout below for every one of those,
  // freezing the click-shield for up to 10s after an already-finished
  // navigation.
  const searchParams = useSearchParams();

  useEffect(() => {
    clear();
    clearNavPending();
    hideBackBar();
  }, [pathname, searchParams, clear]);

  // Browser / swipe / hardware Back and Forward (phase 169 follow-up, user 2026-12-12): on a slow network the page
  // stayed as it was for seconds and nothing told the user the Back had registered. A popstate that lands on a
  // DIFFERENT route (pathname) now shows the same top bar. Same-route popstates (the in-page layers that modals and
  // the mobile topic view push into the history) never start it, so the click-shield cannot get stuck on them, which is
  // why this listener was left out originally. The existing pathname-change effect above clears it when the page arrives.
  const renderedPath = useRawPathname();
  const renderedPathRef = useRef(renderedPath);
  useEffect(() => {
    renderedPathRef.current = renderedPath;
  }, [renderedPath]);
  useEffect(() => {
    let safety: ReturnType<typeof setTimeout> | null = null;
    const onPopState = () => {
      if (window.location.pathname === renderedPathRef.current) return;
      showBackBar();
      // A Back that never arrives (cancelled / failed request) must not leave the bar running forever.
      if (safety) clearTimeout(safety);
      safety = setTimeout(hideBackBar, 10000);
    };
    // Phase 170: React starts no view transition for Back (popstate), so the back slide is done by hand (see
    // lib/pageTransition.ts). The Navigation API's "navigate" event fires before the traversal renders and says the
    // direction, which is the moment to snapshot the current page. Browsers without it simply do not slide on Back.
    type NavApi = {
      currentEntry?: { index: number };
      addEventListener: (t: "navigate", l: (e: { navigationType: string; destination: { url: string; index: number } }) => void) => void;
      removeEventListener: (t: "navigate", l: (e: never) => void) => void;
    };
    const nav = (window as unknown as { navigation?: NavApi }).navigation;
    const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent);
    const onNavigate = (e: { navigationType: string; userInitiated?: boolean; destination: { url: string; index: number } }) => {
      if (e.navigationType !== "traverse") return;
      // iOS draws its own page-snapshot animation for the edge swipe / back button: do not animate twice.
      if (e.userInitiated && isIOS) {
        cancelBackSlide();
        return;
      }
      const kind = e.destination.index < (nav?.currentEntry?.index ?? 0) ? "back" : "forward";
      const to = new URL(e.destination.url).pathname;
      if (kind === "back" && pageTransitionTypeFor(renderedPathRef.current ?? "", to, "back")) prepareBackSlide();
      else cancelBackSlide();
    };
    nav?.addEventListener("navigate", onNavigate);
    window.addEventListener("popstate", onPopState);
    return () => {
      nav?.removeEventListener("navigate", onNavigate as never);
      window.removeEventListener("popstate", onPopState);
      if (safety) clearTimeout(safety);
      hideBackBar();
    };
  }, []);

  // Safety net: a navigation that never changes the pathname or search
  // params (a cancelled/failed request that silently stays put) would
  // otherwise leave the click-shield below up forever and freeze the whole
  // page. Same 10s guard markNavPending() already applies to the clicked
  // element.
  useEffect(() => {
    if (!isPending) return;
    const t = setTimeout(() => {
      clear();
      clearNavPending();
    }, 10000);
    return () => clearTimeout(t);
  }, [isPending, clear]);

  // Second safety net, specifically for a navigation that fails outright
  // (a thrown render error, a rejected data fetch) rather than just hanging
  // — don't make the user wait out the full 10s timeout above for a
  // navigation that very visibly already went wrong. Only attached while a
  // navigation is actually in flight, so it can't swallow unrelated errors
  // the rest of the app already reports to Sentry.
  useEffect(() => {
    if (!isPending) return;
    const handleNavError = () => {
      clear();
      clearNavPending();
    };
    window.addEventListener("error", handleNavError);
    window.addEventListener("unhandledrejection", handleNavError);
    return () => {
      window.removeEventListener("error", handleNavError);
      window.removeEventListener("unhandledrejection", handleNavError);
    };
  }, [isPending, clear]);

  if (!isPending) return null;

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[9998] h-[3px] overflow-hidden bg-[var(--color-brand)]/15">
        <div className="h-full w-1/3 animate-[nav-progress_1.1s_ease-in-out_infinite] bg-[var(--color-brand)]" />
      </div>
      {/* No onClick — an inert layer just absorbing pointer events. */}
      <div className="fixed inset-0 z-[9997] cursor-wait" aria-hidden />
    </>
  );
}
