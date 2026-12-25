# Phase 181 — Switch autopay to another exam (instead of cancelling)

**Tickets:** (new, from user + client feedback)
**Repos:** CM (apps/dashboard) · BE (clearcutoff-main-backend)
**Branch:** `feat/switch-autopay-exam` in both repos. Not created yet, not committed, not pushed.
**Created / start date:** 2026-12-25
**Status:** Not Started. Plan written, waiting for the user's review. Client answered the price/continuity/timing questions (see Decision log). D2/D3 answered. D1, D4, D5 open with a recommended default.

> No implementation before the user reviews this plan.

---

## 1. Problem / objective
A user whose exam is over (or who is about to cancel autopay for any reason) cancels today, and the money stops. Cancel screen reason "Exam over" only shows a "congrats" message and no save offer. We want a way to keep the same Razorpay subscription and move it to another exam, with no new mandate approval, so payments keep running.

Client feedback (2026-12-25): same price for every exam, the subscription continues from the same place (same billing schedule, nothing restarts), and the user can switch exam any time, not only at cancel.

## 2. Scope
- **In:**
  - Backend endpoint to move an active subscription to another exam of the same user.
  - Dashboard: a "Switch exam" action on the subscription screen, and the same action offered inside the cancel flow (all reasons, with "Exam over" as the main one).
  - Analytics through existing events with a new property, no new event names.
  - Feature flag so it can be switched off without a deploy (admin Features switches, as done for other features).
- **Out (explicitly not doing):**
  - Different prices per exam. Plans are not tied to an exam today (`subscription_plans` has no exam column), so the same plan fits any exam. If pricing ever differs per exam, this feature needs a new phase.
  - Changing the Razorpay plan or amount. No Razorpay API call is needed for the move.
  - Moving one-time (non autopay) payments. Only subscriptions.
  - Admin panel changes (admin `CourseSwitchService` stays as is).

## 3. Implementation plan
What the code check showed (done, read only):
- A subscription row has `group_code` and `enrollment_id`. `SubscriptionService::handleRenewalSuccess` locks the row and extends all enrollment rows of `subscription->group_code` through `EnrollmentAccessService::extendRows`. So re-pointing the local row is enough for the next renewal to extend the new exam.
- All `subscription.*` webhook handlers (`SubscriptionWebhookService`: authenticated, activated, charged, payment failed, halted, cancelled, completed, pending, paused, resumed) load the local `Subscription` row. None read the Razorpay `notes`. The `notes` (which keep the old `group_code` and cannot be edited) are only read by the one-time `payment.captured` and QR paths, which this feature does not touch.
- `SubscriptionController::create` has the Phase 77 guard (no autopay for an already paid course). The same check is needed for the target exam.

Steps:
1. [ ] BE: `POST /v2/subscriptions/{uuid}/switch-course` with `{ group_code }`. Auth: owner only (another user's uuid returns 404). Inside one DB transaction with `lockForUpdate` on the subscription row:
   - only status `active` (and `authenticated` if allowed, see D4); reject `halted`, `pending`, `paused`, `cancelled`, `completed`.
   - target must be a different exam than the current one, and a valid active exam.
   - target must have no active autopay and must not already be paid (Phase 77 guard).
   - ensure an enrollment row exists for the target (create the free/locked one the same way the app does when a user opens an exam, reuse the existing enrollment service).
   - set `group_code`, `enrollment_id`; keep `next_billing_at`, `current_end`, `paid_count`, `plan_id`, `razorpay_subscription_id` untouched.
   - write a `metadata.switches[]` entry (from, to, at) for audit.
   - return the same subscription payload the `show` endpoint returns.
2. [ ] BE: access handling, same transaction as step 1 (D2/D3 answered): the OLD exam's paid access ends at the switch moment (valid_till set to now on its rows), and the NEW exam gets paid access from the switch moment up to the old `valid_till` (the remaining paid days move over). Reuse `EnrollmentAccessService` (the same service `extendRows` lives in), no new access logic. Old exam falls back to the free/locked state it has for a user who never paid.
3. [ ] BE: feature flag `subscription.switch_exam` in the admin Features switches, default ON for the first rollout only after the user agrees (default off is the safe start).
4. [ ] BE: analytics. Reuse an existing subscription event and add `from_group_code`, `to_group_code`, `source: cancel_flow | subscription_screen`. No new event name.
5. [ ] BE tests: owner vs other user's uuid, wrong status, same exam, target already paid, double call (second call is a no-op or clean error), concurrent renewal charge while switching (row lock), invalid group_code.
6. [ ] FE: `CancelFlowContent.tsx` add a "Switch to another exam" offer (new `offerFor()` case) in front of the pause/whatsapp offers; `exam_over` gets it as the main offer. Reuse the existing offer card styling and `Save Offer Shown` with `offer: "switch_exam"`.
7. [ ] FE: exam picker (reuse the existing course list / change-course UI, no new list component), confirm screen showing the new exam, the amount and the next billing date, success state, error states (409 for target already paid, 422 for wrong status).
8. [ ] FE: a "Switch exam" entry on the subscription screen (`SubscriptionWrap.tsx`) so it works any time, not only at cancel.
9. [ ] FE: en/hi/mr strings (hi/mr need native-speaker review), invalidate the subscription and enrollment queries after success, `check:colors`, `tsc`, lint.
10. [ ] Playwright (sonnet subagent): cancel flow to switch, subscription screen switch, 390px, en/hi/mr, double tap, failing network.

## 4. Progress / completed changes
- 2026-12-25: read-only code check (see section 3).
- 2026-12-25 BE (branch `feat/switch-autopay-exam`, uncommitted): `config/subscription_switch.php`, `FeatureSwitch` entry `switch_exam` (admin Features tab, env fallback `SUBSCRIPTION_SWITCH_ENABLED`), `SubscriptionSwitchService`, `SubscriptionSwitchException` (now carries `extra`, cooldown returns `available_at`), `SubscriptionController::switchCourse` (+ `switch_exam_enabled` in index), route `POST /v2/subscriptions/{id}/switch-course`, `tests/Feature/SubscriptionSwitchTest.php`, `AdminFeatureSwitchTest.php`. 45 tests pass.
- 2026-12-25 FE (branch `feat/switch-autopay-exam`, uncommitted): `payment.ts` (`switchSubscriptionCourse`, `switch_exam_enabled`), `monetization.ts` (`Save Offer Shown/Accepted` extra props), `SwitchExamContent.tsx` (new), `CancelFlowContent.tsx` (switch offer), `SubscriptionWrap.tsx` (Switch exam in plan card and row menu), `messages/{en,hi,mr}.json`.
- 2026-12-25 UI aligned to the existing components after the user's page feedback: mobile `CustomBottomSheet`, desktop `CustomModal` (also for pause/resume/cancel confirms), change-exam style header (title, `CrossIcon`, subtitle), `OptionSelectionCard` list, every button in the cancel flow, switch flow and pause/resume confirm is now `MainButton` (pill). The plan-card "Switch exam" and "View Course" (and "Renew plan", shared `ViewCourseButton`, so the row action too) are now `MainButton` size sm, solid and outlined, real links via `href` (user confirmed this was the "dono button" request).
- 2026-12-25 fixes from the design audit: cooldown message with the exact date, keyboard-selectable picker (`role=radio`, arrows, Space/Enter), double tap guard (one POST).
- 2026-12-25 exam over + autopay active (D6, user): when the course exam date (same `examCalendarDate` parser as the course card) is already past and the subscription is `active`, the plan card and the row show only "Switch exam" (View Course hidden); Pause and Cancel stay in the Actions menu so the user can still stop the mandate (user chose this over hiding them). Flag `PlanRow.switchOnly`, in `SubscriptionWrap.tsx`. Tested by setting HTET `exam_date` to a past date locally and restoring it (backup compared, exact match).
- 2026-12-25 copy pass on the switch strings (en, hi, mr): shorter offer body, confirm note no longer repeats the billing date already shown in the "Next charge" row, plainer error texts. hi/mr still need a native-speaker review.
- Defaults used for the open decisions: D1 offer on all reasons ("Exam over" first), D4 only `active` can switch, D5 unlimited but one switch per 24 hours (logged in `metadata.switches[]`).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-25 | Same price across exams? | Yes, same price (client) |
| 2026-12-25 | Does the subscription restart on switch? | No, it continues from the same place (client). Plan: billing schedule, paid count and next charge date stay as they are. |
| 2026-12-25 | When can a user switch? | Any time, not only at cancel (client) |
| 2026-12-25 | Move the existing mandate or cancel and create a new subscription? | Move the existing one (no new approval, no drop-off). Recommended by me, matches client answer |
| | D1 Which cancel reasons show the switch offer? | Recommended: all reasons, "Exam over" first. Open |
| 2026-12-25 | D2 Old exam after the switch? | Expires at the switch moment (user) |
| 2026-12-25 | D3 New exam access from when? | Active from the same moment, carrying the remaining paid days (user) |
| | D4 Can an `authenticated` (mandate approved, first charge not yet done) subscription switch? | Open. Recommended: no, only `active` |
| | D5 How many switches are allowed (a user could rotate exams forever on one payment stream)? | Open. Recommended: unlimited but one per 24 hours, and logged |

## 5b. Client feedback 2 (2026-12-25)
1. Show the UX once built. Screenshots of the working flow are in the chat (picker, confirm, done).
2. Progress of the old exam after a switch, and going back to it. Progress (topics, attempts, scores) is stored per user and course (`user_learning_progress.course_id`, attempts, rollups), not per subscription or enrollment status. The switch only changes the enrollment status / `valid_till` / `subscription_id` and the subscription's `group_code`, so nothing is deleted. Going back = switch again (old exam is an expired exam the user already has, so it is a valid target; 24 hour limit applies), or a one-time purchase as today. Progress is still there.
3. "Reset everything and start the same paid course from zero". Not built, no such feature exists today. It is destructive (topic progress, test attempts, scores, rollups, mirror tables, streak/rating inputs) and needs its own phase (planned number 182): what exactly is wiped vs archived, an explicit confirm, whether Rating/Plan/Cutoff Meter numbers reset too, and a way to undo (soft archive recommended). Not part of this phase.

## 6. Blockers / risks
- D2/D3 answered by the user: the old exam loses its remaining paid days immediately, so the confirm screen must say this in plain words ("Your current exam access ends today") and needs an explicit confirm tap. Switching back later is a new switch (D5 limit applies), the old days do not come back.
- (was open) D2/D3 is a money question. "Continues from the same place" can mean (a) the paid days follow the user to the new exam, or (b) the old exam keeps them and the new exam starts with the next renewal. Option (a) is what the client's wording sounds like, but it means the old exam loses access it was paid for. Needs the user or client to say which.
- ⚠️ Abuse: a user could pay for one exam and keep switching to read many exams on one payment. D5 caps this. If strict, only the currently attached exam has paid access at any time, which is already how a single subscription works.
- ⚠️ Razorpay `notes` still hold the old `group_code` forever. Checked: no subscription webhook path reads it. If anyone later adds a notes-based read to a subscription path, this feature breaks silently. Add a code comment at the webhook service.
- ⚠️ Reporting/analytics that group by `subscriptions.group_code` will move the user's revenue to the new exam from the switch date on. Billing history rows keep their original `group_code`. Tell whoever reads the revenue-per-exam numbers.
- Race: a renewal webhook arriving during the switch. Covered by the existing row lock in `handleRenewalSuccess`, switch must take the same lock.
- Prod changes: a new route, a flag row (migration or seeded setting) and no env var. Backend deploys on push to `main`, so merge needs the user's explicit go-ahead.

## 7. Dependencies / packages added
None. One feature flag in the existing admin Features switches. No Razorpay API change.

## 8. Tests and verification
- [ ] Baseline measured on the OLD code (cancel flow for "Exam over", what the user sees and the cancel request)
- [ ] Break-it pass done (DEVELOPMENT_RULES §8.1): dead taps · retry = +1 request · double tap · network failures · en/hi/mr at 390px · numbers vs DB · analytics · other callers of shared code · (backend) second user's token, duplicates, invalid input
- [ ] **Not verified:** a real Razorpay renewal after a switch (needs a test-mode subscription charged once); revenue reports by exam; hi/mr wording
- [ ] Real renewal on a switched subscription extends the NEW exam rows and not the old one

Done so far (fixture user only, real local backend):
- [x] BE feature tests: 45 passed (switch, admin switch, cooldown `available_at`).
- [x] FE: `tsc` no errors in `subscription/`, eslint clean, `check:colors` no new colours.
- [x] Playwright desktop 1536x738: cancel flow reason -> switch offer, "Cancel anyway" -> old cancel screen (not confirmed), real switch DSSSB -> HTET, double click = 1 POST (200), done screen, cooldown error with date, keyboard select, Pause modal with MainButtons.
- [x] Playwright 390px: switch picker sheet, confirm, cooldown, cancel reason screen and switch offer with the new MainButtons (en).
- [x] hi and mr: Actions menu, cancel reason list, switch offer render correctly at 390px; picker/confirm/cooldown date copy checked earlier.
- [ ] Not clicked on purpose: the final "Yes, cancel", Pause/Resume confirm (fake Razorpay id on the fixture subscription).

## 9. Next steps
Ask the user what "button dono same kro" meant (plan-card buttons or all sheet buttons). Fixture cleanup is deferred by the user (subscription row 2527, enrollments 40062 and 43649, `SUBSCRIPTION_SWITCH_ENABLED=true` in the local backend `.env`). Then the break-it pass with the "Not verified" list, commit only when the user asks, merge to `main` only with explicit go-ahead (push auto-deploys). Phase 182 (reset progress) is separate and its questions are unanswered.
