# Phase 156 — Algorithm A: question difficulty from real answers + wrong answer-key detection

**Tickets:** (new, from user 2026-12-04; client approved the algorithm plan)
**Repos:** BE (job, tables, admin panel) · CM (none in this phase; docs only)
**Branch:** BE `phase-156-question-stats` (from `main` 5347060): `0da6f04` (first build) + `dd32576` (2026-12-07 rework: nightly cost depends only on new answers + load test). + `c26c006` (main merged in) + `02782eb` (wrong-option flag exception, branch only). **Merged to BE `main` and deployed 2026-12-07 at `c26c006`.**
**Created / start date:** 2026-12-04 · rework 2026-12-07 (user: "haan shuru karo")
**Status:** LIVE on production since 2026-12-07 (`QUESTION_STATS_ENABLED=true`, first full build done, Coolify nightly task created). Open: commit `02782eb` (flag exception) waits for the user's go-ahead to push BE `main`; production `/admin/questions` list not browser-checked by us.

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
- [x] **2026-12-07 rework — the nightly cost depends only on NEW answers (D8).** Review found two history-sized steps in the first build: `recomputeBatch` loaded ALL answers of every touched question into PHP, and `store()` re-scanned ALL answers of every touched user for their accuracy; plus `question_stat_answers` kept a copy of every answer forever (~36M rows/year at the target 1,000 users × 100 questions/day). Now no answer is ever re-read and no copy is kept; every number is a running counter that only a new first answer moves.
- [x] **Migration** `2026_12_04_100000_create_question_stats_tables.php` (rewritten in place: it was never run in production) — **new tables only** (why: D4), no FK:
  - `question_stat_firsts (user_id INT, question_id INT, result TINYINT)`, PK `(user_id, question_id)` — "this student's first answer is counted" (result 2 = only skipped so far). The only table that grows with history; ~9 bytes of data per row; only ever touched by primary key. PK is **student first** (D9).
  - `question_stat_user_exams (user_id, exam_id, answered, correct)` — running first-answer accuracy per student and exam (one row per student × exam).
  - `question_stat_counters (question_id PK, totals JSON, before_fix JSON, fixed_at)` — per question: `seen, att, cor, skip`, `opt` {option: first answers}, `wopt` {option: wrong first answers}, `ex` {exam: first answers}, `t` time histogram (1-s buckets to 300 s, then 15 s to 10 min, 1 min to 20 min, 30/40/60 min) + `tn`, `ab` [[n, correct] × 4 ability buckets]. `before_fix` = the counters frozen at "Mark fixed".
  - `question_stat_ability_edges (exam_id PK, edges [q1,q2,q3], ranked_users, computed_at)` — ability quartile edges per exam.
  - `question_stats` (result, read by the admin page; unchanged), `question_stat_cursors`, `question_stat_runs` (unchanged). `question_stat_answers` is gone.
  Up / down / up / down / up verified locally with `--path` (+ `--batch`, see §8.4).
- [x] **Ingest per chunk** (`QuestionStatsService::store`, ONE short transaction, every statement bounded by the chunk of 500 log rows): (1) `SELECT … FROM question_stat_firsts WHERE (user_id, question_id) IN ((?,?),…)` = point lookups on the PK (EXPLAIN: range on PRIMARY, 1 row per pair); (2) in log order, a row is a **transition** only if its pair is new, or the student had only skipped and now answers; retakes and later skips change nothing — so a re-read (cursor reset, overlapping attempt skips) can never double count; (3) each answering transition with an exam gets the student's **ability bucket** = quartile of their first-answer accuracy in that exam **just before this answer** (needs ≥ 5 earlier first answers and edges for the exam), then the student's accuracy += this answer; (4) writes: upsert firsts, upsert the touched students' accuracy rows, `SELECT … FOR UPDATE` + upsert the touched questions' counters (answers given at/before `fixed_at` also go into `before_fix`), mark them `needs_recompute`, move the cursor.
- [x] **Calculator** `QuestionStatsCalculator` (pure, arithmetic on one question's counters — same cost for 10 or 10 million answers): first answer per student (retakes would make every question look easy; "first" = first in the answer log, i.e. submit order, D10); `seen` / `attempts` / skip as before. Difficulty: no label below 30 students; > 70 % easy, < 40 % hard, else medium. Median time from the histogram (exact up to 300 s). **Discrimination (approximate, D11)** = correct share of ability bucket 4 minus bucket 1 (needs 20 bucketed students, ≥ 5 in bucket 1 and in bucket 4). Flags: `key_suspect` = discrimination ≤ `key_suspect_max_discrimination` (0) — or `<` when `QUESTION_STATS_KEY_SUSPECT_STRICT=true` — with ≥ `QUESTION_STATS_KEY_SUSPECT_MIN_ATTEMPTS` (50) students, or one wrong option ≥ 60 % of answering students (≥ 30); `confusing` = skip ≥ 40 % of ≥ 30 who saw it. Thresholds unchanged, all in `config/question_stats.php` (the user may later set 100 / strict).
- [x] **Ability edges** (`refreshAbilityEdges`): per exam with ≥ 20 students having ≥ 5 first answers, the 25/50/75 % points of accuracy **weighted by answers** (so each bucket holds ~¼ of the answers; unweighted student quartiles left bucket 1 nearly empty because active students are stronger — coverage 859 → 1,871 questions). One ordered pass over that exam's `question_stat_user_exams` rows, refreshed at the end of a run when older than 7 days (`ability_edges_refresh_days`). The first `--full` ever (no edges yet) reads the log twice: pass 1 learns the edges, pass 2 counts with buckets.
- [x] **Exact computation:** the old all-answers calculator is kept as `QuestionStatsExact`, **reference only** (tests + `question-stats:bench compare`). Not offered as a nightly/weekly audit: the live log has no `question_id`-leading index, so one question's answers cannot be read without a scan (bounded audit not possible without a new index on a live table → dropped).
- [x] **Mark fixed** keeps its meaning: clears the flag, freezes the counters as `before_fix`; the flag is then judged on `totals − before_fix` (the first answers of students who answered after the fix). Answers given before the fix but read later (settle window, next night) go into `before_fix`, and a `--full` rebuild re-creates `before_fix` from `answered_at ≤ fixed_at`. Difficulty / correct % still use all answers. Lock order everywhere: counters row, then `question_stats` (no deadlock between the run and the admin button); recompute writes the result while holding the counters row, so a fix in between cannot be overwritten by a stale flag.
- [x] **Service + command** `php artisan question-stats:run [--full] [--question=ID] [--budget=S] [--force]`: ingest (above) → weekly edges → recompute only `needs_recompute` questions in batches of 100 (counters only). Unchanged guards: cache lock (one run), 50 ms pause between chunks, time budget with clean stop + resume from the cursors, 10-minute settle window, run log row with queries / DB ms / peak memory / duration, kill switch, malformed rows (now also: ids ≤ 0 or > INT range, unknown result) counted and skipped.
- [x] **Load test command** `php artisan question-stats:bench {replay|prefill|sizes|admin|compare|restore} --yes`, local only (refuses on any other `APP_ENV`, test included). Writes only `question_stat_*` (+ its own scratch table `question_stat_firsts_bench`, renamed into place); live tables only read through the same `QuestionAnswerReader`. `restore` truncates the own tables and runs a real `--full`.
- [x] **Schedule** `routes/console.php`: 03:30 Asia/Kolkata, `withoutOverlapping(30)`, `onOneServer()`, `when(QUESTION_STATS_ENABLED)`. **Not a queued job** (D7).
- [x] **Admin** `/admin/questions` (`QuestionQualityController`, nav "Questions"): flagged first, chips by flag / difficulty with counts, exam filter, question-id search, 25 per page; detail page with stats, option counts with the marked key, key per language (warns when languages differ), content-team/AI level, history; **Mark fixed** (optional note) and **Recompute**, both `throttle:admin-widgets`, CSRF, audited via `WidgetAudit::record` (`subject_type=question_quality`, `actor admin:<id>:<email>`, source admin). Same `admin.auth` middleware as every admin page.
- [x] Phone fix in the shared admin layout: the section links row scrolls sideways (`max-lg:overflow-x-auto`, links `flex-none`) — the sixth link ("Questions") had pushed the page to 469px at 390.
- [x] `.env.example` documents `QUESTION_STATS_*`; backend `CLAUDE.md` section "Question quality (phase 156)".

## 4. Progress / completed changes
- 2026-12-04: plan written. Verified from migrations: `exam_attempt_questions` stores `question_id`, `user_option`, `is_correct`, `time_spent`; `daily_test_attempts.answers` and `practice_test_attempts.answers_json` are JSON.
- 2026-12-04: user go-ahead ("theek hai, start karo") with defaults D1-D3. Built on BE branch `phase-156-question-stats`, commit `0da6f04`. Data check, local runs, tests, browser check done (section 8). Local DB left with the 5 new tables filled by the local run (job's own data); temporary admin, its session and its audit rows removed.
- 2026-12-07: review found history-sized nightly work (D8). Reworked on the same branch (counters + slim first-answer table, migration rewritten in place — never run in prod), `QuestionStatsExact` kept as reference, `question-stats:bench` load test, `--rejudge`. Tests 28 passed; load test, correctness comparison, submit-path proof, browser check in §8. Local DB ends with the 7 own tables rebuilt from real data by `bench restore` (= a real `--full`); bench data (27.7M simulated rows) removed. Browser re-check not done (temporary admin creation refused by the permission classifier; nothing was created).
- 2026-12-07: user go-ahead ("live kro"). `origin/main` merged into the branch (conflicts in CLAUDE.md, routes/admin.php, admin layout: both sides kept; admin.css rebuilt), 28 tests passed, BE `main` fast-forwarded to `c26c006`, Coolify deploy finished. On production (by an agent in the Coolify terminal, user's instruction): migration `--pretend` (7 new tables only) then `--force`; `question-stats:run --full --force --budget=3600` = 647,559 rows read, 22,824 questions, 236 s, 34 MB, 0 malformed; env `QUESTION_STATS_ENABLED=true`, `QUESTION_STATS_KEY_SUSPECT_MIN_ATTEMPTS=100`, `QUESTION_STATS_KEY_SUSPECT_STRICT=true` + redeploy; `--rejudge --force` 20 s. 2,079 of 22,824 questions have a difficulty label (the rest have < 30 students).
- 2026-12-07: Coolify scheduled task `question-stats-run` created (`php artisan question-stats:run`, `0 22 * * *`, timeout 900 s). **Not verified:** that Coolify's cron clock is UTC (22:00 UTC = 03:30 IST) and the first nightly run; check `question_stat_runs` on 2026-12-08.
- 2026-12-07: production question 10973 (79 % on one wrong option, discrimination +0.24, key right by the textbook) showed the wrong-option rule flags common traps. Commit `02782eb` (branch only): that rule is skipped when discrimination is known and > 0.10 (`QUESTION_STATS_KEY_SUSPECT_WRONG_OPTION_MAX_DISCRIMINATION`); 29 tests passed (the "fixed number of queries" test failed once in 4 runs, passed alone and on re-runs: flaky, not investigated). After it is deployed: `php artisan question-stats:run --rejudge --force` on production.
- **Resume point:** push `02782eb` to BE `main` after the user's yes, then `--rejudge`; delete the BE branch after that. Next = user review → section 9 deploy steps; open questions §10.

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
| 2026-12-07 | D8 Nightly cost must not grow with history (review finding, user go-ahead "haan shuru karo") | **Running counters + slim first-answer table, no answer copy** (Claude). Proven in §8.4b: same 100k answers on today's history vs a simulated year (27.7M first-answer rows) = identical query count and memory. |
| 2026-12-07 | D9 PK of `question_stat_firsts` | **(user_id, question_id)** (Claude, measured): with (question_id, user_id) one night's 100k answers touched ~13.6k scattered leaf pages and DB time rose 3.3× at a simulated year (13.6 s → 64.6 s on a 128 MB buffer pool); student-first keeps a night's rows on a few pages per student. No query needs question-first access. |
| 2026-12-07 | D10 "First answer" = first in the answer log (submit order) instead of earliest `answered_at` | The slim table cannot re-order history. Differs only for 54 of 37,332 retaken (student, question) pairs locally, all from the one-time phase-97 backfill (exam attempts backfilled before daily tests, `created_at` 2026-11-12); new rows are written at submit, so log order is chronological. Effect on today's data: 17 questions' correct count change by 1, 2 difficulty labels (e.g. #943 82 → 81 correct, 40.4 % medium → 39.9 % hard). |
| 2026-12-07 | D11 Discrimination exact or approximate? | **Approximate** (Claude): exact needs every answerer's final accuracy = re-reading history. Now: ability bucket at answer time from answer-weighted per-exam quartile edges (weekly). Compared with the exact value on all local questions: Pearson r 0.74, mean |diff| 0.13, max 0.70 (§8.4c). Both are noisy at 50 students; the flag stays a hint for a human. |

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

> Sections 8.2-8.6 are the first build (2026-12-04). The rework (2026-12-07) is verified in 8.8; where numbers changed it says so.

### 8.8 Rework 2026-12-07: nightly cost ∝ new answers (commit `dd32576`)

**Load test** (`php artisan question-stats:bench`, local php 8.4.2 / MySQL 8.0.40, **128 MB InnoDB buffer pool** — prod is likely larger; work time without the nightly 50 ms pauses, which add 10 s per 100k). Real log rows replayed with every student id shifted (new students; same question ids, same order), through the same `applyRows` + recompute code as the nightly run; written only to `question_stat_*`.

| Scenario | History in `question_stat_firsts` | Work time | Queries | Peak memory | DB time | Detail |
|---|---|---|---|---|---|---|
| **a)** 100k new answers, today's history | 184,737 rows (real) | **23.1 s** (repeat: 23.2 s) | 2,360 | 38 MB | 15.6 s | 200 chunks, 81,552 first answers, 13,629 questions recomputed |
| **b)** same 100k, **one simulated year** | **27.7M rows** (150 × real ≈ 36.7M answers) + 277k student×exam rows | **24.2 s** | **2,360** | **38 MB** | 16.5 s | identical work; DB time +6 % (B-tree depth) |
| b2) 100k retakes by students inside that year | 27.8M | 3.8 s | 812 | 34 MB | 2.6 s | 0 first answers → nothing written but lookups |
| **c)** **1M answers in one night** (~10k students) on the year | 27.8M | **189 s** (+ 99 s pauses = **288 s**) | 18,960 | 40 MB | 127 s | 1,982 chunks, 749,555 first answers, all 20,545 questions recomputed |
| (first try, PK `(question_id, user_id)`) b) | 27.7M | 77.1 s | 2,360 | 38 MB | 64.6 s | page misses: one leaf page per touched question → D9 |

**(a) ≈ (b): same queries, same memory, +4 % time on 150× the history** → the cost depends on new answers only. Where the time goes in (b): counters upsert 5.7 s, `question_stats` dirty marks 2.3 s, firsts insert 1.9 s / lookup 1.1 s, reading the live log + skips 1.8 s, recompute 3.9 s.
**Ceiling vs the 600 s budget:** 1M answers = 288 s incl. pauses → ~2M answers/night fit locally; above that the run stops cleanly and the next night resumes (cursor). **Production estimate:** today 3-5k answers/night → < 2 s; target 100k/night (25×) → ~25 s work + 10 s pauses ≈ 35 s; first build on prod's ~306k log rows (two passes) ≈ 3-4 min incl. pauses.
**Local full build** (two passes, learns the edges): 164 s with pauses, 102 s with `sleep_ms=0`, 11,785 queries, 38 MB.

**Table sizes after one simulated year** (`bench sizes`, InnoDB data + index): `question_stat_firsts` **902 MB** (27.8M rows, ~32 bytes/row incl. InnoDB overhead; no secondary index), `question_stat_user_exams` 16.5 MB (289k), `question_stat_counters` 10.3 MB (22.5k — bounded by the question count), `question_stats` 7 MB, others ~0. (Old design: `question_stat_answers` would have held all 36.7M answers with 3 indexes, several GB.)
**Admin page with that size** (`bench admin`, real controllers + views): list 7 queries / 110-220 ms, detail 3 queries / 10 ms — reads only `question_stats` (one row per question), so it does not grow with history.

**Correctness: counters vs the exact all-answers computation** (`bench compare`, all 20,545 local questions; `QuestionStatsExact` = the first build's calculator):
| Field | First = log order (the job's definition) | First = earliest `answered_at` (first build) |
|---|---|---|
| seen, attempts, skipped, top wrong option, exam | **0 differences** | 0 |
| correct, correct %, option counts, difficulty | **0 differences** | 17 / 17 / 21 / 2 questions (the 54 backfill inversions, D10) |
| median time | 29 of 18,035 differ, max 4 s (two middle values straddle 300 s); 38 medians > 300 s: max diff 29 s | same + inversions |
| discrimination | both have a value: 1,871; exact only: 535; job only: 0. **Pearson r 0.739, mean |diff| 0.134, max 0.70** | same |
| discrimination rule (≤ 0, ≥ 50 students, 633 eligible) | both flag 61, exact only 50, job only 50 | |
| quality flag overall | same on 20,448, differs on 97 (all discrimination-rule cases) | 98 |
Local result after the rework: 1,555 labelled (easy 362 / medium 710 / hard 483 — same totals as before), key_suspect 145.

**Positive control** (hand SQL: `ROW_NUMBER() OVER (PARTITION BY question_id, user_id ORDER BY id)` on `user_question_answers` vs the job): #943 203 / 81 / 0.3990 / options 23-66-81-33 / 32 timed, median 15 s — job identical; #10973 122 / 23 / 0.1885 / 23-3-93-3 — identical; #11007 95 / 33 / 0.3474 / 16-33-30-16 — identical. (#943 was 82 / 0.4039 in 8.3 because that used `answered_at` order; D10.)

**Submit path** (`end-exam` = a real submit that writes the answer log; scratchpad probe, each request inside a rolled-back transaction, `DB::listen`): base `5347060` vs branch `dd32576`: `POST /api/v2/exam/end-exam/{uuid}` 200, **43 = 43 queries, SQL hash `f17e21913474` = `f17e21913474`, 0 queries to `question_stat*`**; `POST /api/v2/exam/answer` (expired-attempt 422) 6 = 6, same hash; validation 422 0 = 0. Attempt still `in_progress` after. `git diff 5347060 HEAD --stat` over `app/Http/Controllers/API`, `app/Services/CutoffMeter`, `app/Services/Scoring`, `app/Models`, `app/Providers`, `app/Observers`, `app/Listeners`, `routes/api.php`, `routes/Apis`, `bootstrap` = **empty**.

**What the load test wrote, and the cleanup:** only `question_stat_*` (+ its scratch `question_stat_firsts_bench`, renamed into place, and a session TEMPORARY table `qs_bench_k`). Replayed students had ids ≥ 5,000,000 (real max 23,947). Afterwards `bench restore` truncated the 7 own tables and ran a real `--full`: `question_stat_firsts` 184,737 rows, max user_id 23,947, `question_stats` 20,545 — the real state. No live table was written (the reader only SELECTs).

**Migration:** rolled back and re-applied 3× locally with `--path` (+ `--batch=<its batch>`: `migrate:rollback --path` alone only rolls back the LAST batch, and other branches' migrations are newer here), `--pretend` first each time (lists only `drop/create table … question_stat…`).

**Tests** (sqlite `:memory:` only — `phpunit.xml` `DB_CONNECTION=sqlite`/`:memory:`, no `.env.testing`, `p142Boot` skips on any other connection, no `RefreshDatabase`): `tests/Feature/QuestionStatsTest.php` **28 passed (233 assertions)**. New: counters == exact on random data over 3 nights (counts, options, rates, difficulty, median, exam, timed), skip → answer counts once (retake ignored), malformed rows (id 0 / negative / > INT, result 9), first build learns edges (swapped key −1.00 / healthy +1.00), edges = answer-weighted quartiles and refresh only after 7 days, `≤ 0` vs strict `< 0` and min attempts 100 via config, `--rejudge` re-judges from counters with no answer read, Mark fixed: late-read pre-fix answers not judged + survives `--full` + 30 post-fix students re-flag, incremental (different chunk sizes, budget stop) == full incl. discrimination, bench refuses outside local. Mutation check: removing the skip→answer decrement fails 2 tests. Regression Admin* + CutoffMeter: 132 passed, 16 skipped (MySQL-only, as on `main`). Pint clean.

**Browser:** not re-run. Creating the temporary local admin needed for the Playwright check was refused by the tool permission classifier. The admin views, routes and layout are unchanged by the rework (only the controller doc comment changed); covered instead by the feature tests (list, filters, escaping, paging, detail, Mark fixed, Recompute, guests, no N+1) and `bench admin` (real views rendered against year-size data). 8.6 (2026-12-04) is the last real browser pass.

### 8.7 Not verified
- **2026-12-07:** browser pass of `/admin/questions` after the rework (desktop + 390px) — temporary admin creation was refused (see 8.8); needs a local admin login or the user's permission.
- The load test ran with a 128 MB buffer pool and warm-ish caches after the prefill; prod buffer pool size and the cold first night not measured.
- Discrimination at answer time is approximate (r 0.74 vs exact); whether it flags the *right* questions needs a human per question, as before.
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
   (Creates 7 new empty tables: `question_stat_firsts`, `_user_exams`, `_counters`, `_ability_edges`, `question_stats`, `_cursors`, `_runs`; touches no existing table.)
3. First build, off-peak, in the same terminal (reads the log twice the first time to learn the ability edges; ≈ 3-4 min on prod's ~306k log rows incl. the deliberate pauses; safe to repeat):
   `php artisan question-stats:run --full --force --budget=3600`
   The table it prints must say `status done` (if it says `stopped`, run the same command again).
4. Turn on the nightly run: env `QUESTION_STATS_ENABLED=true` on clearcut-main-backend, and add a Coolify **Scheduled Task** on clearcut-main-backend: command `php artisan question-stats:run`, frequency `0 22 * * *` (22:00 UTC = 03:30 IST; if the server's Coolify timezone is Asia/Kolkata use `30 3 * * *`).
5. Check next morning: `/admin/questions` "Last update …" line, or `php artisan tinker --execute="dump(DB::table('question_stat_runs')->latest('id')->first());"`.

**Rollback:** set `QUESTION_STATS_ENABLED=false` (instant, the command then does nothing) and/or delete the Coolify task; to remove fully: revert the merge, then roll back ONLY this migration — find its batch with `php artisan tinker --execute="dump(DB::table('migrations')->where('migration','like','2026_12_04_100000%')->value('batch'));"`, then `php artisan migrate:rollback --batch=<that number> --path=database/migrations/2026_12_04_100000_create_question_stats_tables.php --pretend` (must list only `drop table if exists question_stat…`), then the same without `--pretend` plus `--force` (drops only the 7 new tables). (`--path` alone rolls back only if it is the LAST batch, see §8.4.) Audit rows (`widget_audit_log`, `subject_type=question_quality`) stay as history.

**Tuning later (no deploy needed, env on clearcut-main-backend + redeploy/restart):** `QUESTION_STATS_KEY_SUSPECT_MIN_ATTEMPTS=100`, `QUESTION_STATS_KEY_SUSPECT_STRICT=true` (discrimination `< 0` instead of `≤ 0`); then `php artisan question-stats:run --rejudge --force` re-judges every question from its counters in seconds (reads no answers; without it each question is re-judged when it next gets answers).

## 10. Open questions for the user
1. D1 after the data: keep 30 students (≈ 2,000 labelled questions today) or lower?
2. Discrimination rule: ~17 % of eligible questions flagged locally, many at exactly 0.00 on very easy/hard questions. Keep ≤ 0, or use < 0 / ≥ 100 students?
3. D2: who on the content team works `/admin/questions`, and how often?
4. Scheduler: should a Coolify `schedule:run` task be added for ALL `routes/console.php` entries (trial expiry, renewal reminders, cutoff-meter daily …), not only this one?
5. (2026-12-07) Accept "first answer = first in the answer log" (D10: changes 2 difficulty labels today, backfill artefact only)?
6. (2026-12-07) Accept the approximate discrimination (D11: r 0.74 vs exact; agrees on 61 of 161 discrimination flags)? With it, question 2 matters more: `QUESTION_STATS_KEY_SUSPECT_MIN_ATTEMPTS=100` and/or `QUESTION_STATS_KEY_SUSPECT_STRICT=true` would cut noise; `--rejudge` applies it in seconds.
