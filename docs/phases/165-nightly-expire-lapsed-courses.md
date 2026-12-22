# Phase 165 — Nightly expiry of lapsed paid courses (00:00 IST)

**Tickets:** (new, from user)
**Repos:** BE
**Branch:** BE `fix/expire-lapsed-enrollments` (commit `99990e5`) and `fix/expire-lapsed-payment-cover` (commit `82c91ad`), both merged into BE `main` and on `origin/main`.
**Created / start date:** 2026-12-09
**Status:** Done and live (checked 2026-12-22). The Coolify scheduled task `enrollments-expire-lapsed` is enabled (`30 18 * * *` UTC = 00:00 IST) and ran successfully every night from 2026-12-09 to 2026-12-21 (13 runs, 0 to 33 courses expired per night, 9 on 2026-12-21). 112 active enrollments have no `valid_till` and are left alone on purpose.

---

## 1. Problem / objective
Courses stayed `active` after the paid period ended: QR payments were activated by hand with `valid_till` NULL (code treats NULL as "keep access"), and subscriptions that stopped renewing but never got a cancel event stayed `active`, which protected the course from expiry forever. Wanted: one nightly job at 00:00 IST that expires every course whose paid period is over.

## 2. Scope
- **In:** command `enrollments:expire-lapsed [--dry-run]`, scheduled 00:00 IST; `EnrollmentAccessService::expire()` — a subscription only protects a course while its paid cycle (`current_end`) is not older than the 3-day grace (or has no cycle yet); old `CheckExpiredSubscriptionsJob` schedule removed (class kept).
- **Out:** rows with NULL `valid_till` are never touched (the user has dated them by hand); no change to the app's access check (`hasPaidAccess` already treated these rows as expired); no new payment record for QR payments; no admin "manual activate" screen.

## 3. Rule (one rule for all payment kinds)
`status = active` AND `valid_till + 3 days` has passed AND no subscription that can still charge → `expired`. `valid_till` is set from the paid period when the payment lands (autopay cycle, 30 days one-time, 6 / 12 / 15 months), so cancelled subs, stalled "active" subs, one-month, one-year and manual dates all fall under it.

## 4. Progress
- [x] `ExpireLapsedEnrollments` command, `routes/console.php` schedule (00:00 Asia/Kolkata, `withoutOverlapping(30)->onOneServer()`).
- [x] `expire()` renewing filter + 6 tests in `AccessAuthorityTest`.
- [x] Production: Coolify scheduled task for `php artisan enrollments:expire-lapsed` at 00:00 IST (the Laravel scheduler does not run in prod). Enabled, 13 successful runs (read 2026-12-22).
- [x] Deploy: merged and pushed with BE `main` (including `82c91ad`, which never expires a course that a successful payment still covers today).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-09 | Grace | Keep 3 days (user) |
| 2026-12-09 | Rows without payment/subscription | User has set `valid_till` on all; logic is on `valid_till` only (user) |
| 2026-12-09 | Rollout | Runs live nightly, no dry-run phase; replace/reuse the old job (user) |
| 2026-12-09 | Old job | Replaced by the new command (user) |

## 6. Blockers / risks
- Live check on 2026-12-09: users 13436, 15045, 17285 stayed `active` past `valid_till` + grace only because their subscription status was `active` — exactly what the new filter changes.
- Without a prod scheduler/Coolify task the command never runs.
- Pass 1 of the old job (no grace for cancelled subs, guard `log` mode) is gone; cancelled subs now also get the 3-day grace.
- 6252 has `valid_till` 2027-10-29 (looks wrong) — not touched by this change.

## 7. Dependencies
None (no packages, no migrations, no env vars).

## 8. Tests and verification
- `DB_CONNECTION=mysql DB_DATABASE=clearcut php artisan test --filter=expire-lapsed` — 6 passed (DatabaseTransactions, rolled back).
- Whole `AccessAuthorityTest`: 32 pass, 3 fail — the same 3 fail on `main` without this change (they count every row of the shared local DB; they need a scratch DB).
- `php artisan enrollments:expire-lapsed --dry-run` on local: "Would expire: 146; 155 active rows without valid_till left alone". Pint clean.
- Production runs read 2026-12-22 from the Coolify task history: all 13 succeeded. Not verified: whether each expired course was correct on a case by case basis (only the counts were read); the 112 enrollments without `valid_till` still need a date from the team.
