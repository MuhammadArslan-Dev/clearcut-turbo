# Phase 177 - Daily test reminder at the learner's own time, weekly limit, and a per-learner Android widget

**Tickets:** (new, from user + client 2026-12-22; client said 15A and 15B are right, 15A should be simpler, with a weekly limit)
**Repos:** BE · n8n (workflow schedule) · RN widget feed (same BE endpoint). No frontend change.
**Branch:** docs `docs/phase-177-progress` (this update; the plan was `docs/phase-177-personal-reminders`, merged). BE `feat/personal-reminders` (merged to BE `main` as `593d3cb`, branch deleted). Part 2: BE `feat/widget-per-learner` (merged to BE `main` as `4eabafe`, commit `ebbd125`, branch deleted).
**Created / start date:** 2026-12-22
**Status:** In Progress - Part 1 (reminder) is built, deployed and tested end to end, but switched OFF. The admin switch is OFF, the n8n workflow is inactive (and its `dry_run` is true), so no learner gets a personal reminder yet. Part 2 (widget) is built, tested and deployed with the mode left on `auto`, so no learner sees a change. Admin Widgets > Controls has a third display mode, `personal`. Decisions D8 to D12 were taken at the proposed defaults; D10 and D12 still go to the client.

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

- [x] **Usual time per learner.** New small table `user_reminder_times` (`user_id` unique, `usual_hour` 0 to 23 nullable, `completions` int, `computed_at`). Nightly command `reminders:compute-times` (Coolify scheduled task, same pattern as `signals-run`): for every learner with a completed daily test in the last 30 days, the IST hour with the most completed daily tests (newer days weigh more); `usual_hour` stays NULL when there are fewer than 3 completions. This is NOT the phase 161 `usual_hour` (that counts answers, only for scored learners, and 69 % of them sit on the default 19:00), so it is a separate value; no change to phase 161.
- [x] **Send time (pure, unit tested)** `ReminderTime::forLearner(?int $usualHour): array{hour, minute}`: with data = usual hour minus 15 minutes, never before 08:00, never after 20:30; without data = 20:30 (today's evening time).
- [x] **Slot `personal`** in `DailyTaskReminderService`: n8n calls it every 15 minutes (08:00 to 20:45). A learner is picked only when their own send time falls in the current 15 minute bucket. Everything after that is the existing path: same assignment lookup, "today's test already completed" check at send time, same copy, same deep link, same push / fan-out. Dedupe key `daily_task_reminder:personal:{user}:{date}` (one per day).
- [x] **Weekly limit:** before sending, count the learner's `daily_task_reminder` rows in `notifications` for the last 7 days (not test rows); at 5 or more, skip with status `weekly_limit`. The limit is config `notifications.daily_task.weekly_limit` (default 5, decision D2). A day the learner already completed the test creates no row, so it never counts.
- [x] **Streak wording:** a learner with a current streak of 3 or more days whose test is still open gets template `daily_task_streak` ("your N day streak ends tonight") in en / hi / mr; the template is added next to the existing daily task templates (write-like-human; Hindi and Marathi reviewed by a native reader before it goes live).
- [x] **Groups (stable, no table):** `crc32(user_id) % 100`: 0 to 9 = fixed (today's 09:00 and 20:30 behaviour, old slots stay available), 10 to 14 = no reminder (status `holdout_none`), the rest = personal. The group is written to the notification metadata (`reminder_group`, `send_hour`) so results are read with SQL on `notifications` + `daily_test_attempts`: "completed within 3 hours of the reminder". No new analytics event.
- [x] **Switch:** setting `notifications.personal_reminders` in `settings` (admin Settings page, same place as `churn.scoring_enabled`), default OFF. OFF = the `personal` slot answers `disabled` and the old `morning` / `missed` calls work exactly as today. ON = old slots also keep working for the fixed group.
- [x] n8n (built inactive, old schedules kept): a new workflow trigger every 15 minutes between 08:00 and 21:00 that pages the `personal` slot until `next_cursor` is null; the two old schedules stay until the switch is on, then are paused (needs your OK per workflow; I do not touch n8n without it).
- [x] Tests (sqlite memory only): send time rule (data, no data, clamps), bucket pick, weekly limit (4th ok, 5th skipped, test rows ignored, completed day not counted), group split, streak template, dedupe (two calls in one day = one row), switch off = old behaviour, hostile input, a second user never sees another's data.
- [x] Real run in dry-run and test mode done (section 4); the break-it pass is only partly done (section 8). Original item: break-it pass and a real run in dry-run on the local copy (counts per bucket); then prod dry-run read through the API (no sends).

### Part 2: widget (built 2026-12-23, mode `auto` until switched)
**What exists (read in `WidgetFeedService`, `WidgetDisplay`, and the RN module `Feed.kt`):**
- The feed has a list of `blocks` (daily_task 100/60/40, streak 90 at risk / 65, countdown 80, todays_goals 50, cutoff_meter 55, weak_topics 45, question_of_the_day, announcements by their own priority). The blocks are cached 5 minutes per user.
- The ONE block the widget draws is chosen on every request by `WidgetDisplay::choose()` (not cached) and sent as `display {block_id, type, reason}`. The app draws exactly that block (`Feed.kt` follows `display.block_id`, skips block types it does not know). So **Part 2 is backend only: a new way of choosing `display`, no RN release**, as long as no new block type is added.
- Today's choice: admin mode `auto | fixed`, an admin order list, admin schedule windows (e.g. evening order), per-exam display rules (phase 141), and "important announcement with a deadline within 3 days goes first".

**Design (smallest change, flag OFF by default):**
- New value `personal` for `widgets.display.mode` (same admin setting, same preview). OFF = `choose()` works exactly as today. In `personal` mode a new pure class `PersonalWidgetRules` picks the block with the 7 rules of 15B, first match wins; if no rule matches, the normal order is used as fallback.
- Precedence in `personal` mode: (1) admin `fixed` choice and an `important` announcement with a near deadline still win (admin and campaigns stay in control); (2) the 7 rules; (3) the normal order. Admin schedule windows are not used in `personal` mode (D8).
- Facts the rules need are computed in `build()` (cached with the blocks) and removed before the response: days since sign-up, completed daily tests ever, current streak, usual hour (`user_reminder_times`), days to exam (countdown block), todays_goals on/off, days since last activity and last paper (`LastActivePaper`). Time based parts (usual hour minus 2 hours) are evaluated per request in `choose()`.
- The 7 rules and the block each one picks (existing blocks only):
  1. New learner (signed up in the last 7 days, no completed daily test) and a test is open: daily_task pending, with new "start your first test" copy.
  2. Test open, streak 3 or more days, and now is U minus 2 hours or later (17:00 when U is empty): streak block in state `at_risk` (the risk time becomes personal instead of the fixed 18:00).
  3. Test open: daily_task pending; the line "you usually study around 7 pm" only when U comes from real data.
  4. Exam within 10 days: countdown (after the test is done it is the top block).
  5. Test done and "Today's plan" on: todays_goals.
  6. Test done: exam within 30 days = countdown, else one of cutoff_meter / weak_topics / streak, rotating by day so the widget does not look stale.
  7. Away more than 3 days: "continue where you left off" only when the last chapter is cheap to read (`LastActivePaper`).
- Refresh: `refresh_after` gets extra boundaries (U minus 2 hours for the risk switch, and U minus 30 minutes so the content is fresh when the learner usually looks); no U = as today.
- Preview: `display.reason` becomes `personal:<rule name>`, the admin preview already shows `display`; the trace lists the rules that did not match and why.
- Tests (sqlite): each rule alone, rule order, fallback to the normal order, mode OFF = identical feed and `display` to today (snapshot), fixed mode and important announcement still win, no U data, another user's facts never mixed in, cache does not leak facts into the response, hostile / missing data.
- Rollout: branch `feat/widget-per-learner` from BE `main`; ships with mode unchanged (no learner sees a difference). Turning `personal` on = admin setting, first for the widget allow-list cohort (existing `WidgetAllowlist`), then everyone. Rollback = set the mode back to `auto`.

## 4. Progress / completed changes
- 2026-12-22: plan written from the client feedback (15A simplified, weekly limit, 15B accepted). Code read: `DailyTaskReminderService` (run / forUsers, window and dedupe), `config/notifications.php`, `UsualHour`.
- 2026-12-23 **Part 1 built (BE, commits `a0028d5` reminder logic, `86896d2` admin switch, merged `593d3cb`, pushed, Coolify deploy finished 05:49 UTC).** Defaults were used for D1 to D7 (see decision log). What exists now, and where it differs from the plan above:
  - `ReminderTime` (pure), `ReminderTimeComputer`, command `reminders:compute-times {--dry-run}`, table `user_reminder_times`, `PersonalReminders` (switch reader), slot `personal` in `DailyTaskReminderService`, template `daily_task_streak` (en / hi / mr), config block `notifications.daily_task.personal`.
  - **Weekly limit** lives in `notifications.daily_task.personal.weekly_limit` (env `NOTIFY_PERSONAL_WEEKLY_LIMIT`, default 5), not at `daily_task.weekly_limit`. Test rows (`daily_task_reminder_test:%`) are ignored.
  - **Picking a learner:** the plan said "own time falls in the current 15 minute bucket". Built as: a call picks every learner whose send time passed in the last 60 minutes (`grace_minutes`), so a late or missed n8n run does not lose a learner; the daily dedupe key keeps it to one reminder a day. A call is accepted only between 08:00 and 21:00 IST (quiet hours), otherwise error `outside_slot_window`.
  - **Template choice:** `daily_task_missed` when the send time is 17:00 or later, else `daily_task_morning`; `daily_task_streak` when streak is 3 or more and today's test is open.
  - **Groups:** `crc32('personal-reminder:'.user_id) % 100`: under 10 = `fixed` (old slots only, status `fixed_group` on the personal slot), 10 to 14 = `none` (status `holdout_none`), rest = `personal`. Notification metadata carries `reminder_group` and `send_time`.
  - **Switch:** `notifications.personal_reminders` in `settings`, shown in the admin Settings page, new Reminders tab (with history). OFF = `personal` answers `disabled: true`; old slots unchanged. Test mode (named identifiers, max 5) bypasses the switch, groups, weekly limit and window.
  - **Tests:** `ReminderTimeTest` (8), `PersonalDailyReminderTest` (20), `AdminSettingsPersonalRemindersTest` (8); old notification suites still pass (83 passed, 17 skipped). `WidgetAutomationSnapshotTest` fails with and without this work (checked with git stash), not part of this phase.
- 2026-12-23 **Prod set-up.** Migration `2026_12_23_100000_create_user_reminder_times_table` run in the Coolify terminal (the older pending `2026_12_22_100000_add_receiver_created_index_to_notifications` was left alone on purpose). First `reminders:compute-times`: 733 learners, 248 with a usual hour, 485 without, 0 removed. Usual hours (IST) peak at 20 (22 learners) and 21 (21). Coolify scheduled task `reminders-compute-times` (`0 23 * * *` UTC = 04:30 IST, `php artisan reminders:compute-times`) created, because the Laravel scheduler does not run in prod.
- 2026-12-23 **n8n workflow** "Notifications - Daily Task Personal (every 15 min, IST)", id `x1Fmemk5i9b1SUw6`, created inactive: cron `*/15 8-20 * * *` in Asia/Kolkata, HTET only, push only, slot `personal`, same credential and retry / backoff as the old Daily Task workflows, `Settings.dry_run = true`. Idempotency-Key = `dt-personal-{IST date}-{HHmm}-{cursor}` (the time part is needed because it runs many times a day). The old 09:00 and 20:30 workflows were not touched: with the switch ON they only remind the fixed 10 % group.
- 2026-12-23 **Real tests.** (1) Local: one real Expo push to a tester (status `sent`). (2) Prod, from n8n, switch OFF, dry run: answer `disabled: true`, 0 learners, nothing sent. (3) Prod, from n8n, test mode on the user's own account: 1 push queued and marked sent, text "Finish today's HTET test tonight", send time 17:45, and the push arrived on the phone (confirmed by the user). The workflow was set back to `dry_run = true` and no test id afterwards.

- 2026-12-23 **Part 2 started (read and design only, no code).** Read `WidgetFeedService`, `WidgetDisplay` and the RN `Feed.kt`: the app draws the block the backend names in `display`, so the widget change is backend only, no app release. Design and the 5 new questions (D8 to D12) are in section 3 and the decision log.
- 2026-12-23 **Part 2 built and deployed (mode unchanged).** BE `ebbd125`, merged `4eabafe`. New mode `personal` (setting `widgets.display.mode`), `PersonalWidgetRules` (7 rules, first match wins, no match = normal order), facts cached with the blocks and never sent to the app, usual-time line only from real `user_reminder_times` data, risk time = usual hour minus 2 h (17:00 without data), continue block built as an announcement (no app release) and dropped if the lookup fails, admin `fixed` mode and an important deadline announcement still win, schedule windows ignored in personal mode. 24 new tests pass (9 unit, 15 feature, sqlite). Older widget suites: 85 pass, 3 fail, the same 3 fail without my change (2 in `WidgetFeedApiTest`, 1 snapshot). Not verified: real prod data, phone display, hi/mr wording, Controls page at 390px.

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
| 2026-12-23 | Build Part 1 with the defaults for D1 to D6 | Yes (user chose "Part 1 build, defaults"). Built with: completed tests, limit 5, no-data learners 20:30 only, quiet hours 21:00 to 08:00, streak text as drafted, 10 % / 5 % groups. The switch stays OFF, so the client answers can still change any of these (all are config or copy) |
| | 🛑 D8 In `personal` widget mode, admin schedule windows are ignored; `fixed` mode and important deadline announcements still win (proposed) | You (default yes) |
| | 🛑 D9 Rule 6 rotation: cutoff_meter, weak_topics, streak by day (proposed). Cutoff Meter is flag OFF in prod, so today it would rotate between weak_topics and streak only | You / client |
| | 🛑 D10 Rule 7 ("continue where you left off") sits LAST in 15B, but an away learner nearly always has an open test, so rule 3 wins and rule 7 never shows. Move it before rule 3 for learners away more than 3 days? | 📞 client |
| | 🛑 D11 Rule 7 needs a block type the app does not know; proposal: build it in the shape of an announcement (title, subtitle, link), so no app release. Needs new copy en / hi / mr | You (default yes) |
| | 🛑 D12 New copy en / hi / mr: "start your first test" (rule 1), "you usually study around X" (rule 3), "continue where you left off" (rule 7); Hindi and Marathi read by a native reader | 📞 client |
| 2026-12-23 | Do the old n8n reminders need to stop? | No. With the switch ON the old slots only remind the fixed 10 % group and skip the rest (`personal_reminders`). Stop them only if that 10 % group is dropped |

## 6. Blockers / risks
- ⚠️ Message volume and wording go to real learners: flag default OFF, first run on testers (a tester list in the same setting), then the groups.
- ⚠️ 77 % of learners have no usable usual time, so for them nothing changes except the weekly limit and, if D3 says so, no morning reminder.
- ⚠️ Removing the morning reminder for no-data learners (D3) cuts about half of today's reminders; the 5 % no-reminder group is how we will learn whether that matters.
- ⚠️ n8n workflow change is outside this repo (needs your OK before I edit it). If n8n stops calling the 15 minute slot, nobody gets a personal reminder: add an alert on the n8n failure and a SQL check "reminders sent today" in the first week.
- The result is read in SQL (3 hour completion), not Amplitude; the numbers before the change (3.4 % / 2.7 %) have no control group.

## 7. Dependencies / packages added
Part 1: one migration (`user_reminder_times`), one nightly Coolify scheduled task (`php artisan reminders:compute-times`), one admin setting, config `notifications.daily_task.weekly_limit`, one n8n workflow trigger. No package.

## 8. Tests and verification
- [x] Baseline from prod, read 2026-12-22 (3.4 % / 2.7 % completed within 3 hours, no control group)
- [x] Unit and feature tests for send time, groups, weekly limit, dedupe, switch, test mode, quiet-hours window, admin switch (36 new tests, all pass)
- [x] Prod: migration, first compute (733 learners), usual-hour spread checked against the DB, n8n to prod call (switch OFF and test mode), real push on the phone
- [ ] Break-it pass of DEVELOPMENT_RULES section 8.1 is only partly done (duplicates, edges, switch, hostile input are covered by tests). Not done: another user's token on the admin page, the admin Reminders tab in a browser at 390px in hi / mr.
- [ ] **Not verified:** a real personal run with the switch ON for the groups (only test mode on one account was run); the nightly 04:30 IST task actually running (check `computed_at` on 2026-12-24 morning); the n8n 15 minute schedule running unattended; tapping the push opens today's test; Hindi / Marathi streak copy by a native reader; the rule "a day the learner finished creates no row" when a reminder is sent and the test is finished later the same day (that row still counts toward the limit).

## 9. Next steps
1. Send D1 to D6 to the client. Change config or copy if the answers differ (text is in `NotificationCopy.php`, not editable from admin).
2. Native reader for the Hindi and Marathi streak text.
3. 2026-12-24: check `SELECT MAX(computed_at), COUNT(*) FROM user_reminder_times` and the Coolify task executions.
4. Go-live order (each step needs the user's go-ahead): test mode on the team's accounts with `dry_run = false`, then admin switch ON, then activate the n8n workflow, then read the result in SQL (3 hour completion per group) after a week.
5. Part 2 (widget) is deployed with the mode on `auto`. To use it: check the new Personal radio on the admin Controls page, preview a few learners (`personal_facts` and `display.reason` show the rule), switch a small test cohort first, then everyone. Client still to answer: D10 (continue block before the open test) and D12 (hi/mr copy read by a native speaker).
