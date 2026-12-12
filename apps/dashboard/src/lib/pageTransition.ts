/**
 * Phase 170: native-style page transitions on phones. A forward navigation slides the new page in from the RIGHT, a back
 * navigation slides the previous page in from the LEFT.
 *
 * What animates (the rules live here, in one place):
 *  - phones only (the same 900px breakpoint as `useIsMobile(900)`), never with `prefers-reduced-motion`;
 *  - a push to ANOTHER pathname (drill-down: Learn -> Preparation, list -> detail, profile -> referral ...);
 *  - never `replace` (redirects, guards, post-submit swaps), never a query-only change, never the in-page layers
 *    (the Preparation topic view has its own slide) because those keep the pathname;
 *  - never lateral moves between sibling top-level tabs (Learn / Exams / Profile, or Course / Tests / Target): moving
 *    sideways between tabs must not look like going deeper.
 *  - Back / swipe-back (popstate) animates the mirror image by hand (see the back slide below), under the same rules.
 *
 * Switch it all off with PAGE_TRANSITIONS_ENABLED.
 */
export const PAGE_TRANSITIONS_ENABLED = true;

export const TYPE_FORWARD = "page-forward";

/**
 * Back is different from a push: React deliberately starts NO view transition while a popstate is being handled (the
 * browser has its own swipe-back animation), and the traversal is rendered synchronously, so a native view transition
 * would snapshot the NEW page as the "old" one. So Back is animated by hand: just before the traversal renders (the
 * Navigation API "navigate" event) the current page is cloned into a fixed overlay; once the previous page has rendered
 * (<PageTransition> calls runBackSlide in a layout effect, before paint) the overlay slides out to the right while the
 * previous page drifts in from the left, underneath. A route that never changes (cancelled / same page) drops the overlay.
 */
const ROOT_SELECTOR = "[data-page-root]";
const SLIDE_MS = 320;
const SLIDE_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
let pending: { overlay: HTMLElement; timer: number } | null = null;

export function cancelBackSlide(): void {
  if (!pending) return;
  window.clearTimeout(pending.timer);
  pending.overlay.remove();
  pending = null;
}

export function prepareBackSlide(): void {
  cancelBackSlide();
  const root = document.querySelector<HTMLElement>(ROOT_SELECTOR);
  if (!root || typeof root.animate !== "function") return;
  const clone = root.cloneNode(true) as HTMLElement;
  clone.removeAttribute("data-page-root");
  // A frozen picture of the page: no media playing, no duplicate ids / focus targets behind the real page.
  clone.querySelectorAll("video, audio, iframe").forEach((el) => el.remove());
  clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  const overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true");
  overlay.setAttribute("inert", "");
  overlay.style.cssText =
    "position:fixed;inset:0;z-index:9990;overflow:hidden;pointer-events:none;background:var(--color-background-gray-subtle);will-change:transform";
  const inner = document.createElement("div");
  inner.style.cssText = `position:absolute;left:0;width:100%;top:${-window.scrollY}px`;
  inner.appendChild(clone);
  overlay.appendChild(inner);
  document.body.appendChild(overlay);
  // Inner scroll containers keep the offset they had (the clone is laid out now, so scrollTop sticks).
  const from = root.querySelectorAll<HTMLElement>("*");
  const to = clone.querySelectorAll<HTMLElement>("*");
  for (let i = 0; i < from.length; i++) {
    const t = from[i].scrollTop;
    const l = from[i].scrollLeft;
    if ((t || l) && to[i]) {
      to[i].scrollTop = t;
      to[i].scrollLeft = l;
    }
  }
  pending = { overlay, timer: window.setTimeout(cancelBackSlide, 2500) };
}

export function runBackSlide(): void {
  if (!pending) return;
  const { overlay, timer } = pending;
  pending = null;
  window.clearTimeout(timer);
  const root = document.querySelector<HTMLElement>(ROOT_SELECTOR);
  const done = () => overlay.remove();
  const out = overlay.animate([{ transform: "translateX(0)" }, { transform: "translateX(100%)" }], {
    duration: SLIDE_MS,
    easing: SLIDE_EASE,
    fill: "forwards",
  });
  out.finished.then(done, done);
  root?.animate(
    [
      { transform: "translateX(-28%)", filter: "brightness(0.9)" },
      { transform: "translateX(0)", filter: "brightness(1)" },
    ],
    { duration: SLIDE_MS, easing: SLIDE_EASE },
  );
}

/**
 * Is this move a push-style navigation that really means "back"? Going to the dashboard hub from a deeper page (the
 * header "<" arrows of Preparation / Tests / Downloads are links to /dashboard) must slide like Back, not like going deeper.
 */
export function slideKindFor(fromPath: string, toPath: string): "forward" | "back" {
  return barePath(toPath) === "/dashboard" && barePath(fromPath) !== "/dashboard" ? "back" : "forward";
}

/**
 * Browsers without the Navigation API (iOS before 26.2, older WebViews) only tell us about a Back through popstate. An
 * in-app back control marks itself here so that, on iOS, we can tell it from the edge swipe (which has its own native
 * animation and must not be animated twice).
 */
let programmaticBackAt = 0;
export function markProgrammaticBack(): void {
  programmaticBackAt = Date.now();
}
export function wasProgrammaticBack(): boolean {
  return Date.now() - programmaticBackAt < 1500;
}

let renderedPath = "";
/** <PageTransition> reports the route that is on screen (the "from" of the next popstate). */
export function setRenderedPath(path: string): void {
  renderedPath = path;
}

let popstateInstalled = false;
/**
 * Fallback for browsers without the Navigation API: snapshot the page on popstate. It must be installed BEFORE Next's own
 * popstate listener (that one renders the previous page synchronously), so it is called from instrumentation-client.ts,
 * which runs before hydration; a listener added from a component effect came too late (Suspense hydrates it after the
 * router). Capture phase, direction unknown (every traversal to another page counts as Back). On iOS the edge swipe animates
 * itself: only an in-app back control (markProgrammaticBack) is animated there.
 */
export function installPopstateSlideFallback(): void {
  if (typeof window === "undefined" || popstateInstalled) return;
  if ((window as unknown as { navigation?: unknown }).navigation) return;
  popstateInstalled = true;
  renderedPath = window.location.pathname;
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent);
  window.addEventListener(
    "popstate",
    () => {
      if (isIOS && !wasProgrammaticBack()) {
        cancelBackSlide();
        return;
      }
      if (pageTransitionTypeFor(renderedPath, window.location.pathname, "back")) prepareBackSlide();
      else cancelBackSlide();
    },
    true,
  );
}

/** Call right before a back-style navigation that is not a history traversal (replace / push of the parent page). */
export function startBackSlide(fromPath: string, toPath: string): void {
  if (pageTransitionTypeFor(fromPath, toPath, "back")) prepareBackSlide();
}

/** Locale prefix off (`/hi/dashboard` -> `/dashboard`), trailing slash off, query / hash off. */
export function barePath(href: string): string {
  let p = href.split(/[?#]/)[0] || "/";
  p = p.replace(/^\/(hi|mr)(?=\/|$)/, "") || "/";
  if (p.length > 1) p = p.replace(/\/+$/, "");
  return p;
}

const DASH_TABS = new Set(["/dashboard", "/dashboard/my-courses", "/dashboard/profile"]);
const COURSE_TAB = /^\/(preparation|target|test-series)\/[^/]+$/;

function sectionOf(path: string): string | null {
  if (DASH_TABS.has(path)) return "dash-tabs";
  if (COURSE_TAB.test(path)) return "course-tabs";
  return null;
}

/** True for a move between two sibling tabs of the same bar (no depth, no slide). */
export function isLateral(fromPath: string, toPath: string): boolean {
  const a = sectionOf(fromPath);
  return a !== null && a === sectionOf(toPath);
}

export function isPhoneViewport(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 899px)").matches;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The transition type for a navigation, or null when it must not animate. `from` / `to` are any href or pathname
 * (query and locale prefix are ignored).
 */
export function pageTransitionTypeFor(from: string, to: string, kind: "forward" | "back"): string | null {
  if (!PAGE_TRANSITIONS_ENABLED || !isPhoneViewport() || prefersReducedMotion()) return null;
  const a = barePath(from);
  const b = barePath(to);
  if (a === b || isLateral(a, b)) return null;
  return kind === "forward" ? TYPE_FORWARD : "page-back";
}
