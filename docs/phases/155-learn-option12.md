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
- `npx vitest run src/lib/dashboard/`: 5 files, 56 tests passed (learnPriority 15). `npx tsc --noEmit -p .`: 92 errors (= baseline), none in touched files. eslint on touched files: 0 errors (2 old LearnPage warnings; MyCoursesWrapTwo's 4 old errors are on lines not touched). `pnpm check:colors`: no new hardcoded colours.
- Branch scope (`git diff --name-only main...HEAD`): 14 files, all Learn page / its widgets / its messages / this doc. No Exams tab file, no `USE_SECTION_BANDS`. Merges cleanly into the current `main` (f330395).
- Break-it pass, standalone Playwright on the local stack, 5 real local users with temporary `pw-phase155` tokens (all 5 deleted afterwards), 390 + 1280, en/hi/mr (30 loads per run):
  - trial (23600, today's test done) -> plan ticket, done card, "2 · Now"; paid (6120) -> no plan ticket; expired (13576) -> ticket with "Renew", locked goals show "Unlock", Exam mode switcher shown (22 days); trial_end (7578) -> ticket; no level (22940) -> setup lock only (no ticket, no goals). No horizontal scroll anywhere.
  - Same run with the files restored to `main`: identical backend request list and count per load (trial 11, paid 9, expired 11, trial_end 10, no level 11), identical console errors (the same pre-existing 404 for expired / no-level users on both).
  - `USE_LEARN_OPTION12 = false` vs `main`: same cards, same requests, same errors in all 30 loads; screenshots identical except the animated shimmer on buttons.
  - Target tab and payment page (current + new_design forced via the dev override) at 390 + 1280: page text identical to `main`, no page errors.
  - Taps: Start Today's Test -> `/daily-tests/{enrolment uuid}`; done card -> same; goal rows -> `/preparation/{course}?section&chapter&topic`, `/test-series/{course}?testType=sectional-tests&paper&section&startTest`, `?testType=full-length-papers&paper&startTest` (same `goalHref` as Target); plan Continue -> `/payment/initiated?exam_id&course_name&source=my_courses_card_clicked&plan=1month|1month-onetime|1year`, the page opens with that plan selected; double tap -> one navigation; swiping to the 2nd course switches the ticket; "Add exam" slide hides every widget.
  - Plan ticket: stub flush in the corner (stub offset 0 / 0 px from the card's outer edge, 390 + 1280, en/hi/mr); current + struck price on one line in all 9 tiles at 360 / 390 / 1280.
  - Today's local daily test (REET, user 23600) was really submitted through the API (score 4/10, local DB only) for the done state.
- [ ] **Not verified:** Amplitude events (analytics is off on localhost by design, so nothing could be captured; by code: Today's test / done card = the same `Content Started` source `daily_test_widget`, goal rows = the same `Cutoff Meter Action Clicked` surface `learn_page` as phase 149, Continue = the same `Purchase Intent Initiated` `entry_point: learn_dashboard` as the old Free vs Full button, plus `plan` / `price`); Exam mode CTA taps and the app card's Get the App tap (components unchanged); a real phone; localStorage-disabled browser; loading skeleton only looked at once (`phase155-branch-loading-390.png`).
## 9. Next steps
User review of the screenshots; confirm the strike-price choice; merge when approved.

## 10. Phase 155b — priority moves to Today's goals after the test (2026-12-04, branch `phase-155b-plan-highlight`)
- User: once today's Free Test is done, Today's goals takes the priority look; the done test card is calm.
- `PriorityPlanCard.tsx`: when today's test is done the card gets the test card's brand border and the same ribbon style, "2 · Do this next" (`o12NextRibbon`, en/hi/mr); the in-card "2 · Now, keep going" label is dropped then (not shown twice; `o12Now` stays unused in the messages). Before the test: unchanged ("2 · Then, after the test", no ribbon, test card keeps "1 · Do this first"). The done test card already had no ribbon / brand border (unchanged).
- Verified on the local stack, 390 + 1280, en/hi/mr: user 23600 (test done) -> done card plain, goals card with ribbon + border; user 13576 (test not done) -> unchanged layout. No horizontal scroll, no new console errors (the one 404 for 13576 is pre-existing). tsc 92 (baseline), eslint clean, check:colors clean, vitest 56 passed. Screenshots `.playwright-mcp/phase155b-*.png`. Temporary `pw-phase155b` tokens deleted.
- Plan memory (commit "remembers the picked plan"): `cc-learn-plan-v1:<group_code>` in localStorage, read before paint, every access in try/catch, unknown value -> Recommended ₹99 autopay; saved on tap and on Continue; one choice per course. Verified 390 + 1280: pick 1 year -> payment page opens on 12 months -> back (the payment page's own back guard needs 2 back steps, unchanged) and a fresh `/dashboard` -> 1 year still selected; 2nd course keeps its own choice (also after reload); storage blocked for that key -> default plan, taps still work, no errors; en/hi/mr same layout.
- Done card redesign: same ticket family as Today's Free Test (calm success-soft stub with ✓ + today's date, body "Today's test done", real score "4/10 correct · 40%", "New test tomorrow" (a new daily test is generated every day), "View result" -> `/daily-test-attempt/{course}/{test}/{latest attempt}` (the Daily Tests result route); the rest of the card opens the Daily Tests page as before). One line per text at 360/390/1280 en/hi/mr (height 92 px everywhere). Not-done ticket unchanged. Before/after: `.playwright-mcp/phase155b-donecard-*.png`.
