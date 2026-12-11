# Phase 169 — Real `<Link>` instead of `router.push` for plain navigation (landing, blog, dashboard)

**Tickets:** (new, from user 2026-12-11)
**Repos:** CM (apps/landing, apps/blog, apps/dashboard, packages/ui)
**Branch:** `feat/link-instead-of-router-push` — not committed, not pushed
**Created / start date:** 2026-12-11
**Status:** In Progress — user approved 2026-12-11 with the 4 recommended answers; step 0 + landing done and verified, dashboard batches 3a–3h still to do

> No implementation before the plan is reviewed by the user (DEVELOPMENT_RULES / feedback: phase doc first).

---

## 1. Problem / objective
A CTA tap that is only a navigation is implemented as a `<button onClick={() => router.push(...)}>`. On slow networks the tap does nothing until JS is hydrated, the route is not prefetched, ctrl/cmd-click and "open in new tab" do not work, and crawlers see no link. Measured on live landing (Slow 3G, 2026-12-11): tap → `/start` input ≈ 2.8 s with no feedback; with `/start` prefetched ≈ 0.5 s (phase 168 follow-up, already on main for the landing CTA only). A real `<Link>` fixes this class of problem everywhere the click does nothing but navigate.

## 2. Scope
- **In:** every call site whose click only navigates to a URL known at render time (audit verdict CONVERT): landing 5 code sites (covering 9 CTA mounts), blog 1–3, dashboard ~50 sites (23 in app/components + 28 in features).
- **Out (explicitly KEEP):** navigation that is the RESULT of something: after API/mutation/payment/login, `useEffect` guards, timers, token hand-offs, `router.back()`/`flow.goUp` history logic, query-state setters (`useQueryParams`), cross-origin hard redirects, intentional hard reloads, the exam/test attempt screens, `window.open` for PDFs/blobs. Blog's deliberate plain `<a>` and `prefetch={false}` (documented: each RSC prefetch ≈ 184 KB). Dead code (`* copy.*`, unused components) is not converted (list in §6).

## 3. Implementation plan
Audit facts that shape the plan (verified in code):
- `packages/ui` `Button asChild` is broken (Button always renders several children; Radix `Slot` needs one) → **do not use `asChild`**; use `<Link className={buttonVariants({...})}>` (as `page-not-found.tsx` already does).
- Dashboard's `Link` (`src/i18n/navigation-loading.tsx`) runs `markNavPending` + `start()` on EVERY click, including ctrl/cmd/shift-click, middle click, `target=_blank`, `defaultPrevented`, same-URL → starts the full-screen click shield (up to 10 s). Must be fixed BEFORE converting anything.
- Landing has no `LocaleLink` (CLAUDE.md is wrong); use `Link` from `@/i18n/navigation`.
- A Link cannot be `disabled`/`loading`: keep a spinner via `onClick` state, render a plain element for disabled/locked-none states.
- `trackEvent` (dashboard) is synchronous → the `await trackEvent(...)` before `push` is a no-op; in a Link it goes in `onClick` (runs first, then navigation).
- `flow.push` (dashboard daily tests) records `pendingIntent`; a Link must call a small `markFlowIntent(to)` in `onClick` or `goUp` changes behaviour.

Steps:
- [ ] **0. Foundations** (each is a prerequisite for later steps)
  - [x] 0.1 Dashboard `navigation-loading.tsx` `Link`: skip pending/progress for modifier/middle/`target=_blank`/`defaultPrevented`/same-URL clicks.
  - [x] 0.2 `href` support on dashboard `MainButton` and `ShimmerButton` (render the locale `Link` with the same classes; 49 files use them, no behaviour change when `href` is absent).
  - [~] 0.3 One `paymentHref(source, course, extra)` builder (the `/payment/initiated?...` URL is duplicated in ~8 places) reused by `handleOpenPaywall`/`openCreditsCheckout`.
  - [ ] 0.4 `markFlowIntent(to)` export from `useFlowNavigation`.
- [x] **1. Landing** — `ContinueFreeButton` default path → `Link` (href `/start?course&element_location&element_type`, `utm_*` appended in `onClick` because they are only known in the browser; keep the `going` spinner), which converts Header, MobileMenu, FloatingButton, HeroActions, HowItWork, CourseCard, PricingCard, ReviewMainCard, course-marketing bar at once. `GuaranteeBadge` ×2 (`div onClick` → Link), `RotatingBadge` pill (`button` → Link). Remove the idle `router.prefetch("/start")` from `useGoToStart` once Link prefetches by itself. Fix nested `<Link><Button>` in `CourseCard.tsx:59` and `CourseLogoCarousalData.tsx:87`.
- [x] **2. Blog** (done: `GroupFilterList` options are plain `<a href>` when the chapter page links exist, closing the panel on click; typecheck only, NOT browser-verified; the deliberate plain `<a>` / `prefetch={false}` elsewhere in blog untouched) — only if approved (see Decision log): chapter filter `selectGroup` → plain `<a href>` (not Link, per the documented slow-net test); `exam-levels-section` leaf items.
- [ ] **3. Dashboard**, in batches, each batch verified before the next:
  - [x] 3a Learn (done + browser-verified 2026-12-11; hidden/legacy cards NOT converted: ExamModeCard, TodaysPlanCard, AajKaPlanCard, StrengthsCard, FreeVsFullCard are off by flags or in the dead layout branch): `useOpenGoal` (feeds ExamMode ×2, PriorityPlan, TodaysPlan) + `TodayGoalsCard`, `AajKaPlanCard`, `StrengthsCard`, `TopicGoalsRow`, `ExamModeCard`/`Switcher` revise CTA, `FreeVsFullCard`, `PlanTicketCard`.
  - [x] 3b My Courses (done + browser-verified 2026-12-11: Continue / Resume / Exams tab Continue / Add Exam links, ctrl-click = new tab with the button not stuck; `MainButton.onClick` now gets `samePage`; props `continueHref`/`unlockHref`/`statusHref` added next to the old click props; NOT verified: the Buy/Renew and "Trial Ended" pill links, the account has no such course state): `MyCoursesWrapTwo` ×6 + `MyCourseCard`/`CourseSlideCard` props `*Click` → `*Href`; `ExamsTab`; `ResumeBar`.
  - [x] 3c Payment/paywall (done 2026-12-11; browser-verified: payment/failed page retry/pay-once/WhatsApp help as links + ctrl-click, Subscriptions "View Course" link; NOT verified: the lock-screen CTAs (credits + plain), payment-failed-warning and payment-success modals, floating Unlock widget, Subscriptions Renew link — they need a locked/expired/trial account state; the credits CTA keeps its URL via `creditsCheckoutHref`, `openCreditsCheckout` is now unused): `PaywallFloatingWidget`, `LockedContentModal` (credits + plain), `payment-failed-warning-modal`, `payment/failed` retry (plan branch), `SubscriptionWrap` Renew/View course, `payment-success-modal`.
  - [x] 3d Widgets (done; DailyTestWidget + DailyTestDoneCard + NextMilestone + quick-revision + TodayGoals as links; browser-verified: daily-test widget link + ctrl-click, quick-revision link; NextMilestone/TodayGoals not on screen for this account): `DailyTestWidget`, `NextMilestone`, `quick-revision`, `TodayGoals` (Link when `stage_id` set, setup-sheet button otherwise).
  - [x] 3e Daily tests (done + browser-verified: list rows / today card / detail page links; Back (flow.goUp) still POPS after a link navigation thanks to the new `flow.markIntent`; new `daily-tests/ActionButton.tsx`): list/detail (`flow.push` → Link + `markFlowIntent`); `DailyTest*Card` props `onX` → `href`.
  - [x] 3f Small (done: `download-content/Topbar`, `PreparationShell` practice-test Take (now locale-aware), `PracticeTestPromptSheet` takeHref/skipHref (buy-single-course modal too), `CourseContentCard` mainButton href for section-notes. NOT converted on purpose: referral tile in the settings menu (one tile of a tab/modal menu) and `ContactUsModal` tel:/wa.me (the RN WebView handling of anchors vs window.open is unverified). Not browser-verified: practice-test sheet, notes Start Learning, download-content Topbar): `download-content/Topbar`, `PreparationShell.takePracticeTest` (also fixes the lost `/hi`,`/mr` prefix), `section-notes` Start Learning, referral tile in settings menu, `ContactUsModal` tel/wa.me as `<a>`, `payment/failed` WhatsApp help as `<a>`.
  - [x] 3g Locale bug (done: `paper-page.tsx` now uses the locale-aware router; `PreparationShell` import removed with its link; unused `useRouter` import removed from `testListPage`): `paper-page.tsx` uses `useRouter` from `next/navigation` (drops `/hi`,`/mr` on paywall push) → locale router.
  - [x] 3h Clean nesting (done: `dasbboard/Sidebar` nav item = div + Link onClick (was button > Link), `preparation/Topbar` and `testSeries/Topbar` back = Button asChild + Link; not browser-verified): `dasbboard/Sidebar.tsx:52` (`Link` inside `button onClick`), `preparation/Topbar.tsx:53` and `testSeries/Topbar.tsx:53` (`Link` around `Button`).

## 4. Progress / completed changes
- 2026-12-11: audit done by 3 read-only agents (landing+blog; dashboard `components/features`; rest of dashboard). Two key claims re-verified by hand (`Button asChild` broken; wrapped `Link` modifier-click gap). No code changed yet.

- 2026-12-11 (impl): `packages/ui/src/button.tsx` — `asChild` fixed with Radix `Slot.Slottable` (nothing used it before; non-asChild output unchanged). Dashboard: `navigation-loading.tsx` Link skips pending/progress for modifier/middle/target/defaultPrevented/same-URL clicks; `MainButton` + `ShimmerButton` got `href`; `useLinkPrefetch()` (decision 2: off on Save-Data/≤3G); `paywallHref()` builder (+ `PaywallFloatingWidget` button is a Link). Landing: `useStartHref` (replaces `useGoToStart`, deleted, incl. my idle-prefetch), `ContinueFreeButton` default path = Link, `GuaranteeBadge` ×2, `RotatingBadge` pill, `CourseCard` + `CourseLogoCarousalData` nested button-in-link fixed. Verified on a local landing production build: 7 `/start` links on the home page, utm carried, ctrl-click opens a new tab, dblclick = 1 navigation, `/hi` prefix kept, no console errors, no button-in-link.
- 2026-12-11: payment design A/B (flag `dash_all_payment_design_202612`) switched OFF in GrowthBook production (separate request, revision v4).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-11 | 🛑 Blog: leave its deliberate plain `<a>`/`prefetch={false}` alone and convert only chapter filter (as `<a>`)? | yes (user: all 4 recommended) |
| 2026-12-11 | 🛑 Dashboard prefetch: Link prefetches in the viewport (Learn page would prefetch payment/preparation/test routes). Gate with `useAllowPrefetch()` like `PageSwitchTab` (off on slow/Save-Data)? Recommended: yes | yes (user) |
| 2026-12-11 | 🛑 `payment/failed` retry with `plan` → Link (funnel unchanged, only the element)? | yes (user: recommended) |
| 2026-12-11 | 🛑 `MobilePageHeader` back (history-aware) and `ReferralLayout` back stay as they are (Link would add a forward entry)? Recommended: keep | keep (user) |

## 6. Blockers / risks
- ⚠️ Payment CTAs are on the revenue path: each converted CTA must keep the same URL, query and analytics (`trackEvent` order) — compare the produced href with the old `router.push` string for every site.
- ⚠️ Swiper slides (`MyCoursesWrapTwo` mobile) can swallow clicks/drags: verify a Link inside a slide still navigates and a swipe does not.
- ⚠️ Landing: `utm_*` must still reach `/start` (Amplitude attribution). Link renders without utm, `onClick` adds them; verify the final URL.
- ⚠️ RN WebView: Learn/My Courses/payment CTAs run inside the app WebView; hrefs stay same-origin relative. `tel:`/`wa.me` `<a>` behaviour in the WebView is not verified (handled by the RN app).
- Not converted (dead/unused, do not touch): `* copy*.tsx/ts`, `Header.tsx`+`LanguageSwitcher` (dashboard), `CtaSection`, `ClientPage`, `TokenHandlerClient`, `Sidebar animation.tsx`, `middleware/auth.ts`; landing `onboarding-page.tsx` `router.push("/login…")` (route does not exist, `onContinue` never called), `handleWhatsAppLogin`, `FreeTrialBadge`; blog `exam-levels-section1.tsx`, `LanguageSwitcher.switchLanguage`. Candidates for a separate cleanup.

## 7. Dependencies / packages added
None.

## 8. Tests and verification
- [ ] Baseline on the OLD code: request count + time on slow network for 3 representative taps (landing CTA, Learn goal, My Courses Buy)
- [ ] Per batch: `tsc` (touched files), `eslint`, `pnpm check:colors`, Playwright (sonnet subagent) at 390px and 1440px, en/hi/mr: tap navigates, ctrl/cmd-click opens a new tab without the click shield, double tap = 1 navigation, href equals the old push URL, analytics event fired once, locked/disabled states unchanged
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1) once at the end
- [ ] **Not verified:** (fill in at the end)

## 9. Next steps
User reviews this plan and answers the 4 🛑 questions; then step 0 (foundations) first.
