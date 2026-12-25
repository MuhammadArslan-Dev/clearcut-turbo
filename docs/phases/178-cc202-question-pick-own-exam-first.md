# Phase 178 - CC-202 Test questions: own exam first, other exams as fallback, with a record

**Tickets:** CC-202 (Task, To Do, assignee Muhammad Arslan)
**Repos:** BE (`clearcutoff-main-backend`). No frontend change planned.
**Branch:** `feat/question-pick-own-exam-first` (backend, commit `922ab75`) - not pushed, not merged
**Created / start date:** 2026-12-24
**Status:** In Review - built on the recommended defaults (D2, D4), committed on the backend branch, not pushed. D1 and D3 still wait for the client. Real local flow verified for a sectional test; chapter and full-length not run for real.

> Phase doc first: no implementation before the user has reviewed this plan.

---

## 1. Problem / objective
CC-202: whenever a test is generated, questions must come first from the exam the test is for. If that exam has too few, the rest comes from other exams, from the same section only.

Today the live engine does not look at the exam at all. `API/V2/ExamController::createExam` picks questions with `QuestionNew::where('section_id', …)` (sectional, full-length) or `where('chapter_id', …)` (chapter test), then shuffles the ids in PHP (`attachRandomQuestions`). There is also no record of how many questions an exam is short of or which other exams filled the gap.

The user also wants this tracked: which exam runs short, and which other exams' questions were used, so it can be reported later. **No new table. Nothing existing may break.**

Evidence (local DB `clearcut`, read only): `question_new.exam_instance_id_b` links a question to an instance, `e_instances.exam_id` links the instance to the exam. Questions per exam today: exams 10, 11, 17 have 0 own questions, exam 12 has 1,110, exam 13 has 1,410, exam 1 has 12,110. So the shortage is real and uneven.

## 2. Scope
- **In:**
  - One shared picker used by `createExam` (sectional, full-length and chapter branches): own exam first, then other exams of the same section.
  - Tracking in two existing JSON columns that are empty today (0 rows with metadata): `exam_attempt_sections.metadata` and `exam_attempt_questions.metadata`.
  - Backend tests for the picker and for the unchanged behaviour when the exam has enough questions.
  - A read-only SQL/report recipe (in this doc) to answer "which exam is short, which exams fill it".
- **Out (explicitly not doing):**
  - New tables or new columns. No migration.
  - Changing question counts, marks, timing, pricing, credits or the paywall.
  - Legacy V1 controllers (`ExamTestController::createTest`, `SectionalTestController`), unless D2 says so. They already filter by exam instance, they are not the live path.
  - Daily test (`PersonalizedDailyTestService`): content is fixed per (section, chapter), not per exam. Only if D2 says so.
  - Any frontend change. The attempt payload keeps its shape.

## 3. Implementation plan
- [x] 1. Read every reader of `exam_attempt_sections.metadata` and `exam_attempt_questions.metadata` (`ExamAttempt*` models, `AnswerLogService`, `QuestionAnswerReader`, `CutoffMeterBackfillAnswers`, result/resume endpoints) and confirm none breaks on a non-null array. Write the finding here.
- [x] 2. Add one service (e.g. `App\Services\Tests\QuestionPicker`) with `pick($baseQuery, int $limit, int $examId): PickResult`. Own pool = questions whose `exam_instance_id_b` is in `e_instances` of the attempt's `exam_id`. Fallback pool = the same base query minus the own pool. Result: ids in order (own first, then fallback), plus counts: requested, own, fallback, shortfall, fallback count per source exam.
- [x] 3. Keep the existing efficiency: ids via `pluck('id')` and shuffled in PHP (no `ORDER BY RAND()`), one bulk insert. The own-exam split must not add a per-question query: fetch `id, exam_instance_id_b` once, map instance to exam with one lookup.
- [x] 4. Make `attachRandomQuestions` use the picker and write metadata: per section `{requested, own, fallback, shortfall, fallback_by_exam: {"<exam_id>": n}}`, per question `{source_exam_id, fallback: true|false}`. Rows that are not fallback may omit metadata to keep the insert light (D4).
- [x] 5. Same-section rule for fallback = the base query's own `section_id` (sectional and full-length) or `chapter_id` (chapter test), as today. Final wording waits for D1.
- [x] 6. Tests (sqlite `:memory:` only, never the MySQL `clearcut`): enough own questions gives the same count and no fallback; short gives fallback from other exams of the same section only; zero own questions; no questions anywhere (same error as today); metadata saved as described; other user's token cannot read another attempt.
- [x] 7. Report recipe: SQL over `exam_attempt_sections.metadata` (JSON_EXTRACT) grouped by `exam_attempts.exam_id` for shortage and by `fallback_by_exam` for sources. Put the final queries in section 4.
- [x] 8. Admin view: read-only "Question coverage" block inside `/admin/content-health` (per exam: sections, needed top-up, questions from other exams, short, borrowed from). No new table, reads the same JSON columns.
- [ ] 9. Backend deploy is by push to `main` (needs the user's explicit go-ahead). After deploy, create one real test per type and check metadata.

## 4. Progress / completed changes
- 2026-12-24: research only: found the live path and the two empty metadata columns (see section 1).
- 2026-12-24 (BE, commit `922ab75`, branch `feat/question-pick-own-exam-first`): `app/Services/Tests/QuestionPicker.php` (new), `API/V2/ExamController.php` (`attachRandomQuestions` uses the picker, 3 call sites pass `$course->exam_id`), `ExamAttemptSection` and `ExamAttemptQuestion` (`metadata` cast `array` and `$hidden`), `tests/Feature/QuestionPickerTest.php` (9 tests, 55 assertions, sqlite memory).
- Step 1 finding: no code reads either metadata column (every user of both models checked). `endExam` loads `sections` without a column list, so the new data would have reached the client: hence `$hidden`.
- Stored record: section `{requested, own, fallback, shortfall, fallback_by_exam: {"<exam_id>": n}}` (always a JSON object); question `{source_exam_id, fallback: true}` for fallback questions only, NULL otherwise.
- Real local test (user `aaaaa`, HTET, attempt 21052, sectional Hindi): `{"requested":60,"own":60,"fallback":0,"shortfall":0}`, 60 question rows with NULL metadata, exam page rendered 60 questions. Read-only picker run on real data: exams 10 and 12 have 0 own questions in section 7, so all 60 come from exam 1.
- 2026-12-25 (BE, commit `3a931f1`, same branch): `app/Services/Admin/QuestionCoverageService.php` (new, last 30 days, cached 10 min, exam taken from the enrolment), `ContentHealthController`, `content-health/index.blade.php` + `_coverage.blade.php`, 1 new test in `ContentHealthTest` (21 tests pass together with the picker tests). Checked in the real local admin: one row (HTET, 1 section, no top-up). The exam filter on that page does not apply to this block.
- Behaviour change to tell the client: when the exam has enough own questions the test now uses only those (before, the whole section pool of every exam was mixed).

Report recipe (read only), shortage per exam and the exams that fill it:
```sql
-- sections that needed a top-up, per enrolled exam
SELECT e.exam_id, COUNT(*) AS sections, SUM(JSON_EXTRACT(s.metadata,'$.fallback')) AS fallback_questions,
       SUM(JSON_EXTRACT(s.metadata,'$.shortfall')) AS shortfall
FROM exam_attempt_sections s JOIN exam_attempts a ON a.id = s.exam_attempt_id
JOIN u_exam_enrollments e ON e.group_code = a.course_id
WHERE s.metadata IS NOT NULL AND JSON_EXTRACT(s.metadata,'$.fallback') > 0
GROUP BY e.exam_id;
-- which exams' questions were used as fallback
SELECT JSON_UNQUOTE(JSON_EXTRACT(q.metadata,'$.source_exam_id')) AS source_exam, COUNT(*) AS uses
FROM exam_attempt_questions q WHERE q.metadata IS NOT NULL GROUP BY source_exam;
```
(`exam_attempts.exam_id` is NULL on new attempts, so the first query joins the enrollment through `course_id`. Not run on production.)

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-24 | Storage for the record | No new table. Use existing `exam_attempt_sections.metadata` and `exam_attempt_questions.metadata` (user) |
| 2026-12-24 | Must not break existing features | Yes. Old attempts keep NULL metadata, no reader may require it (user) |
| 2026-12-24 | D2 and D4 | User: "go with my recommendation". D2 = the three live tests in `createExam` only, D4 = per-question metadata for fallback questions only |
| open | D1: what is "same section"? The same `section_id`, or a section with the same name in another exam (e.g. "General Studies")? Questions also carry `section_id_b`, check which one the live path uses | Client |
| open | D2: which tests? Only full-length, sectional, chapter (live `createExam`), or also mini/topic test and first practice test, and the daily test? | Client / user |
| open | D3: title says "weightage". Does it mean topic trend weightage (phase 156 to 160 algorithm plan) or only exam priority? | Client |
| open | D4: write per-question metadata only for fallback questions (lighter) or for all questions (simpler queries)? Recommendation: fallback questions only, per-section counts for all | User |

## 6. Blockers / risks
- D1 to D3 decide the final rule. Steps 1 to 4 can start after review, since they do not depend on them.
- ⚠️ `createExam` runs in a DB transaction and already costs a lot on full-length tests (see the note at the top of `attachRandomQuestions`, TEST-ISSUE-REPORT.md). The split must not bring back per-row queries.
- ⚠️ Exams with 0 own questions (10, 11, 17 locally) will now always fall back. That changes what those learners see (they get other exams' questions). Confirm with the client that this is wanted, not a data gap to fill first.
- ⚠️ A test can still end short if all exams together have too few questions in the section. Same as today, but now visible as `shortfall`.
- Pre-existing, not touched: the sectional popup says 30 questions but `createExam` uses the section's `total_questions` (60 for Hindi), so the test has 60. Tell the client.
- Pre-existing: `exam_attempts.exam_id` is NULL on new attempts. Decide whether to fill it (a separate change).
- Local DB data may differ from production. Re-run the per-exam question count on production (read-only) before relying on the numbers above.
- Backend tests must not use RefreshDatabase against the local MySQL (it emptied `clearcut` once).

## 7. Dependencies / packages added
None. No migration, no env var.

## 8. Tests and verification
- [ ] Baseline on the OLD code: number of queries and time of `createExam` (not measured; the picker adds one query per unit plus one small UPDATE per unit)
- [ ] Break-it pass done (DEVELOPMENT_RULES §8.1): dead taps · retry = +1 request · double tap · network failures · en/hi/mr at 390px · numbers vs DB · analytics · other callers of shared code · (backend) second user's token, duplicates, invalid input
- [x] `php artisan test tests/Feature/QuestionPickerTest.php`: 9 passed. `ScoringTest`, `CutoffMeterTest`, `QuestionStatsTest` ran (29 passed); `FreeTestCreditsTest`, `ScoringTest`, `CutoffMeterTest` mostly skip here (they need the scratch MySQL DB `clearcut_p132_test`, which does not exist on this PC; no extra DB was created).
- [x] Real local sectional test through the dashboard (see section 4).
- [ ] **Not verified:** coverage block with real top-up data and on a phone width (only unit-tested), and its speed on the big production tables; chapter test and full-length for real; a paid user's credit / paywall path; the React Native app; production numbers; query count / time of `createExam` before and after.
- [ ] Old attempts (NULL metadata) still open, resume and show results

## 9. Next steps
1. Client answers D1 (what "same section" means) and D3 (weightage). D1 may change the fallback pool rule.
2. Run a real chapter test and a full-length test locally, then decide on merge. Push to `main` only with the user's explicit go-ahead (it auto-deploys the backend).
3. After deploy: create one real test per type and check the metadata, then run the report recipe on production (read only).
4. Open: fill `exam_attempts.exam_id`?
