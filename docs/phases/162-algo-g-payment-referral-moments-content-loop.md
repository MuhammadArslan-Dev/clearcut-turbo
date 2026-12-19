# Phase 162 — Algorithm G: payment timing, referral moments, content quality loop, new-user first week

**Tickets:** (new, from user 2026-12-04); referral itself is CC-200
**Repos:** BE · CM (Learn, payment, paywall) · admin panel · n8n
**Branch:** docs `docs/phase-162-referral-moments` (this plan). 162-1 is done (BE `5df0ad9` on main). Build for 162-3: frontend `feat/referral-moments` (not created yet).
**Created / start date:** 2026-12-04
**Status:** In Progress: 162-1 Content health done and live (2026-12-19). 162-3 (referral moments) plan in 3B approved 2026-12-19 (D5-D7 defaults), build started on frontend `feat/referral-moments`. 162-2 (payment value moments) and 162-4 (new user first week) not started.

> Smart Learning plan sections 13, 16, 18, 19.

---

## 1. Problem / objective
Offers and asks appear at fixed places, not at the user's best moment; content problems are found by complaints; new users get the same start whatever they know. Goal: show payment and referral asks at "value moments", feed the content team a weekly to-do list, and give new users a first-week path from their placement (practice) test.

## 2. Scope
- **In:** value moments (big score / meter jump, credits used up, trial last 2 days, payment page opened 2+ times, "expensive" reason) → which plan / offer; referral moments (exam passed, 7 / 30-day streak, meter zone up, best score, payment success); content loop (flagged questions from 156, hard questions without explanation, chapters with < 50 questions, most-wrong topics per exam); new user: onboarding practice test as placement test, first-week path, an early "win".
- **Out:** new prices or discounts (client decision, Amplitude/GrowthBook controlled); the referral feature itself (CC-200).

## 3. Implementation plan
- [ ] Moments as events from `UserSignals` + existing events (Payment Initiated / Outcome, Continue Free Clicked reasons, Cutoff Meter Unlocked / Score Updated).
- [ ] Payment: decide the card / plan to show at each moment; discount only for users with a price signal ("expensive" reason, repeated visits); every rule behind GrowthBook A/B; no fake timers.
- [ ] Referral (plan in 3B): max 1 ask per user per week; moment logged; measure "Referral Link Shared" by moment.
- [ ] Content: "Content alerts" widget on the admin dashboard + "Content health" page (no email, see 3A).
- [ ] New users: practice test (phase 57/119) sets first ratings / mastery; 7-day path in "Aaj ka plan" (158).

## 3A. Part 162-1: Content health (admin panel page)
A "Content alerts" widget on the Laravel admin dashboard (`/admin`) that tells the content team what to fix first, plus a "See all" page with the full lists. No email (user, 2026-12-19). It only reads existing tables, so learners and the live system are not touched.

**Data check (local copy of the production dump, 2026-12-19; production numbers will differ):**

| Signal | Source | Local number |
|---|---|---|
| Answer key probably wrong | `question_stats.quality_flag = key_suspect` (phase 156), not yet marked fixed | 55 of 24,510 |
| Hard question without explanation | `question_stats.difficulty_auto = hard` + `question_trans.explanation` empty (en) | 2 of 873 |
| Explanation missing (any question) | `question_trans.explanation` null or empty, per locale | 2,911 of 28,888 (en) |
| Chapters with too few questions | `question_new.chapter_id` joined to `s_chapters.id`, count per chapter (< 50 and < 20) | 296 and 195 of 421 chapters |
| Questions with no chapter at all | `question_new.chapter_id IS NULL` | 12,252 of 38,662 |
| Most-wrong chapters per exam | `question_stats` (attempts >= 30) grouped by chapter, correct % = sum(correct) / sum(attempts), at least 5 questions | e.g. Motion 35 %, Power & Roots 38 % |

**Plan (reuse, no new tables):**
- [x] Branch `feat/content-health` off BE `main`. Read `QuestionQualityController` + `admin/questions/*` views first and copy their structure (filters, chips, pagination, `throttle:admin-widgets`, admin layout); no second style.
- [x] `ContentHealthService` (`app/Services/Admin`, next to `DashboardMetricsService`): five bounded, read-only queries, results cached 10 minutes as one blob (`Cache::remember`, same way as the dashboard numbers) so opening `/admin` never repeats the heavy ones. No raw user input in SQL (exam filter = integer from the exams list, locale from a fixed list en/hi/mr).
- [x] **Dashboard widget** on `admin/dashboard.blade.php`, reusing its `$panel / $panelHead / $h2 / $lede` classes and no new colours: panel "Content alerts" with one row per signal (count + a short line, "needs a look" colour only when the count is above 0), top 5 questions or chapters under each non-empty signal linking to the existing `/admin/questions/{id}` page, and a "See all" link. Empty state: "Nothing needs fixing." A failed query shows the rest of the dashboard unchanged (widget wrapped so it can never break `/admin`).
- [x] **"See all" page** `admin/content-health` (GET only, `ContentHealthController`, nav link "Content health", admin session only): the five lists at top 20 each, exam filter and locale filter for explanation gaps, same structure as `admin/questions` (chips, pagination, `throttle:admin-widgets`).
- [x] Tests (sqlite :memory: like the other admin tests, so the local DB is never touched; was written as DatabaseTransactions, never RefreshDatabase on local `clearcut`): each signal against fixture rows, widget on `/admin` with data and empty, a broken query leaves the dashboard up, exam filter, hostile query params, both pages need an admin session, a learner token gets 401.
- [x] `docs` + backend `CLAUDE.md` short section; phase doc updated.

**Built 2026-12-19 on BE `feat/content-health` (uncommitted, not merged, not deployed).** Differences from the plan above:
- Six signals, not five: answer key suspect, hard without explanation, any explanation missing, chapters with few questions, chapters most wrong, questions with no chapter.
- "See all" is top 20 per list with the exam and explanation-language filters, no pagination (a list longer than 20 is a sign to fix the top first). Exam filter applies to the question lists and the most-wrong chapters only; chapter size and no-chapter are not tied to one exam.
- Question lists link only to questions that have a question_stats row (the existing question page needs one); "no chapter" is a count only.
- Tests: `tests/Feature/ContentHealthTest.php`, 6 tests, 90 assertions, sqlite :memory:.
- Real local data check (copy of production): key suspect 55, hard without explanation 2, explanation missing 2,911 (Hindi 2,830), chapters with few questions 296 (195 under 20), chapters under 50 % correct 21, no chapter 12,252. Uncached run 1.5 s, then served from cache for 10 minutes.
- Found while testing, NOT caused by this part: 6 tests in `AdminPanelTest` (users pages) fail on main too, because their sqlite users table has no `academy` column since the academy work (commit 0cd7320). Fix = add the column to that test schema, in its own change.

## 3B. Part 162-3: Referral moments (ask at a win, not at a fixed place)
Show the referral ask when the learner has just had a win, and record which moment it was, so we can see which moment gets shared. Builds on phase 163 (referral program, asks R9). Frontend only: every signal below is already in the app, so no backend change, no migration, no new env var.

**What exists today (phase 163 R9, read 2026-12-19):**

| Ask | Where | Rule today |
|---|---|---|
| Learn banner | Learn, under Today's Free Test | Shows on every visit while the program is on (client 2026-12-06: no weekly rest, no snooze) |
| Study with a friend | Learn, within 3 days after a Cutoff Meter zone up | Same banner with the 1C copy |
| Payment success | After a payment | Always shows (design 1B) |
| Frequency state | `lib/referral/askState.ts` | Per user in localStorage (per device); nothing on the server |
| Events | `Referral Banner Viewed`, `Referral Banner Tapped`, `Referral Link Shared` | Already carry a `place` property |

**New moments (data already in the app):**

| Moment | Source | Fires when |
|---|---|---|
| Exam passed | Backend scorer field `passed` (phase 103, `lib/api/scoring.ts`); `null` when the exam has no pass mark | `passed === true` on a result screen. No pass mark = no ask |
| 7-day and 30-day streak | `GET /v2/streak` `current_streak` (`useLearningStreak`) | `current_streak` is exactly 7 or exactly 30, once per milestone per user |
| Best score | Daily test `best_score` from history (`lib/api/dailyTests.ts`) | Today's score is higher than the best before it, and an earlier best exists |

**Plan:**
- [x] Branch `feat/referral-moments` off frontend `main`. Read `DEVELOPMENT_RULES.md` and phase 163 first; reuse `ReferralAsk` (add a moment variant, no second card), `cta.ts`, `InvitePanel` share buttons. No new colours.
- [x] `lib/referral/moments.ts` (pure, unit tested): decides the moment from the signals above; milestone ids remembered per user in localStorage (7 and 30 never ask twice); one ask per user per 7 days across the new moments; nothing when the program is off, the summary says inactive, or the user is a friend who has not paid yet (same checks `ReferralAsk` already does).
- [x] Copy per moment in `Referral.ask` for en / hi / mr (write-like-human, "Clear Cutoff" with a space, Hindi app copy transliterated in chat only).
- [x] Show the card on the result screen (passed, best score) and on Learn (streak), reusing the existing Learn banner slot so a learner never sees two asks at once.
- [x] Analytics: no new event names. `Referral Banner Viewed` / `Tapped` and `Referral Link Shared` get new `place` values: `exam_passed`, `streak_7`, `streak_30`, `best_score`. Exposure of the A/B (D6) via the existing GrowthBook helper, once per user.
- [x] GrowthBook flag `referral-moments` (control = today's behaviour, no new asks). Kill switch = flag off.
- [x] Tests: moment rules (milestone once, week limit, best score needs an earlier best, passed null = nothing, program off = nothing); the card in en / hi / mr at 390 px; events fire once per view; two asks never together.
- [x] Phase doc updated, DEVELOPMENT_RULES entry only if a new reusable pattern appears.

**Status of 162-3 (updated 2026-12-19, read this first):**

| Item | State |
|---|---|
| Code (moments rules, state, both cards, copy en/hi/mr, analytics place values) | Merged to frontend `main` (commit `8a9dcae`, merge `fae3de9`), pushed, so the dashboard deploy was triggered. Deploy result not checked. |
| GrowthBook flag `dash_all_referral_moments_202612` | Created, production OFF, no rules. Nobody sees the new cards while it is off. |
| GrowthBook experiment (50/50, `user_id`, `control` / `moments`) | NOT created. The API needs a data source (none exists), so it has to be made in the GrowthBook UI as an unpublished draft. |
| Experiment started / flag switched on | NO. The user starts it (DEVELOPMENT_RULES 10A.8). |
| Local static preview page `/referral-moments-preview` | Built on branch `feat/referral-moments-preview`, committed there only. Not merged to `main`, not pushed. Dev only (404 in production). Shows 5 cards: Learn banner today (control), streak 7, streak 30, result card passed, result card new best. Uses the real `AskCard` with sample data, so it ignores the flag. |
| Referral program switched ON in production | Not checked. Without it no card shows even in the `moments` group. |

The two surfaces that exist (both look-checked by the user in the preview on 2026-12-19, "theek ha"): (1) **Learn banner**: same banner as today, only the wording changes on exactly a 7 or 30 day streak. (2) **Result card** under the daily test result: when the learner passed, or beat their earlier best score. Nothing on the admin side in this phase.

**Built 2026-12-19 on frontend `feat/referral-moments`, now merged to `main` (see table).** Files: `lib/referral/{moments,momentsValue,momentState}.ts` (+ tests, 13), `ReferralAsk.tsx` (moment variant; control path unchanged), `ReferralResultAsk.tsx`, Learn banner wording on a 7 / 30 day streak, a card under the daily test result, copy in en / hi / mr (`Referral.ask.moment*`), `place` values added to `Referral Banner Viewed` and `Referral Link Shared` (`slot` is optional now). Flag key `dash_all_referral_moments_202612`, values `control` / `moments`; the flag was created later the same day (production OFF), the user starts the experiment (see DEVELOPMENT_RULES 10A.8). Differences from the plan: the card is on the daily test result only (full-length exam report not touched); a test below the cutoff asks nothing even with a new best; if localStorage is blocked no moment is shown; the exposure is read only when the ask is really about to show.

**Risks:**
- Asks can feel pushy: new moments share one ask per 7 days, never shown after a fail, and the existing Learn banner and payment ask stay as they are.
- The weekly limit lives in localStorage, so it is per device, like the asks today. A server-side limit would need a table; not planned unless the A/B shows a problem.
- Needs the referral program switched ON in production (admin Settings). Not checked from here.
- The result screen files are shared with the practice-test A/B (phase 119): the card goes below the result, no change to the test flow.

## 4. Progress / completed changes
- 2026-12-04: plan written.
- 2026-12-19: user chose 162-1 as the next algorithm part ("haan phase doc likho"). Data check on the local DB copy done (table in 3A); plan for Content health written. Nothing built, no backend branch yet.
- 2026-12-19: user: no email, show the alerts as a widget on the admin dashboard. Plan changed to widget + "See all" page; weekly n8n email dropped.

- 2026-12-19: 162-3 built on `feat/referral-moments`, committed, merged to `main` (`fae3de9`), pushed. Dashboard vitest on main: 234 passed. GrowthBook flag created (OFF); experiment draft not possible via API.
- 2026-12-19: user asked for a static preview to check the look locally. Dev-only page `/referral-moments-preview` (en, hi, mr) built on `feat/referral-moments-preview`. User: look is fine, keep the preview page, do not merge or push yet.
- 2026-12-19: 162-1 follow-up on BE branch `feat/content-health-export` (uncommitted, not merged): Content health page redesigned (a count tile per signal, one card per list) and every list got a "Download Excel" button. File = heading on top (what the report is for, exam / language, total, time), then only Question ID, Question text, Exam name (the two chapter lists carry chapter columns instead). Whole list, not the top 20, max 20000 rows, read fresh. Own small xlsx writer, no new package. Tests 10 passed (sqlite memory); real-data file (2,911 rows) opened in real Excel without repair. Not verified: the page in a browser at 390 and 1280 px, the download on production data size.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| | 🛑 D1 Which offers are allowed at which moment (and their limits)? | 📞 client |
| | 🛑 D2 Content team owner (who watches the widget) | 📞 client |
| 2026-12-19 | Which part first? | 162-1 Content health (user) |
| 2026-12-19 | D3 Weekly email to the content team? | No email. A widget with alerts on the admin dashboard (user) |
| 2026-12-19 | Which part next? | 162-3 Referral moments (user) |
| | D5 Weekly limit applies to the NEW moments only; the Learn banner and payment-success ask stay as phase 163 has them (client 2026-12-06). OK? | Yes, default (user, 2026-12-19) |
| | D6 Run the new moments as a GrowthBook 50/50 A/B (control = today), read by Referral Link Shared per exposed user. OK, or switch on for everyone? | Yes, default: 50/50 A/B (user, 2026-12-19) |
| | D7 "Exam passed" = the scorer `passed === true` (no pass mark = no ask). OK? | Yes, default (user, 2026-12-19) |
| 2026-12-19 | Look of the cards (preview page) OK? Keep the preview page? | Fine. Keep the preview page, merge and push not now (user) |
| | D4 (default used unless the user says otherwise) Thresholds: "few questions" = under 50 per chapter, "most wrong" = at least 30 attempts and 5 questions per chapter. OK? | user |

## 6. Blockers / risks
- ⚠️ Payment changes touch revenue: A/B only, kill switch, read in Amplitude before rollout (same as phase 140).
- ⚠️ The practice-test A/B (phase 119, skip vs no-skip) is still running: don't change the practice test until it ends.

## 7. Dependencies / packages added
162-1: none (no migration, no new env var, no package, no n8n).

## 8. Tests and verification
- [ ] Per part: unit rules, en/hi/mr screens, A/B exposure once per user, events captured.
- [ ] 162-1: tests above; browser check of the page at 390 and 1280 px; query count and time on the local copy (the page must not slow the admin panel, no query over a full answers table); numbers on the page checked against SQL.
- [x] 162-3: `npx vitest run src/lib/referral` 13 tests pass; full dashboard vitest 234 pass on `main`; `tsc` clean for touched files; eslint 0 errors; `pnpm check:colors` no new colours; en/hi/mr JSON parse OK.
- [ ] **Not verified:** revenue effect until the A/B reads out; production numbers for 162-1 (only the local copy was read). 162-3: the cards in a real browser at 390 px in hi/mr (the user looked at the preview page locally; hi/mr wording quality not reviewed by a native reader); real flag exposure and Amplitude events (flag is off); referral program ON in production; dashboard Coolify deploy of `fae3de9`; a new browser or phone opening an old result counts it as fresh (pass card may show, best-score card cannot).

## 9. Next steps
162-1 is built, merged and deployed (2026-12-19). 162-3 is built and on `main` behind a flag that is OFF. Left for 162-3: (1) create the GrowthBook experiment draft in the UI (50/50, `user_id`, `control` / `moments`, unpublished); (2) check the dashboard deploy of `fae3de9`; (3) confirm the referral program is ON in production admin Settings; (4) decide whether the preview page `feat/referral-moments-preview` goes to `main` (needs a push go-ahead); (5) the user starts the experiment and reads `Referral Link Shared` by `place` per exposed user. Payment timing (162-2) waits for D1 and 160; new-user first week (162-4) waits for 158 and the practice-test A/B.
