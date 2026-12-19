# Phase 162 — Algorithm G: payment timing, referral moments, content quality loop, new-user first week

**Tickets:** (new, from user 2026-12-04); referral itself is CC-200
**Repos:** BE · CM (Learn, payment, paywall) · admin panel · n8n
**Branch:** docs `docs/phase-162-content-health` (this plan). Build for 162-1 (content health): BE `feat/content-health` (not created yet).
**Created / start date:** 2026-12-04
**Status:** In Progress: part 162-1 (Content health admin page) plan written 2026-12-19, waits for the user's review (nothing built). Parts 162-2 (value moments), 162-3 (referral moments), 162-4 (new user first week) not started.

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
- [ ] Referral: max 1 ask per user per week; moment logged; measure "Referral Link Shared" by moment.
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

## 4. Progress / completed changes
- 2026-12-04: plan written.
- 2026-12-19: user chose 162-1 as the next algorithm part ("haan phase doc likho"). Data check on the local DB copy done (table in 3A); plan for Content health written. Nothing built, no backend branch yet.
- 2026-12-19: user: no email, show the alerts as a widget on the admin dashboard. Plan changed to widget + "See all" page; weekly n8n email dropped.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| | 🛑 D1 Which offers are allowed at which moment (and their limits)? | 📞 client |
| | 🛑 D2 Content team owner (who watches the widget) | 📞 client |
| 2026-12-19 | Which part first? | 162-1 Content health (user) |
| 2026-12-19 | D3 Weekly email to the content team? | No email. A widget with alerts on the admin dashboard (user) |
| | D4 (default used unless the user says otherwise) Thresholds: "few questions" = under 50 per chapter, "most wrong" = at least 30 attempts and 5 questions per chapter. OK? | user |

## 6. Blockers / risks
- ⚠️ Payment changes touch revenue: A/B only, kill switch, read in Amplitude before rollout (same as phase 140).
- ⚠️ The practice-test A/B (phase 119, skip vs no-skip) is still running: don't change the practice test until it ends.

## 7. Dependencies / packages added
162-1: none (no migration, no new env var, no package, no n8n).

## 8. Tests and verification
- [ ] Per part: unit rules, en/hi/mr screens, A/B exposure once per user, events captured.
- [ ] 162-1: tests above; browser check of the page at 390 and 1280 px; query count and time on the local copy (the page must not slow the admin panel, no query over a full answers table); numbers on the page checked against SQL.
- [ ] **Not verified:** revenue effect until the A/B reads out; production numbers for 162-1 (only the local copy was read).

## 9. Next steps
162-1: user reviews section 3A (widget + See all page) and confirms D4, then build on BE `feat/content-health`. After that start parts as their data is ready: referral moments with CC-200; payment timing after 160.
