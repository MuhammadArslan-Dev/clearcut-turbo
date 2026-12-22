# Phase 161 — Algorithm F: churn risk, notification timing + content, warm-lead score for sales

**Tickets:** (new, from user 2026-12-04)
**Repos:** BE (scores, jobs, API for n8n) · n8n (sending) · admin panel (lists) · CM (none or small)
**Branch:** BE `main` has 161-1 (commit `d6ddd68`, 2026-12-19). 161-2 not started.
**Created / start date:** 2026-12-04
**Status:** In Progress. 161-1 (scores and the two admin lists, read-only) is built, merged and LIVE: scoring is ON in production (`churn.scoring_enabled` = true, set 2026-12-21; the Coolify task `signals-run` is enabled, `45 23 * * *` UTC). 161-2 (automatic sending) is not started and waits for D1 to D3. Manual sending to selected learners exists since phase 176 (Signals bulk messaging, 176b filters, 176c message history).

> Smart Learning plan sections 14, 15, 17.

---

## 1. Problem / objective
Users leave silently; messages go at the wrong time; the sales team calls cold leads. Goal: (1) a daily churn score with a reason per user and the right message for that reason; (2) each message at the user's usual hour, with frequency limits; (3) a warm-lead list every morning for sales.

## 2. Scope
- **In:** churn points (inactive 3/7 days, streak just broken, falling scores, trial ending, payment page opened without buying, exam passed with no next exam, minus points for an active week); usual hour from the last 14 days; caps (1 marketing + 1 useful per day, halve after 3 unopened, quiet 22:00-07:00); lead score (activity 40 %, intent 35 %, exam 30-90 days 15 %, source 10 %); daily top-50 list with "kyun garam"; call outcome field.
- **Out:** a self-learning sender (bandit) — later, after rules prove themselves.

## 3. Implementation plan
**161-1 (scores and lists, read-only): built.**
- [x] Nightly job `signals:run`: churn score with a reason, usual hour, lead score. Stored in their own tables (`user_churn_scores`, `lead_scores`, `lead_call_outcomes`), not in `UserSignals`, so 157 is not needed.
- [x] Admin panel: "At risk" and "Warm leads" lists. Lead call outcome (called / interested / bought / not interested) feeds back into the lead score: "interested" adds 5 points, "bought" hides the lead, "not interested" hides it for 30 days.
- [x] All numbers live in `config/churn.php` and are proposals until the owner confirms them.
- [x] Holdout share is in config (`holdout_percent` 10, by user id) but nothing uses it yet, since nothing is sent.

**161-2 (sending): not started.**
- [ ] Reuse phase 124/129 notification system: one `notifications` row per message, `NotificationService::mutate()`, n8n `channel-results`. No new sending path.
- [ ] Automation API endpoints for n8n (existing X-Api-Key pattern): users due a churn message today with reason + hour; idempotency key per user/day.
- [ ] Caps and quiet hours: 1 marketing + 1 useful per day, halve after 3 unopened, quiet 22:00-07:00.
- [ ] Message templates per reason (en/hi/mr; WhatsApp templates need approval if WhatsApp).
- [ ] A/B: message vs no message per reason, using the holdout already in config.
- [ ] Amplitude: reuse notification events; add `reason` property.

**Switch on (needs a person):**
- [ ] Switch "Churn and warm-lead scoring" ON in `/admin/settings` (no env var, no deploy; the old env `CHURN_SCORING_ENABLED` is only a fallback when the settings row is missing).
- [ ] Create the Coolify scheduled task `php artisan signals:run` (daily 05:15 IST). The Laravel schedule entry exists but production does not run `schedule:run` by itself. The command checks the switch itself, so the task can exist while scoring is OFF.
- [ ] Check the lists on real data for 3 to 4 days.

## 4. Progress / completed changes
- 2026-12-04: plan written.
- 2026-12-19: 161-1 merged on backend `main` (`d6ddd68`, 17 files): `app/Services/Signals/*` (`ChurnScoreMath`, `LeadScoreMath`, `SignalReader`, `SignalService`, `UsualHour`), command `signals:run`, `SignalsController` with the two lists, migration `2026_12_19_100000_create_signals_tables`, `config/churn.php`, tests `SignalsPhase161Test` and `SignalsMathTest`. Scoring is OFF by default.
- 2026-12-21: doc status corrected (it still said Not Started).
- 2026-12-21: the on/off switch moved from env to the `settings` row `churn.scoring_enabled` (backend commit `3d1df80`): section "Churn and warm-lead scoring" in `/admin/settings`, audited, read by `SignalService::enabled()` on every call. 9 new tests (sqlite memory).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| | 🛑 D1 Lead list goes where (admin panel / WhatsApp group / sheet) and to whom? | 📞 client |
| | 🛑 D2 Channels per reason (push / WhatsApp / both) and daily caps | 📞 client |
| | 🛑 D3 Keep a 10 % holdout (no messages) to measure real effect? | |

## 6. Blockers / risks
- ⚠️ Privacy: lead list shows only what sales needs (name, exam, reason, phone already visible to them today).
- ⚠️ WhatsApp template approval time; message spam → users block the number.
- ⚠️ Backend tests must not run against the shared DB (memory: RefreshDatabase wiped local DB once).

## 7. Dependencies / packages added
None. n8n workflow(s).

## 8. Tests and verification
- [x] Tests written for 161-1: churn points, usual hour, lead score (`SignalsMathTest`, `SignalsPhase161Test`). Not re-run when this doc was updated.
- [ ] Unit for 161-2: caps, quiet hours.
- [ ] Dry run on real data: list of 20 users, reasons checked by hand.
- [ ] n8n test execution against local API (idempotent replay = no second message).
- [ ] **Not verified:** the migration on production, the new settings section in a browser, real scores in production (scoring is OFF), whether the Coolify scheduled task exists, a browser check of the two admin lists, real delivery and open rates.

## 9. Next steps
1. Scoring is on (2026-12-21). Watch the two lists with sales and use the manual sending of phase 176 meanwhile.
2. Get the client's answers to D1 to D3 in the meantime.
3. Then write the 161-2 plan in this doc, get it approved, and only then build sending.
