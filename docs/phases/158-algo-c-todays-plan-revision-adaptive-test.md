# Phase 158 — Algorithm C: "Aaj ka plan" (Today's plan) + revision boxes + adaptive daily test

**Tickets:** (new, from user + client 2026-12-04: "Today's plan ko recommend karna")
**Repos:** BE (DecisionService, revision, daily test selection) · CM (Learn page card) · RN (same WebView) · n8n (evening reminder)
**Branch:** BE `phase-158-todays-plan-backend` (Part 1 + Part 2 backend, unpushed) · CM `phase-158-part2-plan-card` (unpushed)
**Created / start date:** 2026-12-04
**Status:** In Review (Parts 1 and 2 built, tested locally, NOT merged / pushed / deployed; backend flag `TODAYS_PLAN_ENABLED` is off in production, so learners see nothing). Part 3 is split: the adaptive daily test is DONE (phase 167, live for everyone) and the evening reminder is DONE (the daily-task reminder already goes out, 09:00 and 20:30 IST). STILL PENDING: the revision screen and the "yesterday's mistakes" screen (not started).

> Smart Learning plan sections 5, 6 and 8 (Today's plan, the client's addition).

---

## 1. Problem / objective
A student opens the app and has to decide what to do. Goal: every morning each user gets 3-5 tasks — what, in what order, how many minutes, and why — built from their weak chapters, wrong questions due for revision, the exam date and how much time they usually give. The daily test also adapts: ~20 % revision, ~50 % weak chapters, ~30 % new, aimed at 65-75 % expected correct.

## 2. Scope
- **In:** revision boxes (Leitner 1 / 3 / 7 / 21 days); task pool + scoring; time budget from the last 14 days; "Aaj ka plan" card with ticks and a "kyun" line per task; plan refresh when a task completes; evening reminder via n8n when nothing done; adaptive daily test mix behind an A/B flag.
- **Out:** the long-range study plan / readiness (160), notification timing engine (161).

## 3. Implementation plan
- [ ] Read the current daily test builder first: `daily_tests` already has personalization columns, `daily_test_rotations` and section/chapter keys (migrations 2026-09-16..17). Extend it, don't build a second selector.
- [ ] `user_question_reviews` (user, question, box 1-4, due_on, last_result). Wrong answer → box 1 (due tomorrow); right in review → next box; wrong → box 1; box 4 right → done. Max 15 due per day.
- [ ] Task pool: daily test · revision (due count) · weak chapter practice (157 priority #1) · new chapter (study plan behind or exam 60+ days) · mock (exam < 30 days, last mock 5+ days) · review yesterday's mistakes (3+ wrong, not opened) · pick next exam (exam passed, none added).
- [ ] Score = need × time-to-exam weight × habit (tasks the user usually skips rank lower). Exam stages: 60+ days new chapters; 30-60 weak; 10-30 mock + revision; < 10 revision only. Streak at risk → daily test is #1.
- [ ] Budget = median daily minutes of the last 14 days (15 for new users, cap 45); fill tasks in score order until the budget is used; "Bonus: 10 aur sawaal" after all done.
- [ ] `DecisionService::todaysPlan(user, course)` built nightly, updated on task completion; API `GET /v2/learn/todays-plan`; every decision logged (user, tasks, reasons, version).
- [ ] Learn page "Aaj ka plan" card: tasks with minutes, tick when done, "kyun" line; reuse `TodayGoalsCard` patterns and `LEARN_CARD`; en/hi/mr.
- [x] DONE as phase 167 (merged, ON by default for every learner; env kept only as a kill switch): Adaptive daily test (A/B, GrowthBook `dash_all_adaptive_daily_202612`): 20 / 50 / 30 mix, questions picked so expected correct (Elo) is 0.65-0.75; no repeat within 30 days except revision.
- [x] CLOSED, not built as written (2026-12-14, user): the daily-task reminder already sent by n8n (morning 09:00 IST, "missed" 20:30 IST, HTET only) covers it. No separate plan-based reminder.
- [ ] **PENDING (not started):** revision screen (Leitner boxes) and "yesterday's mistakes" screen. Until they exist, the `revision`, `review_mistakes` and `bonus` rows stay off (`plan.disabled_tasks`); turn them on when the screens ship.

## 4. Progress / completed changes
- 2026-12-04: plan written; draft of Today's plan approved by the user (in the HTML plan, section 8).
- Part 1 (BE): `user_question_reviews` + Leitner (`ReviewService`), `plan_cursors`, `DecisionService` (`todaysPlan`, `completeTask`), `GET /v2/learn/todays-plan`, `POST /v2/learn/todays-plan/complete`, nightly `plan:build`, flag `TODAYS_PLAN_ENABLED` (default false, 404 when off), config `config/plan.php`.
- Part 2 (CM): NEW card "Today's plan" (`AajKaPlanCard`, `useTodaysPlan`) directly after "Today's goals", which is unchanged. Renders nothing on loading / 404 / error / empty plan.
- 2026-12-09 local QA (real browser, real backend, fixture user) found and fixed: (1) two weak-chapter rows shared one tick, duplicate React key → tasks now carry a unique `id` (`weak_chapter:<chapter_id>`); (2) titles cut → 2-line wrap; (3) both weak-chapter rows opened the same wrong chapter → backend sends `meta.section_id`, link is `?section=S&chapter=C`; (4) header said 45 min but tasks summed to 52 → `minutes_used` is recomputed from the visible tasks; (5) POST `/complete` with a non-string `task` returned 500 → 400; (6) the Free Test never turned done from real activity → `present()` reads `daily_test_attempts` live and the hand tick is gone for that row.
- 2026-12-09 additions (user approved): API `progress {minutes_today, streak_days}` (same rule as the home streak widget, `StreakService`), header shows time today vs the daily budget, streak chip, and a cutoff-gap chip (same Cutoff Meter data as "Today's goals", no extra request); weak-chapter rows show real mastery; plan query `staleTime` 30 s so a returning learner sees the test done.
- 2026-12-09: rows with no real destination are switched off by config `plan.disabled_tasks` (default `revision,review_mistakes,bonus`, env `TODAYS_PLAN_DISABLED_TASKS`; also dropped from an already-cached plan). Turn them back on when their screens exist (Part 3).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-04 | Add "Today's plan" to the algorithm plan | Yes (client) |
| 2026-12-09 | D1 "Aaj ka plan" card replaces Today's goals or sits beside it? | **Beside it, as a NEW card; Today's goals untouched** (user). Decide later whether to merge them |
| 2026-12-09 | Rows without a real screen (revision, review_mistakes, bonus) | Switched off until the screens exist (me, user approved the direction); config `plan.disabled_tasks` |
| 2026-12-09 | Free Test row: hand tick or live? | Live from `daily_test_attempts`, no hand tick (me, user approved) |
| 2026-12-09 | Extra info on the card | Time today vs budget, streak, cutoff gap, weak-chapter mastery (user: "theek hai, banao"); revision due count / yesterday compare / "+marks earned" / tomorrow preview left for later |
| 2026-12-14 | D2 Daily test: shared or personal? | Settled by phase 167: personal question list per attempt, shared-list fallback on any failure (user) |
| 2026-12-14 | D3 Evening reminder channel and quiet hours | Closed: the existing daily-task reminder is used (push, 09:00 and 20:30 IST) (user) |

## 6. Blockers / risks
- ⚠️ Daily test is shared and counted in the Cutoff Meter and free credits (CC-196): an adaptive test must keep the credit rules and scoring identical.
- ⚠️ Plan must load fast on the Learn page (one request, cached for the day); never block the page.
- Fairness: harder questions for strong users can lower their visible %; show "your level" next to the score.

## 7. Dependencies / packages added
None. One table (`user_question_reviews`), one plan table or cache, GrowthBook flag.

## 8. Tests and verification
- [ ] Unit: box moves, due counts, scoring order, budget fill, exam-stage switch.
- [ ] A real local user: plan matches their mastery and due reviews (checked by SQL).
- [ ] Card en/hi/mr 390 + 1280; tick → next task without reload; double tap on a task opens once.
- [ ] A/B: both arms render, exposure once per user.
- [ ] **Not verified:** RN app, real notification delivery.

## 9. Next steps
1. User checks the card locally and approves (nothing is merged or pushed before that).
2. Then: merge CM, push BE, and before the BE push confirm the production prerequisites (migrations for `user_question_reviews` / `plan_cursors`, `plan:build` in the Coolify scheduler, flag stays OFF until the user says go). Pushing main auto-deploys.
3. Part 3, what is left: revision and "yesterday's mistakes" screens (then re-enable those rows). Adaptive daily test = done (phase 167). Evening reminder = closed, covered by the daily-task reminder (2026-12-14).
4. Open items: weak-chapter practice is not tracked, so those rows are still hand-ticked; no analytics event for plan taps yet (reuse `Content Started` with `source: todays_plan_card` + `task_key`, per the reuse-existing-events rule); real-device / RN WebView check.

## 10. Part 2b — client feedback 2026-12-10 (plan, awaiting user go)

**Client (Rohit) via Arslan:** no new widgets — improve the existing "Today's goals" card; keep it simple, little text; show not only weak but also never-attempted topics; max 10; when the user finishes them show a "Get more goals" button; a weak-topics row that opens like an accordion inside the card.

**Decisions (user, 2026-12-10):**
| Question | Answer |
|---|---|
| The new AajKaPlanCard | Hide (`SHOW_AAJ_KA_PLAN=false`), code + plan API stay for Part 3 |
| When is a topic "done" | Automatic: the learner answered questions of that chapter today (IST), counted from the real answer log |
| Locked chapters for free users | Shown, with a lock icon (tap = the existing Unlock sheet) |

**Design (default choices, change on review):**
- **List:** up to 10 chapters of the learner's level. Order: weak first (lowest mastery x section marks, from `user_chapter_ratings`), then never-attempted / fewer than `min_answers` answers (section marks, then chapter order). Strong chapters are not listed.
- **Done:** at least `plan.goal_min_answers` (default 5) answers on that chapter today, via `user_question_answers.created_at` (IST day) joined to `question_new.chapter_id`. No hand tick.
- **Get more goals:** when all shown rows are done, one button; the next call returns the next up-to-10 not shown yet today (round kept per user + course + IST day in cache, like the plan). Earlier rounds collapse into "N done today".
- **Lock flag:** `locked = not paid && chapter != ContentAccessService::freeChapterId(section)` (the same rule the Preparation page uses).
- **Backend:** `GET /v2/learn/topic-goals?course=` and `POST /v2/learn/topic-goals/more` (own data only, 404 while `RATINGS_ENABLED` is off). Shape per row: chapter_id, name, section_id, kind (`weak`|`new`), mastery, answers_today, done, locked.
- **Frontend:** one new row in `PriorityPlanCard` ("Weak and new topics 3/10") that expands to the list: name + small tag (Weak / New) + check or lock; tap = `preparationHref(course, {section, chapter})` (already built). Text keys en/hi/mr. No new card.
- **Tests:** backend feature tests (order, cap 10, done from answers, locked for free vs paid, more-goals round, second user's token, invalid course); Playwright en at 390px (accordion, tap lands on the chapter, Get more goals).

**Not changing:** the 3 existing goals (Next topic, Sectional test, Full length test), Cutoff Meter, the Free Test card.

### 10.1 Part 2b progress (2026-12-10)
- [x] Backend `TopicGoalsService` + `GET /v2/learn/topic-goals`, `POST .../more` (BE commit `8d94cf3`, 8 tests; Plan + Ratings suites 51 pass).
- [x] Frontend row, first as an accordion (commit `8b10549`), verified in Playwright: 10 chapters (weak first), tap lands on the exact chapter, a locked one shows the Unlock sheet, 5 answers on a chapter turn it done (1 of 10).
- [x] Client: "too much content, must be clean". Designed with ChatGPT (3 rounds); chosen = variation A "thin dividers": a separate "Weak topics" section under the goals, chip "done/total", rows = name + ONE value (red mastery % pill / grey "New" / green check / lock), 5 rows + "See all N", "All done" + "Get more goals". Accordion, tags, chevrons, subject lines, counters removed.
- Known: a locked Civics chapter (114) opens the Unlock sheet, then the tab behind it switches to Geography ch. 103 (not seen by the learner). Not verified: "Get more goals" with real data, a paid learner, hi/mr UI, real mouse taps, analytics (no event on a row tap yet).
- Branches (nothing merged to main, per the user): BE `phase-158-todays-plan-backend`, FE `phase-158-part2-plan-card`.
