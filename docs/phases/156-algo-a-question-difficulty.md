# Phase 156 — Algorithm A: question difficulty from real answers + wrong answer-key detection

**Tickets:** (new, from user 2026-12-04; client approved the algorithm plan)
**Repos:** BE (job, tables, admin panel) · CM (none in this phase; docs only)
**Branch:** BE `phase-156-question-stats` (from `main` 5347060), commit `0da6f04`. **Not merged, not pushed, not deployed.**
**Created / start date:** 2026-12-04
**Status:** Built and verified locally (tests, real local data, browser). Waiting for: user review → merge → production migration + Coolify task (section 9). Kill switch OFF by default.

> Part of the Smart Learning plan (`C:\Users\Admin\Downloads\clearcutoff-algorithm-plan.html`, sections 1-2). Order: **156 A → 157 B → 158 C → 159 D → 160 E → 161 F → 162 G.** A comes first: every later algorithm reads its numbers.

---

## 1. Problem / objective
Question difficulty today is whatever the content team typed (or nothing). A question most students get wrong is not marked hard, and a question with a wrong answer key looks "hard" instead of broken. Goal: every question gets a difficulty from real answers (Easy / Medium / Hard), plus a flag when the data says the key or the wording is probably wrong, so the content team fixes it.

**Hard acceptance criterion (user): this must never make the live system slower** — not the API, not test submit, not the DB. Measured in section 8.

## 2. Scope
- **In:** nightly job over all answer data; stats per question; difficulty label with a minimum sample; "check this question" flag; admin panel list of flagged questions; most-chosen wrong option per question; per-question recompute.
- **Out:** changing which questions users get (158), Elo (157), any user-facing UI, re-scoring past attempts (D3).

## 3. Implementation (as built)
- [x] **Data check** (production, read-only, Grafana maindb) — results in section 8.1.
- [x] **One reader** `App\Services\QuestionStats\QuestionAnswerReader` → rows `(question_id, user_id, exam_id, result 0 wrong / 1 correct / 2 skipped, selected_option, time_spent_sec, answered_at, source_type, source_ref)`:
  - `user_question_answers` = the Cutoff Meter answer log (phase 97) that **every submit path already writes** (chapter / sectional / full-length from `exam_attempt_questions`, daily tests from `daily_test_attempts.answers` scored by `ScoringService`, topic tests, onboarding). Read by primary-key cursor. Production check: its `exam_attempt` rows (273,406) equal the answered rows of submitted attempts in `exam_attempt_questions` (91,605 + 107,645 + 74,156 = 273,406) exactly; daily: 1,912 attempts in the log vs 1,909 completed.
  - The log keeps no skips, so for the attempts in each chunk: skips from `exam_attempt_questions` (`visited = 1` and no option; unvisited = never seen, not counted) and from daily tests (`daily_tests.question_ids` minus the answered keys). Topic / onboarding: answers only.
  - `practice_test_attempts.answers_json` (not in the log; 0 rows in production today): own cursor, guests (no `user_id`) left out.
  - Malformed JSON (daily answers, practice answers) → row skipped, `Log::warning('question_stats.malformed_*')`, counted in `question_stat_runs.malformed_rows`.
  - Settle window: log rows younger than 10 min stop the chunk (an in-flight submit is never stepped over).
- [x] **Migration** `2026_12_04_100000_create_question_stats_tables.php` — **new tables only** (why: D4): `question_stat_answers`, `question_stat_user_exams`, `question_stats`, `question_stat_cursors`, `question_stat_runs`. No FK (a content sync deleting a question must not cascade into these). Up / down / up verified locally.
- [x] **Calculator** `QuestionStatsCalculator` (pure): each user's **first** answer counts once (retakes would make every question look easy); `seen` = users shown it, `attempts` = users who answered, skip = only ever skipped. Difficulty: no label below 30 students; > 70 % easy, < 40 % hard, else medium. Discrimination: answering users ranked by accuracy in the exam of their answer **with this question left out**, top 25 % correct share minus bottom 25 % (needs 20 ranked users with ≥ 5 other answers). Flags: `key_suspect` = discrimination ≤ 0 with ≥ 50 students, or one wrong option ≥ 60 % of answering students (≥ 30); `confusing` = skip ≥ 40 % of ≥ 30 who saw it. All thresholds in `config/question_stats.php`.
- [x] **Service + command** `QuestionStatsService`, `php artisan question-stats:run [--full] [--question=ID] [--budget=S] [--force]`: ingest (per chunk ONE short transaction: insertOrIgnore answers, mark touched questions `needs_recompute`, refresh touched users' accuracy, move cursor) → recompute only `needs_recompute` questions in batches of 100. Cache lock (one run), pause between chunks, time budget with clean stop + resume, run log row with queries / DB ms / peak memory / duration.
- [x] **Schedule** `routes/console.php`: 03:30 Asia/Kolkata, `withoutOverlapping(30)`, `onOneServer()`, `when(QUESTION_STATS_ENABLED)`. **Not a queued job** (D7).
- [x] **Admin** `/admin/questions` (`QuestionQualityController`, nav "Questions"): flagged first, chips by flag / difficulty with counts, exam filter, question-id search, 25 per page; detail page with stats, option counts with the marked key, key per language (warns when languages differ), content-team/AI level, history; **Mark fixed** (optional note) and **Recompute**, both `throttle:admin-widgets`, CSRF, audited via `WidgetAudit::record` (`subject_type=question_quality`, `actor admin:<id>:<email>`, source admin). Same `admin.auth` middleware as every admin page.
- [x] Phone fix in the shared admin layout: the section links row scrolls sideways (`max-lg:overflow-x-auto`, links `flex-none`) — the sixth link ("Questions") had pushed the page to 469px at 390.
- [x] `.env.example` documents `QUESTION_STATS_*`; backend `CLAUDE.md` section "Question quality (phase 156)".

## 4. Progress / completed changes
- 2026-12-04: plan written. Verified from migrations: `exam_attempt_questions` stores `question_id`, `user_option`, `is_correct`, `time_spent`; `daily_test_attempts.answers` and `practice_test_attempts.answers_json` are JSON.
- 2026-12-04: user go-ahead ("theek hai, start karo") with defaults D1-D3. Built on BE branch `phase-156-question-stats`, commit `0da6f04`. Data check, local runs, tests, browser check done (section 8). Local DB left with the 5 new tables filled by the local run (job's own data); temporary admin, its session and its audit rows removed.
- **Resume point:** nothing open in code. Next = user review → section 9 deploy steps.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-04 | D1 Thresholds 70 / 40 % and minimum 30 attempts? | Default as written (config values, env-overridable), user go-ahead 2026-12-04, **revisit after data check** — data in 8.1 says only ~9 % of answered questions reach 30 students today, and the discrimination rule flags ~17 % of eligible questions locally (likely noisy at 50 students). Not changed silently: user decides. |
| 2026-12-04 | D2 Who works the flagged list? | List lives in the existing Laravel admin panel (`/admin/questions`); owner TBD by client. Default, user go-ahead 2026-12-04, revisit after data check. |
| 2026-12-04 | D3 Re-score past attempts when a key is fixed? | No, future only; per-question Recompute only. Default, user go-ahead 2026-12-04, revisit after data check. |
| 2026-12-04 | D4 Columns on `question_new` or a separate table? | **Separate tables** (Claude, evidence): prod MySQL 8.4.11 would allow `ALGORITHM=INSTANT` add-column on `question_new` (37,067 rows), so locking was not the reason; the reason is that `question_new` is read on every test / daily test / blog page and models/resources may serialise whole rows — new columns could change existing API responses and queries. A new table changes nothing existing. |
| 2026-12-04 | D5 Read the three raw sources or the existing answer log? | **The log** (`user_question_answers`) + skips from the raw tables (Claude, evidence 3. above): already normalised, scored by the same `ScoringService` as the result screen, append-only with a PK = perfect watermark; no new index on any live table. Dependency: the log is written while `CUTOFF_METER_ENABLED=true` (live in prod: rows up to today). If the meter is ever switched off, new answers stop arriving here too — say so before switching it off. |
| 2026-12-04 | D6 What does "Mark fixed" do to the next nightly run? | Clears the flag and stamps who/when; afterwards the flag is judged **only on answers given after that moment** (old answers were scored with the old key, D3). Difficulty / correct % still use all answers. Revisit if the content team wants "start fresh" for difficulty too. |
| 2026-12-04 | D7 Queued job or scheduled command? | **Scheduled command** (Claude): the only queue worker (`clearcut-backend-queue-worker`, `queue:work` default queue) also sends OTP SMS and push messages; a 2-minute job there would delay OTPs. |

## 6. Blockers / risks
- ⚠️ **The Laravel scheduler does not appear to run in production**: Coolify shows no scheduled tasks on `clearcut-main-backend` or the queue worker, and `meter_history` has no `DAILY` rows in the last 3 days (the `cutoff-meter:daily` 00:00 schedule would write them). So the `routes/console.php` entry alone will not run the job; section 9 adds a Coolify scheduled task. (This also affects every other `Schedule::` entry — worth a separate check.)
- ⚠️ A "key_suspect" is a hint for a human; it never hides or changes a question. Example: #10960 (Jersild quote) is flagged because 66 % chose option 2, yet the key (option 1, Jersild) looks right — students fall for a distractor. Expect such cases.
- Hindi and English answers count together (same `question_new.id`); the detail page shows the key per language and warns when they differ.
- Skips are rare in the data (0.85 % of visited questions in submitted exam attempts), so `confusing` fires almost never (0 locally).

## 7. Dependencies / packages added
None. One migration (5 new tables). Admin CSS rebuilt (`npm run build:admin`, additive only: no rule removed).

## 8. Tests and verification

### 8.1 Data check (production, read-only, 2026-12-04)
| Item | Result |
|---|---|
| MySQL | 8.4.11 |
| Row counts (est.) | `exam_attempt_questions` 551k, `exam_attempts` 15k, `daily_test_attempts` 2.2k, `practice_test_attempts` **0**, `question_new` 37k |
| `exam_attempt_questions` by attempt status | submitted: 305k rows / 273k answered / 202k with `time_spent` > 0; in_progress 161k rows; expired 83k rows (14.7k answered — not used, like the meter) |
| Skips | visited & no option = 2,354 of 275,760 visited in submitted attempts (0.85 %) |
| Answer log `user_question_answers` | exam_attempt 273,406 · daily 18,750 · onboarding 5,508 · topic 8,788 · legacy 5; **no orphan question ids** in any source; time only for exam attempts (201,648 = 74 %); 156 rows without exam_id |
| Ids | daily `answers` keys and practice `question_id` are `question_new.id`; same id for every language (`question_trans` = one question, many locales) |
| Students per question (all sources) | 22,352 questions answered: 1-9 students 15,957 · 10-29 4,426 · **30-49 898 · 50-99 958 · 100+ 113** → **1,969 questions (8.8 % of answered, 5.3 % of all 37k) can get a label; 1,071 qualify for the discrimination rule** |
| Daily volume | 2,600-4,900 new answers/day over 1,800-3,500 questions (last 8 days) |

**What it means for D1:** with 30 students, ~2,000 questions get a label today; the long tail stays "Too few answers". Lowering to 20 would roughly double coverage at a noisier label — user decision, not changed.

### 8.2 Results on the local DB (`clearcut`, 244,661 log rows, similar to prod)
- 20,545 questions with stats; 1,555 labelled: easy 362, medium 710, hard 483; flags: key_suspect 144-145 (111 from discrimination ≤ 0, 34 from a wrong option ≥ 60 %), confusing 0 (max skip rate 13 %).
- Discrimination among 633 questions with ≥ 50 students: 111 at ≤ 0 (flagged); rounded distribution −0.3: 5, −0.2: 10, −0.1: 40, 0.0: 61, 0.1: 86, 0.2: 115, 0.3: 142, 0.4: 68, 0.5: 70, 0.6+: 36. **Many 0.0 values are very hard / very easy questions where both quartiles are nearly all wrong (or right)** — e.g. #35867 (2 % correct, 74 % chose option 1) is a good catch, others are noise. Suggest (user decision): require discrimination < 0 (strict) or ≥ 100 students for the discrimination rule.
- Real examples: #10973 "What kind of changes does growth bring about in children?" key = Structural, 76 % chose "Structural and functional both"; #10960 key looks right (distractor).

### 8.3 Positive control (hand SQL straight from `user_question_answers`, first answer per user with `ROW_NUMBER`, vs the job)
| Question | Hand SQL attempts / correct / rate / top wrong | Job |
|---|---|---|
| 943 (medium) | 203 / 82 / 0.4039 / option 2: 0.3251 | 203 / 82 / 0.4039 / option 2: 0.3251 |
| 10973 | 122 / 23 / 0.1885 / option 3: 0.7623 | identical |
| 11007 | 95 / 33 / 0.3474 / option 3: 0.3158 | identical |
| 943 median time | 15 s (31 timed first answers) | 15 s |

### 8.4 Performance (hard requirement)
- **Request path unchanged.** Files touched outside the new job / admin: `routes/console.php` (schedule line), `routes/admin.php` + admin layout (admin panel only), `.env.example`, `public/admin-assets/admin.css`. `git diff main --stat` over `app/Http/Controllers/API`, `app/Services/CutoffMeter`, `app/Models`, `app/Providers`, `app/Observers`, `app/Listeners`, `routes/api.php`, `routes/Apis`, `bootstrap` = **empty**. No model event, observer, listener or index added to any existing table.
- **Submit endpoint before / after** (same in-progress attempt, whole request inside a rolled-back transaction, `DB::listen`): `POST /api/v2/exam/end-exam/{uuid}` = **43 queries on `main` 5347060 and 43 on the branch, identical SQL hash** `15d92c38…`, 0 queries to `question_stat*`; `POST /api/v2/exam/answer` (422 path) 3 = 3. Attempt still `in_progress` after (rollback OK).
- **Job runs, local** (php 8.4.2, MySQL 8.0.40):
  | Run | Duration | Peak memory | Queries / DB time | Read / recomputed |
  |---|---|---|---|---|
  | First full build | **91 s** (incl. ~25 s of deliberate 50 ms pauses) | 42 MB | 5,391 / 40 s | 244,661 log rows → 247,167 answers (2,506 skips) / 20,545 questions |
  | Incremental, no new data | **0.04 s** | 32 MB | 6 / 33 ms | 0 / 0 |
  | Incremental, a busy prod day (cursor moved back ~5,000 ids = 4,513 rows, no fake rows) | **2.9 s** | 40 MB | 179 / 1.2 s | 4,513 / 1,295 questions; **0 values changed** (no double count) |
  | `--full --budget=20` then 20 s incremental runs | stopped ×3 cleanly, 4th done | — | — | final result = full build for all 20,545 questions (**0 differences**) |
- **EXPLAIN** (all indexed, no full scan of a live table): log `id > ? ORDER BY id LIMIT 500` PRIMARY range; skips `exam_attempt_questions` unique (exam_attempt_id, question_id) range; daily `uuid` unique / PRIMARY index_merge + `daily_tests` eq_ref; practice PRIMARY range; `question_new` PRIMARY; own tables: `qsa_user_exam_idx`, `qs_recompute_idx`, `qsa_question_idx`, PRIMARY. Admin list: flag filters use `qs_flag_idx`; the unfiltered list is a scan + filesort of the job's own `question_stats` (21k rows, 64 ms; bounded by the question count) — admin only.
- **Production estimate:** prod log ≈ 306k rows (1.25× local) → first full build ≈ 2 min; nightly ≈ 3-5k answers over 2-3.5k questions → ~5-10 s, ~200-400 short queries, well inside the 600 s budget. Writes go to the job's own tables only, in ≤ 500-row statements, one short transaction per chunk.
- Safety switches: `QUESTION_STATS_ENABLED` (default false), schedule 03:30 IST, not on the queue, `QUESTION_STATS_TIME_BUDGET` 600 s, `QUESTION_STATS_SLEEP_MS` 50, `QUESTION_STATS_CHUNK` 500, cache lock + `withoutOverlapping` + `onOneServer`.

### 8.5 Tests (sqlite `:memory:` only; DB verified first with a probe: `DRIVER=sqlite DB=:memory:`)
`php artisan test tests/Feature/QuestionStatsTest.php` → **20 passed (142 assertions)**: thresholds (73 % easy, 70 % medium, 40 % medium, 36.7 % hard, 29 students = no label), first answer only, wrong option 60 % → key_suspect (56.7 % → none), swapped key (discrimination −1.0 → key_suspect; healthy +1.0 → none), < 50 students → no discrimination flag, exam-attempt skips incl. null / '' option and unvisited → confusing at 40 %, daily skips + malformed daily JSON logged, practice tests (guest out, 2 malformed logged), incremental with budget stop = full rebuild, idempotent re-run and full replay, lock (run + recompute refused), settle window, deleted / unknown question, kill switch (+ `--force`), schedule (`30 3 * * *`, Asia/Kolkata, withoutOverlapping, onOneServer), Mark fixed (audit, idempotent, old answers do not re-flag, 30 new answers re-flag), guests / deactivated admin denied, list filters + junk input + escaping + paging, no N+1 (1 row vs 31 rows = same query count), recompute audited / refused while busy / 404.
Regression: Admin* + CutoffMeter tests → 152 passed, 16 skipped (MySQL-only tests, skipped on sqlite as on `main`). Pint clean on all touched PHP.

### 8.6 Browser (Playwright script, installed Chrome, local `clearcutoff-main-backend.test`, temporary admin removed afterwards)
All 18 checks pass: guest → login (list + detail), list, flagged first, 25 rows, nav active, flag / difficulty / exam (keeps difficulty) / id filters, page 2, detail reason, Recompute message, Mark fixed message, history shows both, flag box gone; 390px: page width 390 on list and detail (was 469 before the nav fix). Screenshots: desktop list, detail before/after, 390 list/detail.

### 8.7 Not verified
- A run on production data (only estimated from prod row counts); prod DB CPU during the run.
- That the Laravel scheduler runs in production (evidence says it does not — section 6).
- Real use by the content team (D2 owner TBD); whether flagged questions are really wrong (needs a human per question).
- Hindi-only key errors: answers are pooled across languages; the detail page shows per-language keys but there is no per-language split yet.
- Topic-test and onboarding skips (not stored anywhere).

## 9. Deploy (user runs production commands; nothing is deployed)
1. Review, then merge `phase-156-question-stats` into `main` and push (auto-deploys the backend).
2. Production migration (Coolify → clearcut-main-backend → Terminal), pretend first:
   `php artisan migrate --path=database/migrations/2026_12_04_100000_create_question_stats_tables.php --pretend`
   `php artisan migrate --path=database/migrations/2026_12_04_100000_create_question_stats_tables.php --force`
   (Creates 5 new empty tables; touches no existing table.)
3. First build, off-peak, in the same terminal (≈ 2 min, safe to repeat): `php artisan question-stats:run --full --force`
4. Turn on the nightly run: env `QUESTION_STATS_ENABLED=true` on clearcut-main-backend, and add a Coolify **Scheduled Task** on clearcut-main-backend: command `php artisan question-stats:run`, frequency `0 22 * * *` (22:00 UTC = 03:30 IST; if the server's Coolify timezone is Asia/Kolkata use `30 3 * * *`).
5. Check next morning: `/admin/questions` "Last update …" line, or `php artisan tinker --execute="dump(DB::table('question_stat_runs')->latest('id')->first());"`.

**Rollback:** set `QUESTION_STATS_ENABLED=false` (instant, the command then does nothing) and/or delete the Coolify task; to remove fully: revert the merge, then `php artisan migrate:rollback --path=database/migrations/2026_12_04_100000_create_question_stats_tables.php --force` (drops only the 5 new tables). Audit rows (`widget_audit_log`, `subject_type=question_quality`) stay as history.

## 10. Open questions for the user
1. D1 after the data: keep 30 students (≈ 2,000 labelled questions today) or lower?
2. Discrimination rule: ~17 % of eligible questions flagged locally, many at exactly 0.00 on very easy/hard questions. Keep ≤ 0, or use < 0 / ≥ 100 students?
3. D2: who on the content team works `/admin/questions`, and how often?
4. Scheduler: should a Coolify `schedule:run` task be added for ALL `routes/console.php` entries (trial expiry, renewal reminders, cutoff-meter daily …), not only this one?
