# Phase 167 — Adaptive daily test (Part 3 of phase 158)

**Tickets:** (new, from user 2026-12-11)
**Repos:** BE (selection + 1 column) · CM (almost nothing; optional "made for you" label) · RN (same WebView) · GrowthBook (flag)
**Branch:** merged to `main` in BE (`2ccf69a`, `d621ce5`) and CM (`34749d7`); this doc on `docs/phase-167-adaptive-daily-test`
**Created / start date:** 2026-12-11
**Status:** LIVE for every learner since 2026-12-11 (backend deploy of `d621ce5`). Production migration run the same day. No A/B split (user decision). Open: read the first real attempts, review rows for the revision seats, optional "made for you" label.

> Continues phase 158 Part 3. Builds on 156 (question difficulty, live), 157 (per-chapter Elo + mastery, live) and the 158 Leitner revision boxes (merged, see section 6 prerequisite).
> The user's rules for this work: **the system stays fast · no new backend tables · the user always sees correct data · think like a professional about caching: few caches, distinct keys, nothing that can go stale.**

---

## 1. Problem / objective
Today every learner in an exam gets the SAME 10 questions of the chapter their rotation points at (`DailyTest` = shared content per section + chapter, `question_ids` JSON). A strong learner gets easy practice, a weak learner gets chapters they already know. Goal: the learner's daily test is built **for them**: about 2 questions to revise (wrong before, due again), 5 from their weakest chapters, 3 from chapters they have not tried, and each question is picked so the learner is expected to get it right about 65-75 % of the time. It is rolled out as an A/B test; the control arm keeps today's shared test exactly.

## 2. Scope
- **In:** a per-learner list of question ids for one daily-test attempt; the selection rules; one reader used everywhere a test's questions are read; a flag + A/B; analytics property; tests; load check.
- **Out:** a new table of any kind; changing the 04:00 assignment job (it keeps creating only assignment rows); the Today's plan card (158 Part 2); notifications (161); changing credit / Cutoff Meter rules.

## 3. What exists today (verified 2026-12-11, code + production DB)
| Piece | Fact | Why it matters here |
|---|---|---|
| `daily_tests` | One row per (section, chapter), `question_ids` = 10 ids, shared by every user | We must not edit it per user (16,000 users/day would copy content) |
| `daily_test_assignments` | One row per (user, exam, date) → a shared `daily_test_id`. Since 2026-12-11 the 04:00 IST task creates ~16,500 per day | Stays as is; adaptive work must **not** run in this bulk job |
| `daily_test_attempts` | One row per attempt (retakes allowed, `attempt_number`, a retake costs a credit), `answers` JSON | The natural, per-learner, per-attempt place to remember "my questions" |
| Readers of `$test->question_ids` | `DailyTestController` (list count, `start`, `submit`, `attempts`, result), plus a few services | All must switch to ONE helper, otherwise a personal test would be scored against the shared list |
| `user_chapter_ratings` | PK (user, exam, chapter): Elo `rating`, `mastery`, `label` (strong / theek / weak / abhi_pata_nahi / shuru_nahi_kiya). Live, 34,579 rows, 3,699 users, refreshed nightly by `ratings:run` (22:15 UTC) | The "weak chapters" source. One indexed read per user |
| `question_stats.difficulty_auto` | easy / medium / hard, 23,336 rows, nightly (22:00 UTC); null below 30 students | Question strength for the Elo target. Missing = treated as medium |
| `user_question_reviews` | Leitner box + `due_on` per (user, question). Migration `2026_12_08_120000_create_plan_tables` exists in the repo | **Not in the production database yet** (table list read 2026-12-11) → prerequisite, section 6 |
| `user_question_answers` | Every answer, index `(user_id, question_id, answered_at)` | "Not seen in 30 days" = point lookups on that index, no new index |
| `GrowthBookEvaluator` (backend) | Server-side ON/OFF evaluation of a GrowthBook feature per user | Same pattern as the free-credits kill switch |

## 4. Design (decided by me, reviewed by the user in section 5)
**4.1 Where the per-learner list lives — no new table.**
One nullable JSON column `question_ids` on the EXISTING `daily_test_attempts`. NULL = "use the shared test's list" (today's behaviour). So: control arm and flag-off = NULL = zero change; rollback = flip the flag; no data migration; the column only ever holds ~10 ids for learners who start a test in the adaptive arm (a few hundred rows a day, not 16,000).

**4.2 When it is built — lazily, once, at the first Start.**
Inside `DailyTestController::start()`, in the transaction that creates attempt #1 (the credit is already taken there). A retake copies attempt #1's list (same test again, as today). Never in the 04:00 bulk job, never on the list endpoints. Cost: one learner, ~5 small indexed queries, only when they actually press Start.

**4.3 One reader.** `DailyTestQuestionSet::ids(DailyTest $test, ?DailyTestAttempt $attempt): array` returns `attempt->question_ids ?? test->question_ids`. Every place that reads `$test->question_ids` for a learner's attempt (start, submit scoring, result, attempts, widgets) calls it. Tests assert there is no other direct reader left.

**4.4 Selection (10 questions, `DailyTestAdaptiveSelector`).**
1. *Revision (2):* `user_question_reviews` where user, exam, `done = 0`, `due_on <= today`, oldest first. Index `uqr_user_due_idx`.
2. *Weak (5):* the learner's lowest-mastery chapters in this exam (`label` weak first, then theek) from `user_chapter_ratings` (PK prefix user+exam), at most 2 chapters, so the test has a theme.
3. *New (3):* chapters of the exam's sections with no rating row yet (the rotation chapter first, so the existing rotation still advances).
4. *Eligibility for every question:* has a correct option, not answered by this learner in the last 30 days (point lookups on `uqa_first_attempt_idx` for the candidate ids only, pool capped at ~150), not already in the list.
5. *Difficulty target:* strength of a question = easy 1350 / medium 1500 / hard 1650 (phase 157 numbers). Expected correct = `1 / (1 + 10^((q − r) / 400))` with `r` = the learner's rating in that chapter (1500 when new). Take the questions closest to 0.70, preferring 0.60-0.80.
6. *Shortfall:* a bucket that cannot fill (new learner, no reviews, tiny chapter) gives its seats to the next bucket; the last fallback is the shared test's own 10 ids. **The test always has 10 questions and Start never fails because of the selector** (any exception → log + shared list).
7. Order: easier first, shuffled inside the same band; deterministic seed (attempt id) so a refresh shows the same order.

**4.5 Caching — the policy (few, distinct, can't go stale).**
| Data | Cache? | Reason |
|---|---|---|
| The learner's list for the day | **Persisted on the attempt** (that is the cache) | Immutable once the attempt starts → nothing to invalidate. Result/history always match what was asked |
| Ratings, due reviews, "answered in 30 days" | **Never cached** | Per-learner, change after every answer; each is one indexed read (target < 5 ms) — a cache would only add stale-data risk |
| Candidate pool per chapter (ids, topic, difficulty label) | **One cache family:** `dt:pool:v1:{chapter_id}`, TTL 10 minutes, no tags, no manual busting | Identical for all learners, changes only when content is synced; staleness only affects the *next* selection and is harmless |
| API responses to the browser | No new cache; existing SWR/React Query behaviour unchanged | No new endpoints, no new frontend requests |
Rule of thumb recorded for later phases: persist the result where it is created; cache only what is shared and slow-changing; never cache a number the learner is waiting to see updated.

**4.6 Data freshness the learner will see.** Ratings and review boxes are refreshed nightly (04:00 IST region), so "weak chapter" reflects up to yesterday's answers; today's mistakes appear in tomorrow's revision. Stated in the UI copy and in the doc; not a bug.

**4.7 Rollout (as shipped).** On for every learner by default (`daily_test.adaptive.enabled` true, no env needed). Kill switch: env `ADAPTIVE_DAILY_TEST_ENABLED=false` + restart. An A/B can be re-enabled without code: `ADAPTIVE_DAILY_TEST_USE_GROWTHBOOK=true` and the GrowthBook feature `dash_all_adaptive_daily_202612` (ON arm = adaptive, anything else = shared; fail-safe OFF). The arm is reported by `test_mode: adaptive | standard` on the EXISTING "Test Started" / "Test Submitted" events. Without a control group the read-out is before / after only: completion rate, score %, retakes, next-day return, D7 tests per learner (the `standard` rows before 2026-12-11 are the baseline).

## 5. Decision log (answers needed before any code)
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-11 | **D1** Store the personal list on `daily_test_attempts.question_ids` (1 nullable column) vs on `daily_test_assignments` | Attempt column (user: recommended options) |
| 2026-12-11 | **D2** Fully personal test for the adaptive arm, or shared test + an extra adaptive set? | Fully personal (user: recommended). No daily-test leaderboard exists in `DailyTestController` |
| 2026-12-11 | **D3** The revision seats are empty until `user_question_reviews` exists and fills (section 6). Start now with weak + new only (revision seats go to weak), or wait for the review data? Recommended: start now, revision joins automatically later | Start now (user: recommended). Revision seats go to the weak chapters while the table is missing / empty |
| 2026-12-11 | **D4** Mix 20 / 50 / 30 or softer | 20 / 50 / 30 (user: recommended), configurable in `config/daily_test.php` |
| 2026-12-11 | **D6** GrowthBook A/B or straight on for everyone? | **On for everyone, no env needed** (user: "env kyun dena"). `config/daily_test.php`: `adaptive.enabled` default true, `use_growthbook` default false. Kill switch = env `ADAPTIVE_DAILY_TEST_ENABLED=false`; an A/B can still be switched on with `ADAPTIVE_DAILY_TEST_USE_GROWTHBOOK=true` + the GrowthBook feature. Cost: no control group, only before/after reads through `test_mode` |
| 2026-12-11 | **D5** Show "Aapke liye banaya gaya" + level next to the score? | Not built yet: the API already returns `adaptive: true`, the label is a later small change after the first read-out (no design change in this step) |

## 6. Blockers / risks
- ⚠️ **Prerequisite (production):** `user_question_reviews` / `plan_cursors` are not in the production database. Someone must run `php artisan migrate` on the backend (deploys do not run migrations). Review rows are also only written by `plan:build`, which does nothing while `TODAYS_PLAN_ENABLED=false`. Until both are done the revision seats stay empty (D3).
- ⚠️ Daily test answers feed the Cutoff Meter and the free-credit count (CC-196). A personal list changes which questions are asked, not how they are scored or charged: credit is still taken when the attempt is created. Must be proven by a test.
- ⚠️ Fairness: a strong learner's visible % can drop (D5).
- ⚠️ Chapters with very few valid questions: pool cap + fallback to the shared list (4.4 #6).
- Load: Start adds ≤ 5 indexed queries only for the adaptive arm. Measured before rollout (section 8); no queue, no new scheduled job, no change to the 04:00 task (which already takes ~10 minutes of worker time per night).

## 4. Progress / completed changes
- 2026-12-11 **Backend** (`phase-167-adaptive-daily-test`, commit `ede744e`): migration `2026_12_11_100000_add_question_ids_to_daily_test_attempts` (one nullable JSON column); `DailyTest::idsFor/questions($attempt)` = the one reader (start, submit, result, question-stats ingest, cutoff-meter backfill all use it); `App\Services\DailyTest\AdaptiveDailyTestSelector` + `AdaptiveDailyTestGate`; `DailyTestController::start` builds the list once inside the attempt-creation transaction, a retake copies it, any failure falls back to the shared list; config block `daily_test.adaptive` (env `ADAPTIVE_DAILY_TEST_ENABLED`, default off, GrowthBook feature `dash_all_adaptive_daily_202612`); start response gains `adaptive`.
- The column is only written when there IS a personal list, and the stats reader only selects it when the column exists, so the code can be deployed BEFORE the migration is run (flag off) without breaking Start or the nightly question-stats run.
- 2026-12-11 **Dashboard** (`feat/adaptive-daily-test-analytics`, `cb6a81a`): `adaptive` from the start response becomes `test_mode: adaptive | standard` on the EXISTING "Test Started" and "Test Submitted" events (no new event, no new request, no visual change).
- 2026-12-11 **Production migration** run from Coolify (one-off scheduled task `migrate-once-phase167`, `php artisan migrate --force`, deleted afterwards): `2026_12_08_120000_create_plan_tables` and `2026_12_11_100000_add_question_ids_to_daily_test_attempts` DONE; checked in the DB (tables `user_question_reviews`, `plan_cursors`, column `daily_test_attempts.question_ids`). Before running, the prod `migrations` table was compared with the repo: exactly these two were pending.
- 2026-12-11 **Live for everyone** (BE `d621ce5`): defaults flipped as in D6. Tests after the flip: 5 feature + 5 unit + question-stats 34 passed.
- Measured locally on a real learner (64 chapters rated, 6,816 answers): cold 176 ms / 17 queries, warm (chapter pools cached) 17 ms / 11 queries. Result checked by hand: 10 distinct questions, 2 due reviews, 8 from the two lowest-mastery chapters (labels weak), none answered in the last 30 days.

## 7. Dependencies / packages added
- Migration: ONE nullable JSON column `daily_test_attempts.question_ids` (no table, no index).
- Env: none required. `ADAPTIVE_DAILY_TEST_ENABLED=false` = kill switch; `ADAPTIVE_DAILY_TEST_USE_GROWTHBOOK=true` = optional A/B (feature `dash_all_adaptive_daily_202612`).
- No new packages, no new table, no new scheduled task.

## 3b. Implementation plan (after D1-D5 are answered)
- [ ] Migration (column) + model cast.
- [ ] `DailyTestQuestionSet` reader; replace every direct `$test->question_ids` read for an attempt; a test that fails if a new direct read appears.
- [ ] `DailyTestAdaptiveSelector` (pure rules, unit-testable with fixtures) + pool cache `dt:pool:v1:{chapter_id}`.
- [ ] `start()` hook: flag + A/B check, build once in the attempt transaction, copy on retake, catch-all fallback to the shared list.
- [ ] Analytics property `test_mode` on the existing events.
- [ ] (optional, D5) small label on the attempt and result screens; en / hi / mr.
- [~] Rollout: shipped straight on for everyone (D6) instead of a GrowthBook 10 % start; GrowthBook stays optional.

## 8. Tests and verification
- [x] Baseline: control arm / flag off is covered by a test that the served questions equal the shared list and `question_ids` stays NULL.
- [x] Unit (5 tests, `tests/Unit/AdaptiveDailyTestSelectorTest.php`): bucket quotas and shortfall hand-over, 30-day exclusion, Elo target picks, deterministic order, exception → shared list.
- [x] Feature (5 tests, real local data, rolled back, `DB_CONNECTION=mysql DB_DATABASE=clearcut php artisan test --filter=AdaptiveDailyTestTest`): control arm and flag-off return exactly today's questions; adaptive arm: list stored once, retake copies it, submit scores the stored list, result and history match, credit taken once, Cutoff Meter rows written per answered question.
- [~] Numbers vs DB: 1 real local learner checked by SQL (section 4). A second learner and the production data are still to check.
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1): double tap Start (one attempt, one list), another user's token, brand-new learner (no ratings), learner with every question seen, network failure mid-start, en/hi/mr at 390 px.
- [~] Load: warm 17 ms / 11 queries measured on the local DB (the target "≤ 6 queries" was too tight: sections, chapters, ratings, reviews, answers and stats are each one query). Still to measure: p95 on production data at 10 % rollout.
- [ ] **Not verified:** whether the adaptive test improves outcomes (only the A/B read-out can say); the RN app; the GrowthBook arm evaluation against the real feature (the gate is fail-safe OFF); en/hi/mr screens (no UI change in this step); production data.

## 9. Next steps
1. Read the first real attempts in production (`daily_test_attempts.question_ids` filled, 10 distinct ids, scores in range, Start latency) and record the numbers in section 4.
2. Decide on `TODAYS_PLAN_ENABLED` so `plan:build` fills `user_question_reviews` (the revision seats are empty until then).
3. Optional: the "Aapke liye banaya gaya" label (D5); a before/after read-out in Amplitude by `test_mode`.
4. (done 2026-12-11) Run the production migration for the plan tables (user) and decide on `TODAYS_PLAN_ENABLED` for review data (D3).
3. Branch `phase-167-adaptive-daily-test` (BE) from `main`, implement 3b in order, test locally on the real local DB, then ask before merging (backend `main` auto-deploys).
