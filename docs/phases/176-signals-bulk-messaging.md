# Phase 176 - Signals: select learners and message them (Push, WhatsApp, Email)

**Tickets:** (new, from user 2026-12-22)
**Repos:** BE (`C:\laragon\www\clearcutoff-main-backend`, admin panel Blade). CM: this doc only.
**Branch:** BE `feat/signals-bulk-messaging` from `main` (10 commits, not merged, not pushed).
**Created / start date:** 2026-12-22
**Status:** Built and tested locally on the BE branch (S1 to S7), not merged. D3 to D5 still need the client to confirm. Email stays switched off (D5).

> Builds on phase 164 (admin Notifications: campaigns, review, confirm, runner, n8n outbox) and phase 161-1 (At risk and Warm leads lists). Main idea: **a Signals selection becomes one more audience type of the existing phase 164 campaign.** No new sending path, no new table.

---

## 1. Problem / objective
The Signals pages (`/admin/signals/at-risk`, `/admin/signals/leads`) show who is drifting away and who is close to buying, but the admin cannot act on the list. The owner wants to tick learners (one by one or all matching), see which channel can reach each one, filter by channel (push token, valid email, WhatsApp number, with AND / OR), split the selected group by channel, and send a push, WhatsApp or email to them now or later, with the same safety, counts, feedback and audit the Notifications section already has.

## 2. Scope
- **In:** checkboxes + "select this page" + "select all N matching" on both Signals lists; channel badges per row; channel filters (push / email / WhatsApp / none, "any of" or "all of") on top of the existing reason and date filters; per-channel counts of the selection; three actions that open the existing campaign form with the audience fixed to the selection; segment option "only people who cannot get push"; holdout handling; duplicate-send warning per list; feature tests (sqlite memory); browser check at 390 px and desktop.
- **Out (explicitly not doing):** a second messaging system or table; sending email or WhatsApp from the backend (phase 129b rule: n8n sends, the backend prepares); WhatsApp free text outside a template (see 3.1 item 6); automatic churn messages (that is phase 161-2, waits for D1 to D3 of phase 161); new admin roles; the n8n outbox workflow itself; Meta template registration; any change to dashboard, RN app or landing; production deploy.

## 3. Implementation plan

### 3.1 What exists today (audit 2026-12-22, read-only)
1. **Signals pages.** `app/Http/Controllers/Admin/SignalsController.php` (`atRisk`, `leads`, `outcome`), views `resources/views/admin/signals/{at-risk,leads,_tabs}.blade.php`, routes `admin.signals.*` in `routes/admin.php` (lines 121-126). At risk: reads `user_churn_scores` for the latest `scored_on`, reason chips (`?reason=`), 25 per page, `holdout` tag per row. Warm leads: reads `lead_scores` for the latest day, `?within=7|15|30|180` (`config('churn.lead.windows')`), **top 50 only, no paging**, each row has its own "Log a call" `<form>`. Nothing is sent from these pages today. Scoring is OFF (`settings` row `churn.scoring_enabled`); **locally both score tables are empty** (0 rows), so the lists cannot be checked on real data until `signals:run` runs.
2. **The "Channel page" = phase 164 Notifications** (`/admin/notifications/{push|email|whatsapp}`), on backend `main` (the README row for 164 still says "not merged"; the code is on `main`, the row is stale). `Admin\Notifications\CampaignController` + `TemplateController`, services `app/Services/Notifications/Admin/*` (`CampaignService` draft / review / confirm / cancel / retry / copy / testSend, `AudienceSpec`, `AudienceResolver`, `CampaignContent`, `CampaignDelivery`, `CampaignRunner`, `CampaignOutbox`, `CampaignStats`, `QuietHours`, `ScenarioCatalog`, `TemplateService`), model `NotificationCampaign`, table `notification_campaigns`, views `resources/views/admin/notifications/*`.
   - **It is not a modal.** It is a full page form (`form.blade.php`: name, kind of message, content per language, destination, audience, when) then a review page (`show.blade.php`: counts, who is left out and why, 5 masked samples, previews, test send to at most 5 phones, confirm with tick box + fingerprint + request id; reason + typed count for 500+ people). The admin panel has no modal or `<dialog>` pattern anywhere.
   - **Audience modes:** `all`, `users` (phones or user uuids, at most 500), `filters`. Resolved in chunks by user id at review and again at send time; then per channel: reachable, not opted out, scenario cooldown, caps.
3. **Push.** Tokens in `push_tokens` (one row per device). "Valid token" = a row exists (`AudienceResolver::reachable`); dead tokens are deleted by `ExpoPushService` (DeviceNotRegistered) and `app:check-push-receipts`. Campaign push fields: title (65), body (178), optional https image, destination (deep link). Sent inline by `CampaignRunner` through `NotificationDispatcher` -> `PushNotificationChannel` -> `ExpoPushService`.
4. **WhatsApp.** Reachable = `IndianPhone::normalize(phone)` not null AND `users.is_verified` AND not opted out (`notification_channel_opt_outs`). Content = Meta template **name** (`^[a-z0-9_]+$`) + body (1,024) with `{variables}`, category utility / marketing; the review page prints the exact text to register. The backend never calls AuthKey for campaigns: rows get `delivery_status.whatsapp = pending`, n8n pulls them from `POST /api/v2/automation/notifications/campaign-outbox` and reports through `channel-results`. AuthKey itself identifies a template by a numeric **`wid`** (`CommunicationService`, OTP only).
5. **Email.** Same outbox path as WhatsApp. Content = subject (120), preview line (160), plain text body (5,000), optional button. Reachable = `FILTER_VALIDATE_EMAIL` AND not opted out. **The backend sends no email at all** (no Mailable in `app/`; `MAIL_MAILER=log` in `.env.example`). Emails are not verified. No unsubscribe page (footer says "reply UNSUBSCRIBE").
6. **What the request assumes but does not exist:**
   - **No modal** (see 2). The plan reuses the full page form.
   - **No WhatsApp free text.** Meta only allows free text inside a 24 hour window after the learner wrote to us; there is no inbound / session tracking anywhere in the backend. Every campaign WhatsApp is a template message.
   - **No WhatsApp "Template ID" field.** The campaign stores the Meta template name + language; nothing maps it to an AuthKey `wid`. There is also no list of approved templates in the backend.
   - **No working email delivery.** The outbox exists, but the n8n workflow that reads it is not built (phase 164 section 9), and per the owner Jira CC-184 says sending from the clearcutoff.in domain is not ready. Until both exist, email campaigns sit "waiting for n8n".
   - **No queue jobs for campaigns** by design: `notifications:run-campaigns` (every minute, `routes/console.php` line 79) sends, because the one production queue worker also sends OTPs. **Production scheduler status is not verified** (phase 156 / 161 notes say it did not run); without it a confirmed campaign never starts.
   - **No admin roles.** Every active admin (`admin.auth`) can send to everyone (phase 135 / 141 decision).
7. **Scheduling, dedupe, caps.** Send now / later (IST, at most 60 days ahead, not in quiet hours 21:00-08:00 for push and WhatsApp), runner resumes from a cursor, one `notifications` row per user per campaign (`dedupe_key campaign:{uuid}:{user_id}`, UNIQUE), confirm `request_id` (double click = one confirm), review fingerprint, duplicate-content warning (same text on the channel within 7 days), caps per user across every row on the channel (`config/notifications.php` `admin.caps`: push 3/day 12/week, WhatsApp 1/day 3/week, email 1/day 4/week), scenario cooldowns (`ScenarioCatalog`), cancel, retry (max 3), stop after 24 h.
8. **Audit.** `widget_audit_log` via `WidgetAudit::record` + `WidgetActor::forAdmin` (`subject_type notification_campaign`, source admin, snapshot includes the audience). Hidden from the Widgets history.
9. **Holdout.** `user_churn_scores.holdout` (10 %, deterministic `ChurnScoreMath::holdout(user_id, 10)`); `lead_scores` has no holdout column but the same function gives the same answer for any user id. Nothing uses it yet.
10. **Local data (read-only, 2026-12-22, `clearcut`):** 25,158 live users; push token 991 (about 4 %); valid email 1,263 (5 %); verified phone 9,262 (37 %); users with a study day in the 30 days before 19 Dec = 1,943 (the At risk pool is at most about this size); `notifications` 10,278 rows; `notification_campaigns` 3 (push); `notification_channel_opt_outs` exists, 0 rows. SQL vs PHP rule check on all live users: phone pattern `^\+91[6-9][0-9]{9}$` vs `IndianPhone::normalize` = 1 mismatch in 25,158; a simple email pattern vs `FILTER_VALIDATE_EMAIL` = 0 mismatches.
11. **Tests that exist:** `tests/Feature/SignalsPhase161Test.php` (MySQL, rolled back), `AdminSignalsLeadsFilterTest.php` (sqlite `:memory:`, own `Schema::create` for `lead_scores`), `AdminNotificationsTest.php` (MySQL scratch `clearcut_p132_test`, rolled back, 16 tests), sqlite fixtures `tests/Feature/Support/Phase142Fixtures.php` (`p142Boot`).

### 3.2 Reuse as-is vs change
| Piece | Plan |
|---|---|
| Campaign form, review page, confirm guards, test send, delivery page, cancel / retry / copy, templates | **Reuse as-is.** Only the audience part of the form is swapped for a locked summary when the campaign comes from Signals. |
| `CampaignContent` (push / email / WhatsApp fields, per language, variables) | **Reuse as-is.** Push = title, body, image, destination. Email = subject, preview line, body, button. WhatsApp = template name + body + category. |
| `CampaignService`, `CampaignRunner`, `CampaignDelivery`, `CampaignOutbox`, `QuietHours`, caps, cooldowns, `NotificationService` dedupe | **Reuse as-is.** One additive warning in `CampaignService::warnings()` (same list already messaged, 3.3.7). |
| `AudienceSpec` | **Change (additive):** new mode `signals` with its own validation and `describe()` lines. Existing modes untouched. |
| `AudienceResolver` | **Change (additive):** in `candidates()`, a `signals` branch that adds SQL constraints from a new `SignalAudience` class; one new exclusion reason `holdout` (and `not_in_list`). `reachable()` and `limits()` untouched, so opt-outs, caps and cooldowns apply exactly as today. |
| `SignalsController` + the two views | **Change:** channel filter, channel columns, checkboxes, bulk bar, a `select` action. Existing filters, numbers and the call-outcome form stay. |
| `CampaignController::create/store` | **Change (additive):** accept `?selection={uuid}` and take the audience from the stored selection, not from the posted form. |
| New small classes | `App\Services\Signals\SignalAudience` (SQL for a pinned list), `App\Services\Signals\ChannelReach` (channel facts per user + the SQL twin of the reach rule), `App\Services\Signals\SignalSelection` (session store, like `Widgets\Admin\PendingWidgetChanges`). |
| Tables / migrations | **None needed** (3.3.9). |

### 3.3 Design

**3.3.1 Selection model (works for any list size)**
- A selection is a **spec, not a big id list**: `{list: at_risk|leads, scored_on: Y-m-d (pinned), reason | within, channel filter, pick, users, holdout}`.
  - `pick = some`: the ticked rows, stored as user uuids (at most `AudienceSpec::MAX_IDENTIFIERS` = 500).
  - `pick = all`: everyone matching the list + filters on the pinned day (At risk: a SQL constraint, so 2,000 people cost nothing extra).
  - `pick = all_except`: "all matching" and the admin unticked some (at most 500 uuids excluded).
  - **Warm leads is a top 50 by score**, which is not a set filter, so for leads `all` is turned into the 50 uuids at selection time (always `some`).
- **The day is pinned.** A nightly run the same evening does not change who is in the selection (rows are kept 90 days, `churn.keep_days`). At send time people must still be live accounts and reachable; a uuid that is not in that list on that day is dropped and counted as `not_in_list`.
- Stored in the admin session by `SignalSelection::put($spec)` (uuid key, 30 minutes, bound to the admin id), same idea as `PendingWidgetChanges`. The campaign stores the final spec in its `audience` JSON, so review, send, resume and audit all read the same thing.

**3.3.2 Channel facts per user, no N+1**
- `ChannelReach::forUsers(Collection $rows)` for the visible page (25 or 50 rows): 2 queries total (`push_tokens whereIn user_id`, `ChannelOptOuts::forUsers`), plus PHP on the already loaded `phone`, `is_verified`, `email` (added to the page's `select`). Result per user: push yes/no, WhatsApp yes / no phone / not verified / opted out, email yes / no email / opted out. Same rules as `AudienceResolver::reachable`.
- `ChannelReach::constrain(Builder $q, string $channel, bool $want)` = the same rule in SQL, for the channel filter and the counts over the whole list:
  - push: `EXISTS (SELECT 1 FROM push_tokens WHERE user_id = u.id)`
  - WhatsApp: `u.is_verified = 1 AND u.phone LIKE '+91%' AND LENGTH(u.phone) = 13 AND SUBSTR(u.phone, 4, 1) IN ('6','7','8','9')` AND NOT EXISTS opt-out (whatsapp). Portable (MySQL and sqlite), no REGEXP. Users are stored as `+91XXXXXXXXXX`.
  - email: `u.email LIKE '%_@_%._%' AND u.email NOT LIKE '% %'` AND NOT EXISTS opt-out (email).
  - A test asserts SQL twin == PHP rule on fixtures; the build step re-measures on local data (target: the 1 in 25,158 seen with a regex). The PHP rule stays the authority at review and send, so any difference shows up as an exclusion with a reason, never as a wrong send.
- Counts over the full filtered list: one aggregate query, `SUM(CASE WHEN <push> THEN 1 ELSE 0 END)` etc., on the same base query as the page.

**3.3.3 Channel filters (combine with the existing filters)**
- New query params on both pages: `ch[]=push|email|whatsapp` and `match=any|all` (default any), plus `ch[]=none` alone = "no channel at all". Applied with AND on top of `reason` (At risk) or `within` (leads) and the pinned day. Examples: streak broke + push = `reason=streak_broken&ch[]=push`; push AND email = `ch[]=push&ch[]=email&match=all`; push OR email = `match=any`.
- The reason / window chip counts keep their current meaning (whole list); a line under the filters shows the channel counts of the current result: "312 learners. Push 14, email 20, WhatsApp 280, no channel 10."

**3.3.4 Routes and controller methods**
- `GET /admin/signals/at-risk`, `GET /admin/signals/leads`: unchanged names, new optional params (`ch[]`, `match`).
- `POST /admin/signals/select` (`throttle:admin-widgets`, CSRF) -> `SignalsController::select(SelectSignalsRequest)`: validates `list`, `scored_on` (must equal a day that exists in that table), `reason` / `within`, `ch[]`, `match`, `pick`, `users[]` (uuids, at most 500), `channel` (push|email|whatsapp), `segment` (`all_reachable` | `without_push`), `holdout` (`exclude` | `include`); puts the spec in the session; redirects to `admin.notifications.create` with `{channel, selection}`.
- `GET /admin/notifications/{channel}/new?selection={uuid}` (existing route): `CampaignController::create` loads the selection (unknown / expired / other admin = back to Signals with "Your selection expired, select again."), suggests a scenario by reason (3.3.6) and renders `form.blade.php` with `admin.signals._audience-locked` in place of `_audience-fields`.
- `POST /admin/notifications/{channel}` (existing): when a valid `selection` is posted, `store()` replaces `audience` with the stored spec (the posted audience is ignored). Everything after that is the normal phase 164 flow.
- No other route. The review, confirm, cancel, retry and delivery pages are the existing ones.

**3.3.5 Request validation**
- `SelectSignalsRequest` (new FormRequest): whitelists every key, `users.*` = uuid, `ch.*` in the four values, `segment` only for email / WhatsApp, `pick=some` needs 1 to 500 users, `pick=all` refused for leads (turned into the uuids server side).
- `AudienceSpec::validate()` mode `signals`: same checks again (the campaign can be edited later as a draft), plus `scored_on` exists, reason in `SignalsController::REASONS`, within in `churn.lead.windows`.

**3.3.6 Send flow and segmentation**
1. Admin filters and ticks. The bulk bar shows "N selected" and, per channel, how many of them can get it: "Send push (14)", "Send WhatsApp (280)", "Send email (20)". A button with 0 is disabled with the reason shown next to it ("Nobody selected has the app").
2. For email and WhatsApp the bar offers "Everyone selected who can get it" or "Only those who cannot get push" (`segment=without_push`), so the admin can send the push group one message and the rest another, without sending both to the same person. Each send is its own campaign (one channel per campaign, as today); the per-channel caps also apply across campaigns.
3. The form opens with the audience locked: "To: learners from At risk, reason Streak broke, scored 20 Dec 2026, 14 of 312 can get push. Holdout (10 %) left out." with a "Change selection" link back to the same Signals URL.
4. Kind of message (scenario, sets the cooldown) is suggested from the list and reason, the admin can change it: inactive -> `inactive_reengagement`, streak_broken / scores_falling -> `study_resume`, credits_ending -> `upgrade_nudge`, payment_unfinished -> `payment_failed`, exam_done_no_next -> `custom_announcement`, Warm leads -> `upgrade_nudge`.
5. Save draft -> the existing review page (exact count, every exclusion reason with numbers: no app, no verified phone, no email, opted out, cooldown, capped, holdout, not in list) -> test send -> confirm. 500+ people = reason + typed count (existing rule).
6. Feedback = the existing campaign page: Scheduled (with IST time) / Sending / Sent, per-channel outcome counts (push sent / failed / skipped; WhatsApp and email waiting for n8n / handed to n8n / sent / failed / skipped), recipient log, retry. Additive: the Signals page shows a small "Messages sent from this list" box (last 5 campaigns whose audience is this list and day, with status pill and link).

**3.3.7 Duplicate sends**
- Already there: one row per user per campaign (UNIQUE dedupe key), confirm request id, fingerprint, duplicate-content warning, caps, cooldown.
- New: `POST select` with the same spec twice in 30 s returns the same selection uuid; `CampaignService::warnings()` adds "This list (At risk, 20 Dec) already got a WhatsApp message on <date> ("<name>")" when another non-cancelled campaign on the same channel used the same list + day within 7 days, and confirm needs the existing `ack_duplicate` tick for it.

**3.3.8 Holdout, caps, opt-outs for a manual send**
- Opt-outs, caps, cooldowns and quiet hours: **always applied** (existing resolver, no switch).
- Holdout: **left out by default** (`holdout=exclude`), counted as "Kept out for the holdout test". The owner decides (D2) whether an admin may include them.

**3.3.9 Data model**
- No migration. The pinned-day lookups use the existing `UNIQUE(user_id, scored_on)` on both score tables and `push_tokens.user_id` / `notification_channel_opt_outs(user_id, channel)` indexes. The campaign keeps the spec in its existing `audience` JSON. If D2 wants a holdout column on `lead_scores`, that is one additive column; not needed because `ChurnScoreMath::holdout()` gives the same value.

**3.3.10 Permissions and security**
- Same as the Signals and Notifications pages: `admin.auth` (active admin), CSRF on every POST, `throttle:admin-widgets` (20/min per admin) on `select`, uuids only in URLs and forms, selection bound to the admin id in the session, server-side whitelist of every key, masked contacts on the review page (existing), phones on the Signals page as today (no new exposure). Audit: the existing campaign `create` / `confirm` rows already store the audience snapshot; `create` also gets `details.from_signals = {list, scored_on, filter, pick, count}`.

**3.3.11 UI (reusing existing admin classes only, no new colours)**
- Desktop: a first table column with a 44 px checkbox per row and "Select this page" in the header; channel tags per row in the learner cell (existing `$tag` pill: Push, WhatsApp, Email; muted text "no email" / "opted out"); channel filter chips in the existing `$chip` style next to the reason / window chips, plus an "Any of / All of" two-option switch; a sticky bulk bar at the bottom in the style of the existing sticky pagination bar: "14 selected on this page. Select all 312 matching." then the three buttons and the segment choice.
- 390 px: the table already stacks (`tbl stack`); the checkbox sits in the learner cell next to the name with a full 44 px label; the bulk bar stacks its buttons full width, stays at the bottom, and the list gets bottom padding so the bar never covers the last row; the "Log a call" form on leads stays as it is.
- **HTML gotcha:** Warm leads rows already contain their own `<form>` (Log a call) and forms cannot nest, so the checkboxes and the bulk bar use the `form="signals-bulk"` attribute pointing at one form outside the table.
- A small inline script (precedent: `admin/settings/index.blade.php`, `admin/exams/*`) counts ticked rows and fills the per-channel numbers from `data-` attributes. Without script the checkboxes still post and the counts are computed on the next page; nothing depends on the script for correctness.
- States: nothing selected (bar hidden, a one-line hint "Tick learners to message them"); 0 reachable on a channel (button disabled + reason); scoring off or no scores (bar hidden, existing notice); selection expired (message on the Signals page); list empty after a channel filter ("Nobody here can get push. Try Any of.").
- Admin copy is English-only Blade (no translation files in the admin panel). Visible strings to add: "Select this page", "Select all {n} matching", "{n} selected", "Send push ({n})", "Send WhatsApp ({n})", "Send email ({n})", "Everyone selected who can get it", "Only those who cannot get push", "Can be reached by", "Any of", "All of", "No channel", "Nobody selected has the app", "Nobody selected has a verified WhatsApp number", "Nobody selected has an email address", "Your selection expired, select again.", "Kept out for the holdout test", "Not on this list that day", "Messages sent from this list". The message content itself stays en / hi / mr through the existing content fields. Learner-facing text must say "Clear Cutoff" with a space (note: the existing email footer in `CampaignContent::FOOTER` says "ClearCutoff"; fix in this phase only if D7 says yes).

### 3.4 Build plan (small safe steps, each tested before the next)
- [x] S0 Baseline on `main`: run the sqlite set (AdminSignalsLeadsFilterTest, AdminPanel, AdminWidgets, Notification* sqlite tests) and the MySQL scratch `AdminNotificationsTest`; record pass / fail. Screenshot both Signals pages (desktop + 390 px) after a `signals:run --force` on the scratch DB.
- [x] S1 `ChannelReach` (PHP facts + SQL twin) + unit tests that both agree on fixtures (valid, `+91` with 5 first digit, 10 digits without +91, unverified, opted out, emails with space / no dot).
- [x] S2 Channel badges and channel filters (`ch[]`, `match`) and channel counts on both Signals pages. Read-only; no send yet. Check query count per page (target: existing queries + 3).
- [x] S3 `SignalAudience` + `AudienceSpec` mode `signals` + `AudienceResolver` branch + reasons `holdout`, `not_in_list`. Tests: chunk walk equals the page result; pinned day; all / some / all_except; holdout; existing modes byte-identical (existing tests green).
- [x] S4 `SignalSelection` + `SelectSignalsRequest` + `POST /admin/signals/select` + `CampaignController::create/store` selection support + `_audience-locked` partial.
- [x] S5 Checkboxes, select all matching, bulk bar, segment option, inline script, `form=` attribute on leads; `npm run build:admin`.
- [x] S6 Same-list warning in `CampaignService::warnings()`, "Messages sent from this list" box, audit `from_signals`.
- [x] S7 Full flow on the scratch DB with `NOTIFY_PUSH_DRIVER=log` (push sent to fake tokens, WhatsApp / email rows pending in the outbox, claim simulated in tinker), break-it pass, BE `CLAUDE.md` section, this doc updated.

## 4. Progress / completed changes
- 2026-12-22: read-only audit of backend `main` (`94706d8`) and this plan. No code, no migration, no branch. Temporary read-only PHP scripts were run locally to count users / tokens / emails and compare SQL vs PHP reach rules; they were deleted afterwards and wrote nothing.
- 2026-12-22: built on BE `feat/signals-bulk-messaging`, one commit per step, no migration, no new table, no env var, no package:
  - `4216687` S1 `App\Services\Signals\ChannelReach`: PHP rule (same words as the review page) and its SQL twin. On the 25,158 local users the two agree for push, WhatsApp and email (0 mismatches, read-only tinker).
  - `a0a7395` S2 channel pills per row, "Can be reached by" chips (`ch[]`, `match=any|all`, `none` = no channel) on both pages, kept by the reason / window chips; the counts line of the whole filtered list is shown before anything is ticked (one SQL scan); the Excel download follows the same filter (same query builder, filename suffix, audit details `ch` / `match`).
  - `cc30c46` S3 `SignalAudience` + AudienceSpec mode `signals` (accepted only from the server) + `AudienceResolver::signalCandidates` with the reasons `not_in_list`, `holdout`, `has_push`.
  - `6d8c13d` S4 `POST /admin/signals/select` (`SelectSignalsRequest`), `SignalSelection` (admin session, 30 min, same admin only, same post within 30 s = same id), the message form with the audience locked and "Change selection", one draft per selection (`Cache::lock` + marker).
  - `651037f` S5 tick box per row (44 px), "Select this page", "Select all N matching" (At risk past one page), sticky bulk bar: Send push (n) / Send WhatsApp (n) / Send email (disabled, "Email sending is not set up yet"), "WhatsApp and email go to" everyone / only those who cannot get push, "Include holdout learners". One `#signals-bulk` form outside the table (`form=` attribute), so the Warm leads "Log a call" forms never nest. `admin.css` rebuilt (two new utility classes).
  - `88bc8ac` S6 same-list warning: the confirm needs the "send this one too" tick when the same list and day already got a confirmed message on that channel in 7 days; "Messages sent from this list" box (last 5, status + link) on both pages; audit `create` details carry `from_signals`.
  - `e1c83a8` D7 email footer says "Clear Cutoff" in en / hi / mr.
  - `ed3899e`, `2d1903b` after the coordinator's browser pass: the bar and the locked form say why the number is lower ("71 selected (6 holdout learners left out)", "52 of 71 can get a push (6 holdout learners left out)"); a Signals form shows "Back to Signals" instead of the Push / Email / WhatsApp tabs (they dropped the selection; segments are per channel); the whole-list and holdout-less counts come from one scan; on Warm leads the bar is the sticky bar itself.
  - `b6a43f6` S7 scheduled-send test and the BE `CLAUDE.md` section "Signals messaging (phase 176)".
- Extras (small, beyond the ask): (1) a suggested, editable text per reason in en / hi / mr with the matching scenario (`SignalSuggestions`; WhatsApp gets template name `signals_<reason>`, which still needs Meta approval); (2) a muted line per row saying why a channel does not reach the learner ("Push: no app, WhatsApp: number not verified, email: no email"); (3) the Excel filename and audit follow the channel filter.
- Spec changes made on the way: the separate MySQL scratch run was replaced by sqlite `:memory:` flow tests (safety rule for this build: no test against MySQL); `ScenarioCatalog` copy still says "ClearCutoff" (out of scope, follow-up).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-22 | ✅ D1 The request says "modal". The admin panel has no modal; the Channel page is a full page form + review page. Use that page with the audience locked? **Recommended: yes** (one form, every guard reused, works on phones). | User: accepted default |
| 2026-12-22 | ✅ D2 Holdout learners (10 %, phase 161 D3 still open): leave them out of manual sends? **Recommended: left out by default, with a tick box to include them.** | User: accepted default |
| 2026-12-22 | ✅ D3 WhatsApp "custom text": Meta allows free text only within 24 h after the learner wrote to us, and we do not track that. Offer only template messages for now? **Recommended: templates only.** | 📞 client; User accepted default; client still to confirm |
| 2026-12-22 | ✅ D4 WhatsApp "Template ID": today the campaign stores the Meta template name; AuthKey uses a numeric `wid`. Which one does the admin type, and who keeps the list of approved templates? **Recommended: keep the name (what n8n gets today); n8n maps name to wid; add a wid field only if n8n cannot.** | 📞 client; User accepted default; client still to confirm |
| 2026-12-22 | ✅ D5 Email: show the Send email button while email cannot actually go out (n8n outbox workflow not built, CC-184 domain not ready)? **Recommended: show it disabled with "Email sending is not set up yet" until n8n confirms a real test email arrived.** | 📞 client; User accepted default; client still to confirm |
| 2026-12-22 | ✅ D6 Caps and cooldowns for manual Signals sends: same as every admin campaign (push 3/day, WhatsApp 1/day, email 1/day)? **Recommended: yes, no override.** | User: accepted default |
| 2026-12-22 | ✅ D7 Fix the email footer brand name to "Clear Cutoff" in this phase? **Recommended: yes, one line, en / hi / mr.** | User: accepted default |

## 6. Blockers / risks
- ⚠️ **Nothing to select yet:** scoring is OFF and both score tables are empty locally; production status unknown. Needs `signals:run` on (phase 161 next steps) before this is useful.
- ⚠️ **Production scheduler not verified.** Without `schedule:run` (or `notifications:run-campaigns`) as a Coolify scheduled task, a confirmed message never starts. The campaign page shows "runner last ran"; check it after deploy.
- ⚠️ **WhatsApp and email depend on n8n's outbox workflow, which is not built.** Messages wait (cancel works) until it is. WhatsApp also needs a Meta-approved template per name and language; marketing templates need opt-in; Meta can pause a number that gets many blocks.
- ⚠️ **Email readiness:** per the owner, CC-184 says sending from the clearcutoff.in domain is not ready (not checked in Jira by this run). Only about 5 % of users have a valid email and none are verified, so bounces are likely; no unsubscribe page.
- **Spam / blocks:** At risk learners are already drifting; too many messages push them to block or uninstall. Mitigated by caps, cooldowns, quiet hours, the same-list warning and the typed count for 500+.
- **Wrong recipients:** the pinned day + server-stored selection + review page with samples + not_in_list exclusion stop a stale or tampered list from widening the audience. Any admin can still message everyone (no roles; existing decision).
- **Double sends:** covered by the UNIQUE dedupe key per campaign, confirm request id, the segment option (push group vs rest), caps across campaigns and the same-list warning. Two separate campaigns on the same channel can still reach the same person if caps allow it (by design; the warning asks first).
- **Cost:** push is free (Expo); WhatsApp costs per template message (marketing category costs more than utility); email cost depends on the provider n8n uses. The review page count is the number to read before confirming.
- **Counts:** the Signals page counts use the SQL twin of the reach rule and do not include caps / cooldown / opt-outs-after-selection; the review page number is the exact one. The UI must say so ("The review page shows the final number").
- In-app list: WhatsApp / email campaign rows also show in the learner's in-app notification list (phase 164 decision, unchanged).

## 7. Dependencies / packages added
None planned: no package, no env var, no migration, no new scheduled task (reuses `notifications:run-campaigns`). Needs from others: the n8n outbox workflow (WhatsApp, email), approved Meta templates, email domain setup (CC-184), production scheduler task, scoring switched on.

## 8. Tests and verification
Run 2026-12-22 (BE branch, sqlite `:memory:` only, nothing sent: push driver `log`, `Http::fake()` + `Http::assertNothingSent()`):
- New: `SignalsChannelReachTest` 4, `AdminSignalsChannelFilterTest` 7, `SignalsAudienceTest` 8, `AdminSignalsSelectionTest` 11, `AdminSignalsBulkBarTest` 4, `AdminSignalsMessagingFlowTest` 8 (draft -> review -> confirm -> runner; push only to the selection and only once; WhatsApp `without_push` to the outbox as pending; same-list tick; deleted / opted out / capped at send time; one confirm per request id; scheduled send waits for its time; D7 footer).
- With the existing related tests (Signals, settings, notifications API, admin panel, widgets): 225 passed, 36 skipped (the MySQL-only `AdminNotificationsTest` and other MySQL-only cases skip on sqlite). Baseline before the change: 138 passed, 17 skipped. `pint --test` clean on the 21 changed PHP files.
- Real local data, read-only tinker (scores made by the owner with `signals:run --force`): At risk page 9 queries, about 50 to 140 ms SQL, 160 to 380 ms page (noisy laptop); whole list 1,828: push 474, WhatsApp 1,756, email 299, no channel 69, SQL twin = PHP rule on all 1,828. Streak broke, push: pre-form 71 picked, 52 can get a push; review 71 matched, reach 52, holdout 6, no app 19 (pre-form = review). Warm leads 6 months: 154, 9 to 10 queries, about 10 to 20 ms SQL.
Original plan, for reference:
- **sqlite `:memory:` (run locally, never touches `clearcut`):** new `tests/Feature/AdminSignalsBulkMessagingTest.php` on the `p142Boot` pattern, creating `user_churn_scores`, `lead_scores`, `push_tokens`, `notification_channel_opt_outs`, `notifications`, `notification_campaigns`, `widget_audit_log` in the test. Cases: login required on every new route; channel badges per row (push / no app; WhatsApp verified / unverified / bad number / opted out; email valid / invalid / opted out); filters push, email, push AND email, push OR email, none, each combined with a reason and with `within`; counts = rows; select some / all / all_except; leads `all` becomes 50 uuids; more than 500 uuids refused; a uuid not on the list that day = `not_in_list`; pinned day after a new nightly row; holdout excluded and counted; segment `without_push`; selection of another admin or expired = refused; posted audience ignored when a selection is given; campaign draft writes no `notifications` row; query count of the page with 25 rows; existing Signals tests unchanged.
- **MySQL scratch `clearcut_p132_test` (rolled back, as `AdminNotificationsTest`):** full flow with `notifications.push_driver=log` and `Http::fake()` + `Http::assertNothingSent()`: confirm -> runner -> push rows for the selection only, in the learner's language; WhatsApp / email rows pending in the outbox; a second confirm = no new rows; same-list warning needs the tick; caps from an earlier campaign exclude a learner; quiet hours. The JSON path queries (`delivery_status->...`) and REGEXP-free predicates are checked here on real MySQL too.
- **Browser (scratch DB server, temporary admin + learners, deleted afterwards):** both pages at 1366 and 390 px; tap every checkbox and button in empty / disabled states (something visible happens); double click on Send = one selection, one draft; the bulk bar never covers the last row; leads "Log a call" still saves; review numbers equal the seeded data; `scrollWidth` at 390 px.
- [x] Baseline measured on the OLD code (existing tests 138 passed / 17 skipped; page query count; screenshots by the coordinator's browser pass)
- [x] Break-it pass done (DEVELOPMENT_RULES §8.1), each one a test: double submit (same selection id; second Save opens the first draft; confirm runs once per request id), expired selection, another admin's selection, selection for another channel, tampered POST (posted audience ignored; `mode=signals` typed into the normal form refused), 501 uuids, bad uuid, bad channel, empty selection, list scored again, 0 reachable per channel, deleted learner, holdout, opt-out, cap, numbers vs a direct DB count, existing AudienceSpec modes unchanged.
- [ ] **Not verified:** a real push on a phone; a real WhatsApp or email (n8n outbox workflow not built; email switched off); Meta approval of the `signals_<reason>` templates; the new flow tests on MySQL (they run on sqlite only; the resolver SQL was exercised read-only on MySQL through tinker); the bulk bar script beyond `node --check` and the coordinator's desktop browser pass (no 390 px or real phone check by me, no automated JS test); two truly parallel Saves (lock tested one after the other); production scheduler; production list sizes; CC-184 in Jira.

## 9. Next steps
1. User reviews the BE branch (390 px pass of both Signals pages and the locked form still to do), then merge and push only on the user's go-ahead.
2. Client confirms D3 to D5; get the `signals_<reason>` WhatsApp templates approved (or pick existing approved names in the form).
3. Turn email on (`notifications.admin.signals_email_enabled`) only after n8n sends a real test email and CC-184 is done.
4. Follow-up: "ClearCutoff" in `ScenarioCatalog` copy.

## 10. 176b exam filter and extras (2026-12-22)
**Branch:** BE `feat/signals-exam-filter` from `main` (`3c93852`), 5 commits, not merged, not pushed. No migration, no new table, no env var, no package.

**How a learner maps to an exam:** the `exam_id` the nightly run already stores on each score row (`user_churn_scores` / `lead_scores`). It is `SignalReader::mainEnrolment`: the one course the learner uses most (paid first, then the newest access or enrolment). A learner with several courses counts under that one exam only, which is also the exam shown on the row and in the Excel. Learners with no course have no exam; they show only when no exam is picked. Local data, latest At risk day: HTET 1,413, CTET 298, MAHATET 66, RRB NTPC 26, a few small ones. The HTET + CTET filter gives 1,711, which matches a direct count.

Built:
- `4151015` exam filter (`App\Services\Signals\ExamFilter`): exam chips on both pages, each with its row count under the other filters (one GROUP BY query). The top 6 exams are shown and the rest fold into "More exams". One or more exams can be picked, ANDed with the reason / window / channel filters. Input is checked: unknown or deleted exam ids are dropped, only digits are read, at most 40 values are read and 20 are kept, and the request rules also apply to `POST /select` and to the stored audience. The filter is carried through:
  - pagination
  - the reason, window and channel chips
  - the counts line ("(Push, HTET and CTET)")
  - "Select all matching": the spec stores `exam_ids`, and the resolver applies it in `SignalAudience::constrain`, so a ticked learner of another exam is counted `not_in_list`
  - the locked form and the review ("From Signals: At risk, Streak broke, HTET and CTET, scored ...")
  - Change selection / Back to Signals
  - the Excel note "Exam filter: ...", the filename (`-htet-ctet`) and the audit row (`exam_ids` + `exams` names)
  - the "Messages sent from this list" box
- `9ac6732` extra (a), exam date: each row gets an "exam in N days" tag and the Excel a "Days to exam" column. There are "Exam date within 30 / 60 / 90 days" chips with counts (`soon=`, also stored in the selection). The date is the Cutoff Meter one (`exams.metadata.exam_date`; unknown or past = no date). The page says how many exams on the list have a known date. Locally only HTET has a date (4 days), so the chips are honest but small for now.
- `e4dea57` extra (b), results: under every sent message in the box, one line shows:
  - delivery (`CampaignStats::counts`)
  - "studied again" (a `user_streaks` day from the send day up to 7 days after; the send day counts, so a learner who studied before the message that day counts too)
  - "paid" (a successful `transactions` row in the same window)
  - for At risk lists, the same numbers for the holdout learners of the same list, day and filters, who got nothing. This is only shown when there are at least 20 of them, is labelled "a rough comparison, not a strict test", and says "first N of 7 days" while the window is still running.

  The line is computed with one query per group and kept 15 minutes per campaign. On local MySQL the holdout group query took 19 ms for 185 learners (read-only).
- `32a832c` owner's ask: "Joined 12 Oct 2026 (3 months ago)" on both lists (`users.created_at` in IST, read in the same list query) and a "Joined" column in both Excel files.

Skipped (c), saved segments: every filter is already in the page URL, so a browser bookmark saves a combination today. A shared list of saved segments needs a place to store them (a new table, or `settings` rows used as storage) and a decision on who can see or delete them, so it was not built.

Tests (sqlite `:memory:` only, nothing sent):
- `AdminSignalsExamFilterTest` 8, covering chips and counts, AND with reason/channel, leads, bad and tampered ids, Excel + audit, select all, form, review and sent box, a stored audience with a bad id, query count, exam date window, and joined.
- `AdminSignalsResultsTest` 3, covering not sent yet, the 7-day numbers next to the holdout, and partial days with a holdout that is too small.
- With the Signals and Notifications related set: 224 passed, 36 skipped (MySQL-only); the Signals set alone 73 passed. Pint clean on the changed files.

Speed on local data (read-only tinker, page with render; times noisy on a busy laptop):
- At risk 1,828: 10 queries, 70 to 140 ms SQL.
- HTET + CTET 1,711: 11 queries, 70 to 260 ms SQL.
- Streak broke + HTET + push: 10 queries, 12 to 28 ms.
- Warm leads 6 months + HTET: 11 queries, about 15 to 45 ms.

The added queries are the exam list (once per request) and the exam chip counts. The result line adds about 2 queries per sent message the first time, then 0 for 15 minutes.

- [ ] **Not verified (176b):**
  - the pages in a browser (chips wrapping and "More exams" at 390 px, the tags); the coordinator checks in Chrome
  - the result line on MySQL with a real sent campaign (the SQL ran read-only on MySQL for the holdout group only; the delivery part reuses `CampaignStats`, which is MySQL-only, and is tested on sqlite with a stand-in `JSON_UNQUOTE`)
  - whether `user_streaks` is written for every kind of study (it is what Signals already treats as an app day)
  - exam dates for exams other than HTET (empty locally)
  - how the filters feel to use at production list sizes

## 11. 176c message history (2026-12-22)

Backend branch `feat/signals-message-history` (from main 2e142ba). Not merged, not pushed. Commits: `0d63d49` (index migration), `bdf00cf` (history, filter, Excel), `25ade84` (backend CLAUDE.md note).

**Question from the owner:** does Signals know who was already messaged, and when? Before 176c it did not show it. The data was already there, so no new table was made.

### Where the data comes from

The existing `notifications` table already holds one row per learner per message (rule 129b, see the `CampaignDelivery` docblock). It is written by admin campaigns and by the automatic messages (daily task reminder, continue learning, and so on). Fields used: `receiver_id`, `type`, `channels` (JSON list), `delivery_status` (per channel status), `title`, `created_at`, `deleted_at`, `dedupe_key`. Locally it has about 10,000 rows, and nearly all of them are `["push", "web"]`.

### What counts as "messaged" (decision)

- Counted: a row whose `channels` has push, whatsapp or email. It does not matter who sent it, so automatic reminders count too. The learner got them, and the campaign caps count them as well.
- Not counted:
  - in-app only rows (`["web"]` and nothing else)
  - test sends (type `test`, or a dedupe key starting `campaign-test:`)
  - soft-deleted rows
- Time is `created_at`, the moment the message row was made. A scheduled campaign makes its rows when it sends, so the time is right for those too.
- The page says this under the chips: "Push, WhatsApp or email from Clear Cutoff, automatic reminders included. In-app only and test messages are not counted."

### What the admin sees

- **Row line** on At risk and Warm leads, for example "Last message: Push, 3 days ago, Daily task reminder. 8 messages in the last 7 days", or "Never messaged".
  - When the last message is still queued it says "(still waiting)".
  - When every channel failed or was skipped it says "(not delivered)".
  - The status comes from `delivery_status` for that row's real channels.
- **Filter chips** "Messaged":
  - Never
  - Not in the last 3 days
  - Not in the last 7 days
  - Not in the last 14 days
  - In the last 7 days
  
  Each chip shows its count, worked out with every other filter on and this one off.
  - The filter is ANDed with reason / window, exam, exam date and channel.
  - It is kept on pagination, on all the other chips' links, on the Excel link and in the bulk form.
  - Click the active chip again to clear it.
- **Selection:** `msg` is posted with the bulk form and validated (one of the five, with a plain error message otherwise). It is stored in the spec as `messaged` and checked again at every count, review and send, relative to that moment. If someone gets a message after the selection, they drop out at send time, and the review number shows it (this is tested). The locked form and the review page say "Messaged: not in the last 7 days (checked again when it is sent)". A stored spec with any other value is refused by `AudienceSpec`.
- **Excel** (both files): new columns "Last message at" (IST), "Last message channel" (with "(waiting)" or "(not delivered)"), and "Messages in last 7 days".
  - A note line names the filter.
  - The filename gets `-messaged-<value>`.
  - The audit row gets `messaged`.
- The "Messages sent from this list" box was not changed, and neither was any sending logic.

### Numbers on local data (read-only)

The At risk list has 1,828 learners:

| Messaged filter | Learners |
|---|---|
| Never | 1,360 |
| Not in the last 3 days | 1,828 (the newest local message is from 18 Dec) |
| Not in the last 7 days | 1,364 |
| Not in the last 14 days | 1,360 |
| In the last 7 days | 464 |

With HTET only: never 1,032, in the last 7 days 378. Warm leads 6 months (154): never 98, in the last 7 days 56. The single-query chip counts were checked against separate `COUNT(*)` queries and gave the same numbers.

### Index (one migration)

`database/migrations/2026_12_22_100000_add_receiver_created_index_to_notifications.php` adds `notifications_receiver_created_idx (receiver_id, created_at)`.
- It checks `Schema::hasIndex` first, so running it again does nothing.
- `down()` drops the index only if it exists.
- `(type, created_at)` was **not** added. EXPLAIN shows that every query here starts from a set of learners (`receiver_id IN …` or one learner per row), so an index that starts with `type` would not be used.

EXPLAIN on local MySQL, before and after. Only this migration was run locally.

| Query | Before | After |
|---|---|---|
| Page history (25 ids, grouped) | range on `receiver_id` fk, 260 rows, ~5 ms | same plan, ~4 ms (it reads every message of 25 people anyway) |
| Chip counts on the 1,828 list | `ref` on the `receiver_id` fk, ~10 rows per learner | same `ref` lookups |
| `quiet7` filter count on the 1,828 list | `ref` on the fk, "Not exists", ~42 ms | same, ~47 to 50 ms |
| AudienceResolver cap query (1,000 ids, push, 7 days) | **full index scan, 9,649 rows, ~60 ms** | **range on the new index, 2,493 rows, ~40 ms** |
| AudienceResolver cooldown query (1,000 ids, type, 3 days) | **full index scan, 9,649 rows, ~75 ms** | **range on the new index, 1,000 rows, ~22 ms** |

The Signals queries are already well served by the `receiver_id` foreign key at local size, because each learner has only about 10 rows. The new index is what the campaign caps and cooldown needed: their date limit now narrows the read. As the table grows (every daily reminder adds a row per learner), the "since" part of the filters will use it too.

The first version of the chip counts used five `EXISTS` checks per learner and took about 240 to 370 ms. It was changed to one `MAX(created_at)` lookup per learner, bucketed in SQL, which takes about 30 to 50 ms.

### Page cost (local, the second of two runs, rendered in tinker)

| Page | Queries | SQL | Total |
|---|---|---|---|
| At risk, no filter | 13 | 96 ms | 133 ms |
| At risk, `msg=quiet7` | 12 | 132 ms | 167 ms |
| At risk, `msg=never` | 12 | 159 ms | 194 ms |
| At risk, `msg=recent7` + HTET | 13 | 128 ms | 165 ms |
| Warm leads 6 months | 14 | 19 ms | 92 ms |
| Warm leads 6 months, `msg=quiet7` | 13 | 20 ms | 85 ms |

That is three more queries than before (chip counts, plus two for the row history). The test cap went from 11 to 14.

### Production migration (the owner runs it)

- Run only this migration, off-peak, from the backend terminal: `php artisan migrate --path=database/migrations/2026_12_22_100000_add_receiver_created_index_to_notifications.php --force`. A normal deploy `migrate` would also run it.
- Local table: about 10,000 rows, 9.5 MB data plus 5.5 MB indexes. It took 0.34 s. Production size is not known here. Check it first with `SELECT COUNT(*) FROM notifications;`.
- The table grows by roughly one row per active learner per automatic reminder per day.
- MySQL 8 adds a secondary index online (InnoDB online DDL, writes keep going). On a table of a few million rows, expect seconds to a few minutes, plus extra disk about the size of the new index.
- To undo: `php artisan migrate:rollback --path=…same path…`.

### Tests

- New: `tests/Feature/AdminSignalsMessageHistoryTest.php`, 6 tests, sqlite `:memory:`. It covers:
  - the row line, including the in-app only, test and deleted rows being left out, and the waiting state
  - two queries per page
  - chip counts and the filter ANDed with channel
  - links and the hidden form field
  - a selection stored and re-checked at send time
  - bad values (posted and stored)
  - both Excel files, with the note, filename and audit
- `Phase142Fixtures` now also creates `notifications`.
- Related set: 207 passed, 36 skipped (MySQL-only), 0 failed. Pint was run on the changed files.

### Skipped, and why

- No per-channel "last push / last WhatsApp / last email" columns. The row line shows the channels of the last message. Locally almost every message is push + web, so three columns would mostly repeat each other. This is easy to add later from the same two queries if WhatsApp or email volume grows.
- No `(type, created_at)` index, because no query here would use it (see above).
- The cooldown of a scenario is not shown per row. The campaign review already counts it.

### Not verified

- The pages in a browser: chip wrapping at 390 px, and the row line length on a phone. The coordinator checks in Chrome.
- Production table size and how long the index build takes there.
- Message history for WhatsApp and email at real volume (locally there are 3 WhatsApp rows and 2 email rows).
- Whether every sender writes `created_at` at send time for scheduled automatic messages. Phase 164 campaigns do. The automatic reminders were not traced end to end.
- Timezone edges of "today" or "N days ago" around IST midnight.
