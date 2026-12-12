# Phase 170 — Mobile page slide (forward from the right, back from the left)

**Status:** built and measured in the dev server; branch `feat/mobile-page-slide`, not merged.
**Scope:** `apps/dashboard` only (the logged-in product), phones only (<900px), never with `prefers-reduced-motion`.

## What the user sees
- Opening a deeper page (Learn -> Preparation, list -> detail, profile -> referral ...): the new page slides in from the **right**; the old one drifts left and dims.
- Back (header back, browser back, swipe, hardware back): the leaving page slides out to the **right**, the previous page drifts back in from the **left**.
- Not animated: desktop/tablet, sibling top-level tabs (Learn / Exams / Profile, Course / Tests / Target: sideways moves must not look like "going deeper"), `replace` (redirects, guards), query-only changes and in-page layers (the Preparation topic view has its own slide, phase 169 follow-up).

## How it works (and why two mechanisms)
- **Forward** = React `<ViewTransition>` (`components/layout/PageTransition.tsx`, wraps the whole app in the locale layout). The dashboard `Link` and `useRouter().push` wrappers (`i18n/navigation-loading.tsx`) add the `page-forward` transition type when `lib/pageTransition.ts` says the move should slide. CSS in `styles/globals.css` (`.page-forward`). Needs `experimental.viewTransition: true` in `next.config.ts` (and the canary type reference `src/react-canary.d.ts`).
- **Back** = by hand. React deliberately starts NO view transition while a popstate is handled, and Next renders the traversal synchronously, so a native transition would snapshot the new page as the "old" one (verified: zero `startViewTransition` calls on Back even with `update="auto"`). Instead `NavigationProgress` listens to the Navigation API `navigate` event (fires before the render, knows back vs forward), clones the current page into a fixed overlay (`prepareBackSlide`), and `PageTransition`'s layout effect runs `runBackSlide` once the previous page has rendered (before paint). Browsers without the Navigation API just do not slide on Back. A back that never renders drops the overlay after 2.5 s.
- Rules live in one place: `lib/pageTransition.ts` (`PAGE_TRANSITIONS_ENABLED` is the kill switch).

## Measured (390x844, dev server)
- Forward: one `startViewTransition` with type `page-forward`; `::view-transition-new` runs `page-in-right`, `old` runs `page-out-left`, 320 ms.
- Back: overlay translateX 0 -> 390px while the page goes -109 -> 0; overlay removed, nothing left behind; no page errors.
- Desktop (1280px): no view transition, no overlay, forward and back. `/hi/...`: same as English. Learn -> My courses (sibling tab): no transition, back too.

## Gotcha found while building
Next's dev server served stale CSS after `globals.css` changed (new rules missing from the served chunk, Tailwind CLI emitted them fine). Stopping the server and deleting `apps/dashboard/.next/dev` fixed it; not a code problem.

## Not verified
- Real-device feel (60 fps, iOS Safari / WebView in the React Native app: hardware back is `history.back()`, should behave like browser back but untested).
- Back to a page that needs a network fetch (cache miss): overlay stays until the route renders (max 2.5 s), not exercised.
- Pages with inner scroll positions or canvases: the clone copies scroll offsets, but canvas/iframe/video content is not cloned.
