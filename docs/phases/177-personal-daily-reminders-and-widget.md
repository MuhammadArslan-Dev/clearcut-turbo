# Phase 177 - Daily test reminder at the learner's own time, weekly limit, and a per-learner Android widget

**Tickets:** (new, from user + client 2026-12-22; client said 15A and 15B are right, 15A should be simpler, with a weekly limit)
**Repos:** BE · n8n (workflow schedule) · RN widget feed (same BE endpoint). No frontend change.
**Branch:** docs `docs/phase-177-personal-reminders` (this plan). Build branches (not created): BE `feat/personal-reminders`, then `feat/widget-per-learner`.
**Created / start date:** 2026-12-22
**Status:** In Progress - plan written, waiting for your review. Nothing is built, no message goes out differently, nothing is on `main` except this doc once merged.

> Source of the rules: `clearcutoff-algorithm-plan.html` (Downloads), sections 15A (reminder) and 15B (widget), as simplified after the client feedback of 2026-12-22. Builds on phase 124 (daily task reminders), 130/131/141 (widgets), 161 (usual hour), 164 (campaign caps).

---

## 1. Problem / objective
Every learner gets the same two daily-test reminders (09:00 and 20:30 IST) and the same fixed widget priorities. In the last 14 days (prod) 5,612 morning and 5,486 evening reminders went out; the learner completed the test within 3 hours of only 3.4 % and 2.7 % of them (no control group, so the effect of the reminder is not known). Wanted: one reminder a day at a time that fits the learner, a weekly limit instead of heavy skip rules, and a widget that shows what matters to this learner. The evidence is in section 15A of the HTML plan (prod numbers read 2026-12-22).

## 2. Scope
- **In (Part 1, reminder):** one reminder a day at the learner's own time; weekly limit; streak wording; 10 % stay on today's fixed times; 5 % get no reminder (to measure the real effect); admin switch (flag), rollback = flag off.
- **In (Part 2, widget):** the 7 widget rules of 15B in the existing feed, widget refresh near the learner's usual time.
- **Out:** copy for marketing messages, new channels (WhatsApp / email stay as they are), iOS widget, changing quiet hours, any machine learning, the 54 % of learners who did nothing last week (churn work, phase 161).

## 3. Implementation plan

### Part 1: reminder (build first)
What exists and is reused: `DailyTaskReminderService` (slots `morning` / `missed`, one row per user, slot and IST date through `notifications.dedupe_key`), `config/notifications.php` (`daily_task.slots`, quiet hours 21:00 to 08:00 in `admin.quiet_hours`), `NotificationCopy`, the n8n call `POST /v2/automation/daily-task-reminders`, `user_streaks`, `daily_test_attempts`.

- [ ] **Usual time per learner.** New small table `user_reminder_times` (`user_id` unique, `usual_hour` 0 to 23 nullable, `completions` int, `computed_at`). Nightly command `reminders:compute-times` (Coolify scheduled task, same pattern as `signals-run`): for every learner with a completed daily test in the last 30 days, the IST hour with the most completed daily tests (newer days weigh more); `usual_hour` stays NULL when there are fewer than 3 completions. This is NOT the phase 161 `usual_hour` (that counts answers, only for scored learners, and 69 % of them sit on the default 19:00), so it is a separate value; no change to phase 161.
- [ ] **Send time (pure, unit tested)** `ReminderTime::forLearner(?int $usualHour): array{hour, minute}`: with data = usual hour minus 15 minutes, never before 08:00, never after 20:30; without data = 20:30 (today's evening time).
- [ ] **Slot `personal`** in `DailyTaskReminderService`: n8n calls it every 15 minutes (08:00 to 20:45). A learner is picked only when their own send time falls in the current 15 minute bucket. Everything after that is the existing path: same assignment lookup, "today's test already completed" check at send time, same copy, same deep link, same push / fan-out. Dedupe key `daily_task_reminder:personal:{user}:{date}` (one per day).
- [ ] **Weekly limit:** before sending, count the learner's `daily_task_reminder` rows in `notifications` for the last 7 days (not test rows); at 5 or more, skip with status `weekly_limit`. The limit is config `notifications.daily_task.weekly_limit` (default 5, decision D2). A day the learner already completed the test creates no row, so it never counts.
- [ ] **Streak wording:** a learner with a current streak of 3 or more days whose test is still open gets template `daily_task_streak` ("your N day streak ends tonight") in en / hi / mr; the template is added next to the existing daily task templates (write-like-human; Hindi and Marathi reviewed by a native reader before it goes live).
- [ ] **Groups (stable, no table):** `crc32(user_id) % 100`: 0 to 9 = fixed (today's 09:00 and 20:30 behaviour, old slots stay available), 10 to 14 = no reminder (status `holdout_none`), the rest = personal. The group is written to the notification metadata (`reminder_group`, `send_hour`) so results are read with SQL on `notifications` + `daily_test_attempts`: "completed within 3 hours of the reminder". No new analytics event.
- [ ] **Switch:** setting `notifications.personal_reminders` in `settings` (admin Settings page, same place as `churn.scoring_enabled`), default OFF. OFF = the `personal` slot answers `disabled` and the old `morning` / `missed` calls work exactly as today. ON = old slots also keep working for the fixed group.
- [ ] n8n: a new workflow trigger every 15 minutes between 08:00 and 21:00 that pages the `personal` slot until `next_cursor` is null; the two old schedules stay until the switch is on, then are paused (needs your OK per workflow; I do not touch n8n without it).
- [ ] Tests (sqlite memory only): send time rule (data, no data, clamps), bucket pick, weekly limit (4th ok, 5th skipped, test rows ignored, completed day not counted), group split, streak template, dedupe (two calls in one day = one row), switch off = old behaviour, hostile input, a second user never sees another's data.
- [ ] Break-it pass and a real run in dry-run on the local copy (counts per bucket); then prod dry-run read through the API (no sends).

### Part 2: widget (after Part 1 is on)
Reuse `WidgetFeedService` (blocks with fixed priorities: daily task 100, streak at risk 90, countdown 80, streak 65, Cutoff Meter 55, goals 50, weak topics 45, done 40) and its announcement overrides.
- [ ] Priority becomes a function of the learner (the 7 rules of 15B, first match wins): new learner (first 7 days, no daily test yet) shows "start your first test"; streak at risk after usual hour minus 2 hours; daily test open; exam within 10 days; plan task; countdown or a rotating Cutoff Meter / weak topic / streak block; 3 or more days away shows "continue where you left off" only when the last chapter is cheap to read.
- [ ] Next refresh time set from `user_reminder_times.usual_hour` (default as today).
- [ ] Admin widget preview already shows the feed with time; extend it to show which rule fired. Tests: each rule, order, no data = today's feed.

## 4. Progress / completed changes
- 2026-12-22: plan written from the client feedback (15A simplified, weekly limit, 15B accepted). Code read: `DailyTaskReminderService` (run / forUsers, window and dedupe), `config/notifications.php`, `UsualHour`.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-22 | 15A and 15B right? Simplify 15A, weekly limit instead of skip rules | Yes (client via user) |
| | 🛑 D1 Usual time from completed daily tests (proposed) or from answers / minutes? | 📞 client |
| | 🛑 D2 Weekly limit 4 or 5 (placeholder 5) | 📞 client |
| | 🛑 D3 Learners with no data: shall they keep the 09:00 morning reminder too, or only 20:30? (Plan: only 20:30 until answered; today they get both) | 📞 client |
| | 🛑 D4 Quiet hours 21:00 to 08:00 (backend today) or 22:00 to 07:00 (HTML plan)? | 📞 client |
| | 🛑 D5 Streak text and its Hindi / Marathi wording | 📞 client |
| | 🛑 D6 10 % fixed and 5 % no-reminder groups ok? | 📞 client |
| | D7 New table `user_reminder_times` (usual hour per learner) instead of reusing phase 161 `usual_hour` | Default yes, because 161 counts answers and only covers scored learners; tell me if you prefer otherwise |

## 6. Blockers / risks
- ⚠️ Message volume and wording go to real learners: flag default OFF, first run on testers (a tester list in the same setting), then the groups.
- ⚠️ 77 % of learners have no usable usual time, so for them nothing changes except the weekly limit and, if D3 says so, no morning reminder.
- ⚠️ Removing the morning reminder for no-data learners (D3) cuts about half of today's reminders; the 5 % no-reminder group is how we will learn whether that matters.
- ⚠️ n8n workflow change is outside this repo (needs your OK before I edit it). If n8n stops calling the 15 minute slot, nobody gets a personal reminder: add an alert on the n8n failure and a SQL check "reminders sent today" in the first week.
- The result is read in SQL (3 hour completion), not Amplitude; the numbers before the change (3.4 % / 2.7 %) have no control group.

## 7. Dependencies / packages added
Part 1: one migration (`user_reminder_times`), one nightly Coolify scheduled task (`php artisan reminders:compute-times`), one admin setting, config `notifications.daily_task.weekly_limit`, one n8n workflow trigger. No package.

## 8. Tests and verification
- [ ] Baseline measured on the OLD code (reminders per day, completion within 3 hours, per slot)
- [ ] Break-it pass done (DEVELOPMENT_RULES section 8.1): duplicates, weekly limit edges, another user's token, switch off, n8n retry, numbers vs DB, en / hi / mr copy
- [ ] **Not verified:** everything above (nothing built yet); real push delivery; n8n schedule; Hindi / Marathi streak copy by a native reader.

## 9. Next steps
1. You review this plan and send D1 to D6 to the client (D7 default).
2. Then I create `feat/personal-reminders` from BE `main`, build Part 1 with the switch OFF, and report the dry-run counts.
3. Part 2 (widget) after Part 1 is on and read for a week.
