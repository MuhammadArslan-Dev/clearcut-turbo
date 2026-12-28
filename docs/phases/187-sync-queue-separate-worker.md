# Phase 187 — Separate sync queue and worker process (OTP never waits for a data sync)

**Tickets:** (new, from user)
**Repos:** BE (`clearcutoff-main-backend`, Coolify resource `clearcut-backend-queue-worker`)
**Branch:** `feat/sync-queue-supervisor` (backend) — merged to `main` and pushed 2026-12-28, branch deleted
**Created / start date:** 2026-12-28
**Status:** Completed — live. Both worker processes run; a real question sync ran on the new worker (3 chunks, no failure). Not verified: a sync and an OTP at the same moment.

---

## 1. Problem / objective
Every queued job (OTP SMS/WhatsApp, push, Amplitude, Sentry, webhooks, and all data syncs) sat on the `default` queue (database driver) with one `queue:work` process and no `--queue` flag. The queue is first in, first out, so an OTP job queued after a sync waited behind every 1000-row sync chunk (chunk timeout 120 s, `SyncQuestionsNewJob` 1800 s, `SyncDatabaseTableJob` 3600 s). Goal: data syncs get their own queue and process, OTP stays fast.

## 2. Scope
- **In:** `sync` queue for the 7 sync jobs and the question-sync batch; supervisor in the existing worker image running two `queue:work` processes (`default`, `sync`).
- **Out:** a second Coolify app or clone (rejected: another image and more server resources), Laravel Horizon / Redis (no Redis on the server, needs `pcntl`+redis extension and a queue migration), a separate `otp` queue, adding `pcntl`.

## 3. Implementation plan
- [x] `$this->onQueue('sync')` in the constructor of `SyncQuestionsNewJob`, `SyncQuestionsJobNew`, `SyncQuestionsJob`, `SyncContentChunkJob`, `SyncTopicContentJob`, `SyncTopicsChunkJob`, `SyncDatabaseTableJob`; `->onQueue('sync')` on the `Bus::batch` in `SyncQuestionsNewJob`.
- [x] `supervisord.conf` (new): `worker-default` (`--queue=default`, `stopwaitsecs=60`) and `worker-sync` (`--queue=sync`, `stopwaitsecs=300`), logs to stdout/stderr.
- [x] `Dockerfile.queue-worker`: install `supervisor`, copy the config, `CMD supervisord -n -c ...`.
- [x] `tests/Unit/SyncJobsQueueTest.php`: 7 jobs on `sync`, OTP job on default, config names both queues.
- Not changed on purpose: `RefreshTopicTrendsJob` (small, stays on `default`); `public $queue = ...` is never used (it fatals in this app, use `onQueue()` in the constructor).

## 4. Progress / completed changes
- 2026-12-28: backend commit `a9eb0a7`, merge `745276a`, pushed `189ab50..745276a`.
- 2026-12-28: Coolify deploys finished (main backend 09:36 UTC, worker 09:38 UTC). Worker logs: supervisord started, `worker-default` and `worker-sync` both RUNNING, restart count 0.
- 2026-12-28 15:13-15:15 IST: user ran a question sync. `SyncQuestionsNewJob` 17 s, three `SyncQuestionsJobNew` chunks (40 s, 38 s, 12 s), then `RefreshTopicTrendsJob` 0.4 s, all DONE.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-28 | Clone the worker app per queue? | No, wasteful (user) |
| 2026-12-28 | Supervisor in the one container vs Horizon vs compose | Supervisor, as Coolify's Laravel guide recommends (user approved) |
| 2026-12-28 | Production queue driver | `database` (user) |

## 6. Blockers / risks
- ⚠️ A deploy or restart while a sync runs can cut the running job (container stop). `SyncQuestionsNewJob` has `tries=1`, so rerun that sync. Deploy when no sync is running. `stopwaitsecs=300` gives a running job up to 5 minutes.
- Image has no `pcntl`, so `$timeout` values are not enforced and a stop is not graceful. Adding `pcntl` would start enforcing timeouts (chunks 120 s) and could kill long syncs; decide separately.
- `retry_after` for the database queue is 90 s, shorter than the long sync jobs. Safe today with one `worker-sync` process, but do not add a second sync worker without raising it.
- Sync jobs already queued on `default` before the deploy run on `worker-default`.
- Coolify "Start Command" field on the worker app still shows the old `queue:work` line. It is ignored (Dockerfile `CMD` wins); clear it to avoid confusion.
- `ProcessAnalyticsJob` uses `public $queue = 'analytics'` and has no consumer (empty job, never dispatched).

## 7. Dependencies / packages added
`supervisor` (apt, worker image only). No env var, migration or composer change.

## 8. Tests and verification
- `vendor/bin/pest tests/Unit/SyncJobsQueueTest.php tests/Feature/SyncQuestionsFallbackTest.php`: 15 passed. `php -l` clean on the 7 jobs.
- `QuestionExplanationSyncTest` needs MySQL (fails on default sqlite with `no such table: e_instances`), unrelated to this change.
- Production: supervisor + both processes RUNNING; real sync completed.
- [ ] Baseline measured on the OLD code (not done: no late-OTP log was captured)
- [ ] Break-it pass: dead taps / UI items n/a (backend only). Done: deploy, restart count, a real sync end to end. Not done: failing network during a sync, second sync at once.
- [ ] **Not verified:** a sync running while an OTP is sent (logs are one stream and do not show which process took a job; use `SELECT queue, COUNT(*) FROM jobs GROUP BY queue;` during the next sync); local Docker build (no Docker on this PC, first build was on Coolify); Coolify stop grace time; behaviour of `stopwaitsecs` on a real deploy mid-sync.

## 9. Next steps
1. During the next big sync run `SELECT queue, COUNT(*) FROM jobs GROUP BY queue;` and send one real OTP; `sync` should grow while `default` stays near zero.
2. Optional: clear the stale Start Command in Coolify; decide on `pcntl` and a separate `otp` queue.
3. Rollback: Coolify `rollback_application` on `clearcut-backend-queue-worker` to the `189ab50` image (no env change needed). Jobs left on `sync` while rolled back would not be consumed, so rerun them after.
