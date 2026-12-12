"use client";

import type { ComponentProps } from "react";
import { addTransitionType, startTransition, useCallback, useMemo } from "react";
import { usePathname as useRawPathname } from "next/navigation";
import { markProgrammaticBack, pageTransitionTypeFor, slideKindFor, startBackSlide } from "@/lib/pageTransition";
import { Link as BaseLink, useRouter as useBaseRouter } from "./navigation-base";
import { markNavPending, useNavLoadingStore } from "@/store/navigation/useNavLoadingStore";

// Nav menus (dashboard sidebar, mobile bottom bar) mark themselves with this
// attribute: clicking an item there still starts the global top progress bar,
// but the item itself doesn't dim/spin/swap to a loader — a menu entry
// spinning in place looks wrong; the top bar is the only indicator wanted.
const NO_INDICATOR = "[data-nav-no-indicator]";

/**
 * Drop-in replacement for next-intl's Link: same props, same rendering,
 * plus marking the clicked element as navigation-pending (see
 * useNavLoadingStore) so it dims + shows a spinner + stops accepting
 * further clicks, and kicking off the global top progress bar. No call
 * site needs to change — this is exported as `Link` from `@/i18n/navigation`,
 * the same import every page already uses.
 */
export function Link({ onClick, ...props }: ComponentProps<typeof BaseLink>) {
  const start = useNavLoadingStore((s) => s.start);
  // Phase 170: a push to another page on a phone slides the new page in from the right (see lib/pageTransition.ts).
  const here = useRawPathname();
  const target = typeof props.href === "string" ? props.href : (props.href as { pathname?: string } | undefined)?.pathname;
  const isBack = !!target && slideKindFor(here ?? "", target) === "back";
  const slide = !props.replace && !isBack && target ? pageTransitionTypeFor(here ?? "", target, "forward") : null;

  return (
    <BaseLink
      {...props}
      {...(slide ? { transitionTypes: [slide] } : {})}
      onClick={(e) => {
        // The caller's handler runs first so it can `preventDefault()` (a guard) and be respected below.
        onClick?.(e);
        // Phase 169: only a plain left click that really navigates in THIS tab shows the loading feedback. A
        // ctrl/cmd/shift/alt-click or middle click opens a new tab/window, `target="_blank"` leaves the page, a
        // prevented click navigates nowhere and a click on the page's own URL is a no-op: starting the progress bar
        // and the full-screen click shield for any of those left the page blocked until the 10 s safety timeout.
        if (e.defaultPrevented) return;
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = e.currentTarget;
        if (a.target && a.target !== "_self") return;
        if (a.href === window.location.href) return;
        if (isBack && target) startBackSlide(here ?? "", target);
        if (!a.closest(NO_INDICATOR)) markNavPending(a);
        start();
      }}
    />
  );
}

/**
 * Drop-in replacement for next-intl's useRouter: same returned object,
 * except push()/replace()/back()/forward() also mark the currently-focused
 * element (clicking a button focuses it, so this is almost always the
 * element the user just clicked) as navigation-pending and start the top
 * progress bar — the same feedback Link clicks get, for the imperative
 * `router.push(...)` pattern used in onClick handlers across the app.
 *
 * back()/forward() are wrapped for the same reason push()/replace() are:
 * without this, every in-app "Back" button built on this hook (payment
 * pages, error screens, useFlowNavigation) showed no loading feedback at
 * all, unlike every forward navigation — inconsistent, not because
 * backward navigation is any faster. This only covers back/forward
 * triggered through this hook; the browser's own Back/Forward buttons fire
 * a native popstate this hook never sees, and are deliberately left alone
 * (see NavigationProgress.tsx) since a blanket popstate listener would
 * also fire for the in-app modals/drawers that push a history entry purely
 * to make hardware-back close them, which never changes the route and
 * would leave the click-shield stuck.
 */
export function useRouter(): ReturnType<typeof useBaseRouter> & {
  /** push() / replace() of the PARENT page from a back control: slides like Back (from the left). */
  pushBack: (href: string) => void;
  replaceBack: (href: string) => void;
} {
  const router = useBaseRouter();
  const start = useNavLoadingStore((s) => s.start);

  const push = useCallback<typeof router.push>(
    (...args) => {
      if (!document.activeElement?.closest(NO_INDICATOR)) markNavPending(document.activeElement);
      start();
      // Phase 170: same forward slide as a Link click, for the imperative pushes.
      const href = args[0];
      const target = typeof href === "string" ? href : (href as { pathname?: string })?.pathname;
      if (target && slideKindFor(window.location.pathname, target) === "back") {
        startBackSlide(window.location.pathname, target);
        return router.push(...args);
      }
      const slide = target ? pageTransitionTypeFor(window.location.pathname, target, "forward") : null;
      if (!slide) return router.push(...args);
      startTransition(() => {
        addTransitionType(slide);
        router.push(...args);
      });
    },
    [router, start],
  );

  const replace = useCallback<typeof router.replace>(
    (...args) => {
      if (!document.activeElement?.closest(NO_INDICATOR)) markNavPending(document.activeElement);
      start();
      return router.replace(...args);
    },
    [router, start],
  );

  const back = useCallback<typeof router.back>(
    (...args) => {
      if (!document.activeElement?.closest(NO_INDICATOR)) markNavPending(document.activeElement);
      start();
      markProgrammaticBack();
      return router.back(...args);
    },
    [router, start],
  );

  const forward = useCallback<typeof router.forward>(
    (...args) => {
      if (!document.activeElement?.closest(NO_INDICATOR)) markNavPending(document.activeElement);
      start();
      return router.forward(...args);
    },
    [router, start],
  );

  // Memoized: an inline object literal here would be a NEW reference every
  // render, and any consumer that puts the returned router in a useEffect/
  // useMemo dependency array (a common pattern) would then re-run on every
  // render of that consumer too — on components where that triggers a state
  // update, that's an infinite render loop, not just a wasted render.
  const pushBack = useCallback(
    (href: string) => {
      startBackSlide(window.location.pathname, href);
      push(href);
    },
    [push],
  );
  const replaceBack = useCallback(
    (href: string) => {
      startBackSlide(window.location.pathname, href);
      replace(href);
    },
    [replace],
  );

  return useMemo(
    () => ({ ...router, push, replace, back, forward, pushBack, replaceBack }),
    [router, push, replace, back, forward, pushBack, replaceBack],
  );
}
