# Phase 161 — Algorithm F: churn risk, notification timing + content, warm-lead score for sales

**Tickets:** (new, from user 2026-12-04)
**Repos:** BE (scores, jobs, API for n8n) · n8n (sending) · admin panel (lists) · CM (none or small)
**Branch:** not created
**Created / start date:** 2026-12-04
**Status:** Not Started — can start after 157 (needs `UserSignals`); parts can start earlier from existing data.

> Smart Learning plan sections 14, 15, 17.

---

## 1. Problem / objective
Users leave silently; messages go at the wrong time; the sales team calls cold leads. Goal: (1) a daily churn score with a reason per user and the right message for that reason; (2) each message at the user's usual hour, with frequency limits; (3) a warm-lead list every morning for sales.

## 2. Scope
- **In:** churn points (inactive 3/7 days, streak just broken, falling scores, trial ending, payment page opened without buying, exam passed with no next exam, minus points for an active week); usual hour from the last 14 days; caps (1 marketing + 1 useful per day, halve after 3 unopened, quiet 22:00-07:00); lead score (activity 40 %, intent 35 %, exam 30-90 days 15 %, source 10 %); daily top-50 list with "kyun garam"; call outcome field.
- **Out:** a self-learning sender (bandit) — later, after rules prove themselves.

## 3. Implementation plan
- [ ] Reuse phase 124/129 notification system: one `notifications` row per message, `NotificationService::mutate()`, n8n `channel-results`. No new sending path.
- [ ] Nightly job: churn score + reasons into `UserSignals`; usual hour; lead score.
- [ ] Automation API endpoints for n8n (existing X-Api-Key pattern): users due a churn message today with reason + hour; idempotency key per user/day.
- [ ] Message templates per reason (en/hi/mr; WhatsApp templates need approval if WhatsApp).
- [ ] Admin panel: "At risk" and "Warm leads" lists; lead call outcome (called / interested / bought / not interested) feeds back into the score.
- [ ] A/B: message vs no message per reason (GrowthBook or a holdout group) to prove it works.
- [ ] Amplitude: reuse notification events; add `reason` property.

## 4. Progress / completed changes
- 2026-12-04: plan written.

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
- [ ] Unit: churn points, caps, quiet hours, usual hour, lead score.
- [ ] Dry run on local data: list of 20 users, reasons checked by hand.
- [ ] n8n test execution against local API (idempotent replay = no second message).
- [ ] **Not verified:** real delivery and open rates.

## 9. Next steps
Client answers D1-D2; build the scores first (read-only lists), then sending.
