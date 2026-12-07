# Phase 157 — Algorithm B: Elo ratings + strong / weak topic map ("Kahan number gaye")

**Tickets:** (new, from user 2026-12-04)
**Repos:** BE (signals, ratings, API) · CM (Learn card, result screen) · RN (same WebView)
**Branch:** BE `phase-157-ratings-mastery` (from `main` 02782eb, 2026-12-07). CM branch later. **Nothing built yet — this is the plan for review.**
**Created / start date:** 2026-12-04
**Status:** BUILT + REWORKED on BE `phase-157-ratings-mastery` (origin at bbe10a0), sqlite tests green, NOT merged/deployed. Simplified to the 156 pattern (3 tables, one command). Earlier status: PLANNING — 156 is live on production, so the question-difficulty seed exists. Decisions D1-D3 answered by the user (see §5). Next: build BE behind a flag.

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
- 2026-12-07: built, then REWORKED to the 156 pattern (owner: "simple + easy to scale"). Now 3 tables (`user_chapter_ratings` + `rating_cursors` + `rating_runs`); dropped `question_ratings` (Elo opponent reads 156 `question_stats.difficulty_auto`) and `rating_rated_attempts` (idempotency from the log cursor). ONE command `ratings:run [--full]` (no per-submit job; AnswerLogService byte-identical to origin/main, so the submit path does zero rating work), scheduled 03:45 IST, kill switch `RATINGS_ENABLED` OFF. Mastery = decayed running sums (exact at read, cost ∝ new answers only); labels relabelled in the same run for 14-day decay. 18 tests pass; CutoffMeter+QuestionStats re-run green. Not verified: real scheduler run, real-size `--full` timing, real MySQL locks, UI.
- 2026-12-07: 156 live on production; D1-D3 answered (Strong 75 / Weak 50 / 10 answers; card below Today's goals; backfill once). BE branch `phase-157-ratings-mastery` created. Plan shared with the user for review before any code.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-07 | D1 Labels and thresholds (Strong >= 75, Weak < 50, Theek 50-75; >= 10 answers else "Abhi pata nahi") | YES (user) |
| 2026-12-07 | D2 Card position on the Learn page | BELOW Today's goals (user); 158 "Aaj ka plan" will sit with it later |
| 2026-12-07 | D3 Backfill ratings from all past answers once, or start fresh | BACKFILL once from the answer log (user), so every user's card is filled from day one |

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
2026-12-07: D1-D3 answered, BE branch created. Build order: (1) tables + Elo service + backfill command, (2) hook the rating update onto the existing submit/answer-log path (queued, never blocks submit), (3) nightly mastery recompute for touched chapters, (4) `GET /v2/learn/mastery` API, (5) Learn card + result "Kahan number gaye" block behind GrowthBook A/B. Each step verified (break-it pass) before the next.
