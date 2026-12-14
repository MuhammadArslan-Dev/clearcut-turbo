# Phase 157 — Algorithm B: Elo ratings + strong / weak topic map ("Kahan number gaye")

**Tickets:** (new, from user 2026-12-04)
**Repos:** BE (signals, ratings, API) · CM (Learn card, result screen) · RN (same WebView)
**Branch:** BE `phase-157-ratings-mastery` (merged to BE `main`, `07eb595`) · CM `phase-157-learn-mastery-card` (merged to CM `main`) · cleanup BE `refactor/ratings-cleanup` (2026-12-14, not merged)
**Created / start date:** 2026-12-04
**Status:** Backend + Learn card BUILT and merged to `main`; everything is OFF: BE `RATINGS_ENABLED=false` by default, CM card hidden by `SHOW_STRENGTHS_CARD=false`. STILL OPEN: result-screen "Kahan number gaye" block, GrowthBook flag + Amplitude events for the card, production switch-on (env + Coolify scheduled task `ratings:run`), decisions D1-D3 below.

> Smart Learning plan sections 3 + 4. Builds the `UserSignals` foundation every later phase reads.

---

## 1. Problem / objective
Students see a score but not where they lose marks. Goal: for every user, a label per chapter / subject (Strong, Theek, Weak, Shuru nahi kiya) and the list of chapters that cost the most marks, shown on the Learn page and after every test. Underneath, an Elo rating per user per chapter and per question that updates on every answer.

## 2. Scope
- **In:** `UserSignals` storage; Elo update on test submit (daily, practice, mini/topic, sectional, full); mastery per chapter (recency weighted); priority = (100 − mastery) × section marks; API for the Learn page and the result screen; Learn page "Strong / Weak" card; result screen "Kahan number gaye" block; en/hi/mr.
- **Out:** choosing questions (158), Cutoff Meter maths (160), notifications (161).

## 3. Implementation plan
- [ ] Read how chapters / sections / subjects map to questions (`question_new` → navigation / unit ids; `exam_attempt_questions.unit_id`) and which marks weight each section has per exam (Cutoff Meter already uses section weights — reuse them, don't redefine).
- [ ] Tables: `user_chapter_ratings` (user, enrollment / exam, chapter, rating, answers, last_answered_at), `question_ratings` (question, rating, answers). Start 1500; question start from 156 (Easy 1350 / Medium 1500 / Hard 1650).
- [ ] Elo update in one service called from every submit path (idempotent per attempt: an attempt is rated once, a retry of the same request does nothing). K = 40 for a user's first 30 answers in a chapter, then 24, later 16.
- [ ] Mastery job (nightly + after each submit for touched chapters): recency-weighted accuracy (weight 0.9^(days/7)); needs ≥ 10 answers else "Abhi pata nahi"; labels Strong ≥ 75 and active in 14 days, Theek 50-75, Weak < 50.
- [ ] Priority list per user = (100 − mastery) × section marks; top 3 with "isse +N number" (marks gain if the chapter reaches 75).
- [ ] API `GET /v2/learn/mastery?course=` (auth, own data only) → subjects → chapters with label, mastery, priority, gain.
- [ ] Learn page card (reuse `LEARN_CARD`, tokens, `TicketTear` not needed): strongest 1 + weakest 2 with a "Practice karo" link into the existing practice flow.
- [ ] Daily / topic test result screen: "Kahan number gaye" per chapter bar.
- [ ] GrowthBook flag `dash_all_mastery_card_2026xx` (A/B) and Amplitude events (reuse existing names where possible, DEVELOPMENT_RULES §2.5).

## 4. Progress / completed changes
- 2026-12-04: plan written.
- **Built differently from the plan above (reworked, same machine as phase 156):** no `question_ratings` table and no hook on any submit path. ONE nightly, cursor-driven `php artisan ratings:run [--full] [--force]` reads new `user_question_answers` rows past a watermark (`rating_cursors`), folds each into `user_chapter_ratings` (PK user_id + exam_id + chapter_id; rating, answers, recency-weighted `w_correct`/`w_total`, `mastery`, `label` strong / theek / weak / abhi_pata_nahi / shuru_nahi_kiya, `last_answered_at`), and relabels "Strong" chapters that went stale. The Elo opponent comes live from `question_stats.difficulty_auto` (easy 1350 / medium 1500 / hard 1650). Idempotent through the cursor, settle window 600 s. Schedule `ratings:run` 03:45 IST in `routes/console.php`; production ALSO needs a Coolify scheduled task (the Laravel scheduler does not run there).
- Files (BE): `app/Services/Ratings/{RatingService,RatingMath}.php`, `config/ratings.php`, migration `2026_12_07_120000_create_ratings_tables.php`, `tests/Feature/RatingsTest.php`; API `GET /v2/learn/mastery?course=` (`LearnController@mastery`, auth:sanctum, 404 when off or not the caller's course). The adaptive daily test (phase 167) and Today's plan (158) read these ratings.
- Files (CM): `features/learn/StrengthsCard.tsx` + `useLearnMastery.ts` (en/hi/mr, `LEARN_CARD`, tokens), hidden behind `SHOW_STRENGTHS_CARD=false`.
- 2026-12-14 cleanup (branch `refactor/ratings-cleanup`, behaviour unchanged): the ~100-line mastery calculation moved out of `LearnController` into `App\Services\Ratings\MasteryMap::forLevel()` so phase 160 (forecast) reads the same section/chapter numbers instead of recomputing; `mastery()` now uses the shared `ownedEnrollment()` like every other endpoint here. `RatingService` left as is (already batched + cursor-driven). RatingsTest + PlanTest: 43 passed, same as before; Pint clean. Not verified: the live endpoint in a browser after the refactor.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| | 🛑 D1 Labels and thresholds (75 / 50, 10 answers) OK? | |
| | 🛑 D2 Card position on the Learn page (above / below Today's goals; with phase 158 "Aaj ka plan")? | |
| | 🛑 D3 Backfill ratings from all past answers once (recommended) or start fresh? | |

## 6. Blockers / risks
- ⚠️ New write on every test submit: must never slow or fail the submit (queue it; a rating failure is logged, the submit succeeds).
- ⚠️ Phase 64 enrolment migration (`ENROLLMENT_SOURCE`): key ratings by user + exam/course, not by a legacy enrolment id that may change.
- Old phones / slow network: the card loads after the page, skeleton matches the final size (no layout shift).

## 7. Dependencies / packages added
None. Two tables, one API, one card.

## 8. Tests and verification
- [ ] Unit: Elo maths, mastery weights, < 10 answers = unknown, idempotent re-submit.
- [ ] Numbers vs DB for 2 real local users (mastery recomputed by hand for one chapter).
- [ ] Learn card en/hi/mr at 390 + 1280, loading / empty (new user) / error states.
- [ ] Break-it: second user's token → 404, double submit, submit while rating queue is down.
- [ ] **Not verified:** real phone / RN app.

## 9. Next steps
1. Merge `refactor/ratings-cleanup` (user go-ahead).
2. Result screen "Kahan number gaye" block + GrowthBook flag `dash_all_mastery_card_2026xx` + Amplitude events (reuse existing names).
3. Production: set `RATINGS_ENABLED=true`, create the Coolify task `php artisan ratings:run`, first `ratings:run --full`, then show the card (`SHOW_STRENGTHS_CARD`).
4. Answer D1-D3 (the build used the plan's defaults: labels 75 / 50, 10 answers; backfill from the whole answer log via `--full`).
