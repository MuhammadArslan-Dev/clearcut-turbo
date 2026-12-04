# Phase 155 — Learn page: mockup v10 "Option 12" with "Option 7's payment widget"

**Tickets:** (new, from client via user, 2026-12-04)
**Repos:** CM (apps/dashboard) only. No backend change.
**Branch:** `phase-155-learn-option12` — committed locally, not pushed, not merged
**Created / start date:** 2026-12-04
**Status:** In Review — built and checked on the local stack (390/360/1280, en/hi/mr, real local user); waiting for user review.

---

## 1. Problem / objective
Client choice on `clearcutoff-dashboard-final-v10.html`: "for payment use Option 7's payment widget; everything else as Option 12". Learn page only (user, 2026-12-04: no other tab or page changes).

## 2. Scope
- **In:** Learn page layout and order; Today's Free Test as "1 · Do this first"; Today's goals as "2 · Then / 2 · Now"; the payment widget (plan ticket) inside the blue course block; streak card without the daily-goal box (W7); en/hi/mr.
- **Out:** payment page (incl. phase 140 A/B test), Exams tab, Target tab look, backend, "students took it today" counter (no data source).

## 3. Implementation plan / what was done
- [x] Which Q7: the mockup has two `Q7` keys. `PAY2.Q7` "Price ticket + plans" (line ~720) is applied LAST (`Object.entries(PAY2).forEach(... PAY[k] = {..., blue: true})`, line ~736) and overwrites the earlier `Q.Q7` "Your path to 90". `render()` therefore shows `PAY.Q7` = the price ticket, `blue: true` = inside the blue block under the course card (not `inside` the white card). Confirmed on the rendered Option 7 tab (`.playwright-mcp/phase155-mockup-opt7-mobile.png`).
- [x] `features/learn/PlanTicketCard.tsx` (new): green "FROM ₹99 / MONTH" stub flush in the card corner, "Full {exam} course", the payment page's three real plans (autopay ₹99, 1 month one-time ₹139, 1 year ₹699 from `getPriceForVariant`), each with its current price and the struck reference price on ONE line (`whitespace-nowrap`), "Recommended" (the payment page's own `payment.design.recommended` wording) only on the ₹99 autopay plan (`1month`, the plan `payPlanLabel` calls `99_autopay`), which is pre-selected. No saving percentage and no "Maybe later" (user). Continue -> `/payment/initiated?...&plan=<variant>` (the page preselects `?plan=`). Same visibility as FreeVsFullCard (level picked, not paid). Analytics: existing `Purchase Intent Initiated` (`entry_point: learn_dashboard`) + `plan` / `price` (PayContext). Double tap guarded.
- [x] `MyCoursesWrapTwo` new optional `belowCard` slot (inside the blue block); default = unchanged.
- [x] `DailyTestWidget` new optional `priority` prop: "1 · Do this first" ribbon, brand border, one motivation line from the real Cutoff Meter (`cooling.decay` -> "Restores your Cutoff Meter (+N)", else "Counts towards your Cutoff Meter"; hidden when the course has no meter), and once TODAY's (IST) test has a completed attempt the compact "Today's test done" card (real best score; tap = the same Daily Tests page). Default = unchanged.
- [x] `features/learn/PriorityPlanCard.tsx` (new): Target's goals (same query, words via new exported `goalTexts` in `TodayGoalsCard.tsx`, clicks via `useOpenGoal`), step label "2 · Then, after the test" -> "2 · Now, keep going" after the test, the next open goal highlighted with a solid button + one nudge; others outline. Footer tip before the test / "All done" when 3/3.
- [x] `LearningStreak` new optional `hideDailyGoal` (design W7).
- [x] `LearnPage.tsx` flag `USE_LEARN_OPTION12 = true` (false = phase 149 layout, untouched). Phones: card + ticket, Test, Goals, Streak, Exam mode, App (CSS `order`, column wrappers `display: contents`). Desktop: left (card + ticket, Streak, Exam mode) | right (Test, Goals, App), as the Option 12 desktop tab.
- [x] Pure rules + tests: `lib/dashboard/learnPriority.ts(.test.ts)` (IST day, today's test, score, next goal, plan price display).
- [x] Strings: 31 keys `o12*` in `messages/{en,hi,mr}/dashboardHome.json` (appended).

## 4. Progress / completed changes
2026-12-04: all of the above.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-04 | Phase 149 put Target's goals card on Learn; Option 12 wants a separate "Then/Now" plan | Option 12 structure with Target's goals DATA (same query, same rows, same links), restyled (agent; flag keeps 149 reachable) |
| 2026-12-04 | Mockup's plan rows wiggle the test card before the test is done | Not copied: rows always open their page (the order is a recommendation, no lock on learning) (agent) |
| 2026-12-04 | "1,240 students took it today", "+5 meter · streak started" | No source for a daily count -> left out. Meter line only from real `cooling.decay`; done card shows the real score + "counts towards your Cutoff Meter" (the meter refresh after a daily test is not instant locally) (agent) |
| 2026-12-04 | Mockup plans "Monthly ₹99 / 3 months ₹249 / Yearly ₹699" | No 3-month plan exists; the real three plans of the payment page are shown (agent) |
| 2026-12-04 | Struck price on every plan (user) while the payment page runs the phase 140 A/B test with different strike prices | Shows the CONTROL design's reference prices (₹299 / ₹499 / ₹999). Reading the arm on Learn would log `$exposure` for people who never open the payment page, so it is not read. New-design learners see ₹499 / ₹499 / ₹1999 on the next page for autopay and 1 year. One constant (`LEARN_STRIKE_DESIGN`) to switch when the test is decided — 🛑 user to confirm |
| 2026-12-04 | "Save N%" and "Maybe later" | Both removed (user). "Maybe later" was new in this phase (no event, only a device-local collapse), so nothing existing changes |
| 2026-12-04 | "Recommended" badge | Only on the ₹99 autopay plan (the payment page's `1month` variant), pre-selected; wording reused from `payment.design.recommended` (user) |

## 6. Blockers / risks
- Strike-price mismatch for the new_design arm (see decision log) until phase 140 ends.
- On phones the plan ticket sits below the Swiper dots; the gap above the dots is pre-existing (Swiper height = tallest slide).
- Phones read the cards in CSS `order`; screen-reader / Tab order follows the DOM (card, streak, exam mode, test, goals, app).

## 7. Dependencies / packages added
None.

## 8. Tests and verification
- `npx vitest run src/lib/dashboard/`: 5 files, all passed (learnPriority 15).
- `npx tsc --noEmit -p .`: 92 errors (= baseline), none in touched files. eslint on touched files: no new problems (4 pre-existing errors in MyCoursesWrapTwo lines not touched). `pnpm check:colors`: no new hardcoded colours.
- Playwright (standalone, local backend, user 23600 with a temporary `pw-phase155` token, deleted afterwards): 390 / 360 / 1280, en/hi/mr, no horizontal scroll, no console/page errors. Before (flag off) vs after screenshots and the mockup tabs in `.playwright-mcp/phase155-*.png`.
- [x] Baseline: old layout captured (`phase155-before-en-*.png`).
- [x] Taps: Start Today's Test -> `/daily-tests/{enrolment uuid}`; goal rows -> preparation topic / sectional start / full-length start; each plan -> `/payment/initiated?...&plan=1month|1month-onetime|1year`, the payment page opens with that plan selected; double tap -> one navigation; swiping to the 2nd course switches the ticket to that course; "Add exam" slide hides all widgets; done card tap -> Daily Tests page. Target tab goals unchanged.
- [x] Done state: today's local daily test (REET, user 23600) was really submitted through the API (score 4/10, local DB only) to see "Today's test done" + "2 · Now".
- [ ] **Not verified:** Amplitude events (analytics is off on localhost, so `Purchase Intent Initiated` + `plan`/`price` were not captured); paid / expired / setup-first (no level) states in the browser (code paths = FreeVsFullCard / existing `hideForSetup`); Exam mode card inside its 30-day window (test course is outside it); a real phone; localStorage disabled.

## 9. Next steps
User review of the screenshots; confirm the strike-price choice; merge when approved.
