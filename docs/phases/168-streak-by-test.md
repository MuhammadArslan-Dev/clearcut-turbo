# Phase 168 — Streak counts a finished test, not 10 minutes on a page

**Tickets:** (new, from user 2026-12-11)
**Repos:** BE (rule + 1 column + backfill) · CM dashboard (streak widget copy) · RN (same WebView, home-screen widget reads the same API)
**Branch:** not created — this file is the plan; **no code until the user has answered section 5**
**Created / start date:** 2026-12-11
**Status:** Not Started — plan written, waits for the answers to D1-D5

---

## 1. Problem / objective
Today a streak day needs `user_streaks.minutes_spent >= 10`, and those minutes are logged by the page timer (`useStreakTracker` on the preparation / test-series shells -> `POST /v2/streak/log-minutes`). A learner who does a test but spends less than 10 timed minutes on those pages gets no streak. New rule (user): **any test finished that day counts** — daily test, topic test, chapter test, sectional test or full-length test.

## 2. Scope
- **In:** the day-counts rule (`StreakService` + `StreakController`), marking the day when a test is submitted, a backfill so history stays correct, the widget copy that talks about minutes, tests.
- **Out:** removing the minute timer (it also feeds the plan's time budget and "visits"), a new table, streak freezes / repair, notifications copy (listed in 6 as a follow-up).

## 3. What exists (verified 2026-12-11, code + production DB)
| Piece | Fact |
|---|---|
| `user_streaks` | one row per (user, IST date), only `minutes_spent`; unique(user_id, activity_date) |
| Rule | `StreakService::REQUIRED_MINUTES = 10`; `StreakController` has its own copy of the loops (the 130b widget feed uses `StreakService`) |
| `user_question_answers` | every answered / skipped question of every test, `source` = daily_test / topic_test / chapter_test / sectional_test / full_length_test / onboarding, written by `AnswerLogService` on each submit path (through `CutoffMeterRefresh`, which is a no-op while `CUTOFF_METER_ENABLED=false`; the production log is being written daily, so it is on) |
| Production, 10 Dec | 147 users answered a test question that day; only 83 had a streak day by minutes (27 of 56 so far on 11 Dec). The new rule would count ~77 % more days |
| Legacy V1 controllers | `ExamTestController`, `MiniTestController`, `SectionalTestController`, `ProgressTrackController` only `firstOrCreate` an empty streak row (0 minutes) when a test starts; no effect on the rule |

## 4. Design (recommended; each point is a decision in section 5)
1. **One new nullable-free column, no table:** `user_streaks.test_done` (tinyint, default 0). A day counts when `test_done = 1`. `StreakService` is the only place that knows the rule; `StreakController` is switched to it (its copy had the Carbon-3 `longestStreak` bug anyway).
2. **Where it is set:** at the one point every submit already passes, `AnswerLogService` (after its insert, same call that writes the answers): `INSERT ... ON DUPLICATE KEY UPDATE test_done = 1` for the IST date of the submit. Idempotent, a retried submit changes nothing, never throws (wrapped), never blocks a submit. A test with **no answered question** (all skipped) does not count.
3. **History is kept:** days before the switch-over date keep the old rule (`minutes_spent >= 10` OR `test_done = 1`); from the switch-over date on only `test_done = 1`. Nobody loses a streak they already have. A one-off backfill sets `test_done = 1` for past days that have answers (from `user_question_answers`, IST date, excluding onboarding), so a learner who tested on a short day gets that day back.
4. **Minute timer stays** (plan time-budget, "visits", analytics). Only the meaning of "done" changes. API keeps `today_minutes`, adds `today_done` meaning "a test was done today" and `required_minutes` becomes 0 (the widget already has a no-goal variant, phase 155 W7).
5. **Widget:** the "Study 10 minutes today" box becomes "Do one test today to keep your streak" with a tick once done; week markers use `completed` (now = test day). en / hi / mr.
6. **Cost:** nothing new on the read path (same single indexed query on `user_streaks`); one extra upsert per submit.

## 5. Decision log (answers needed)
| Date | Question | Answer |
|---|---|---|
| | 🛑 **D1** Does the first practice test at onboarding count? Recommended: **no** (it is part of signup, not a daily habit) | |
| | 🛑 **D2** A submitted test with every question skipped: counts? Recommended: **no**, at least 1 answered question | |
| | 🛑 **D3** Old streaks: keep days earned by minutes up to the switch-over (recommended), or recompute everything by tests only (many learners lose a streak) | |
| | 🛑 **D4** Switch-over: from the day this goes live (recommended) or from a fixed date | |
| | 🛑 **D5** Widget text: "Do one test today" in en/hi/mr — approve the wording when built | |

## 6. Blockers / risks
- ⚠️ The mark depends on `AnswerLogService`, which only runs while `CUTOFF_METER_ENABLED=true` (it is on in production today). If the meter is ever switched off, streaks would stop counting tests. Mitigation: call the same mark from the submit paths directly, or move the answer-log call out of the meter guard (decision if you want it).
- ⚠️ Streak numbers jump up for many learners at the switch-over (more days count). Tell the client; Amplitude "streak" charts will show a step.
- Follow-ups not in this phase: notification / n8n copy that says "10 minutes", RN widget text.

## 7. Dependencies / packages added
One migration (column `user_streaks.test_done`), one backfill command (run once), no env, no package, no table.

## 8. Tests and verification
- [ ] Unit: day counts with `test_done` only after the switch-over, with minutes or `test_done` before it; current / longest with gaps; today not done yet keeps yesterday's run.
- [ ] Feature (real local data, rolled back): each of the five test types sets today's `test_done`; double submit once; all-skipped submit does not; onboarding does not (D1); a failure in the mark does not fail the submit.
- [ ] Backfill: counts vs SQL for 2 real learners, run twice = same result.
- [ ] Widget en/hi/mr at 390 px, done / not done today, and the home-screen widget feed returns the same numbers.
- [ ] **Not verified:** RN app widget text; notification copy.

## 9. Next steps
1. User answers D1-D5 (or says "recommended").
2. BE branch `phase-168-streak-by-test`: migration, `StreakService`, `AnswerLogService` mark, `StreakController`, backfill command, tests; then the dashboard widget copy.
3. Merge BE (auto-deploys), run `php artisan migrate` and the backfill on production, then the dashboard.
