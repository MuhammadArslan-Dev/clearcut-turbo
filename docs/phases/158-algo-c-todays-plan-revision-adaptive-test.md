# Phase 158 — Algorithm C: "Aaj ka plan" (Today's plan) + revision boxes + adaptive daily test

**Tickets:** (new, from user + client 2026-12-04: "Today's plan ko recommend karna")
**Repos:** BE (DecisionService, revision, daily test selection) · CM (Learn page card) · RN (same WebView) · n8n (evening reminder)
**Branch:** not created
**Created / start date:** 2026-12-04
**Status:** Not Started — waits for 157 (mastery + ratings).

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
- [ ] Adaptive daily test (A/B, GrowthBook `dash_all_adaptive_daily_202612`): 20 / 50 / 30 mix, questions picked so expected correct (Elo) is 0.65-0.75; no repeat within 30 days except revision.
- [ ] n8n evening reminder at the user's usual hour if 0 tasks done (uses the phase 129 notification row, one row per message).

## 4. Progress / completed changes
- 2026-12-04: plan written; draft of Today's plan approved by the user (in the HTML plan, section 8).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-04 | Add "Today's plan" to the algorithm plan | Yes (client) |
| | 🛑 D1 "Aaj ka plan" card replaces Today's goals or sits beside it? | |
| | 🛑 D2 Daily test: same test for everyone (leaderboard) + an extra adaptive set, or fully personal? | |
| | 🛑 D3 Evening reminder channel (push only / WhatsApp too) and quiet hours | |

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
After 157: user answers D1-D3; build revision + plan API first, card second, adaptive test last (A/B).
