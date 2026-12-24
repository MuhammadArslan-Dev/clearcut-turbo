# Phase 178 - CC-202 Test questions: own exam first, other exams as fallback, with a record

**Tickets:** CC-202 (Task, To Do, assignee Muhammad Arslan)
**Repos:** BE (`clearcutoff-main-backend`). No frontend change planned.
**Branch:** `feat/question-pick-own-exam-first` (backend, not created yet) - not committed, not pushed
**Created / start date:** 2026-12-24
**Status:** Not Started - plan written, waits for the user's review. D1 to D3 are open (client), the rest of the plan does not depend on them.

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
- [ ] 1. Read every reader of `exam_attempt_sections.metadata` and `exam_attempt_questions.metadata` (`ExamAttempt*` models, `AnswerLogService`, `QuestionAnswerReader`, `CutoffMeterBackfillAnswers`, result/resume endpoints) and confirm none breaks on a non-null array. Write the finding here.
- [ ] 2. Add one service (e.g. `App\Services\Tests\QuestionPicker`) with `pick($baseQuery, int $limit, int $examId): PickResult`. Own pool = questions whose `exam_instance_id_b` is in `e_instances` of the attempt's `exam_id`. Fallback pool = the same base query minus the own pool. Result: ids in order (own first, then fallback), plus counts: requested, own, fallback, shortfall, fallback count per source exam.
- [ ] 3. Keep the existing efficiency: ids via `pluck('id')` and shuffled in PHP (no `ORDER BY RAND()`), one bulk insert. The own-exam split must not add a per-question query: fetch `id, exam_instance_id_b` once, map instance to exam with one lookup.
- [ ] 4. Make `attachRandomQuestions` use the picker and write metadata: per section `{requested, own, fallback, shortfall, fallback_by_exam: {"<exam_id>": n}}`, per question `{source_exam_id, fallback: true|false}`. Rows that are not fallback may omit metadata to keep the insert light (D4).
- [ ] 5. Same-section rule for fallback = the base query's own `section_id` (sectional and full-length) or `chapter_id` (chapter test), as today. Final wording waits for D1.
- [ ] 6. Tests (sqlite `:memory:` only, never the MySQL `clearcut`): enough own questions gives the same count and no fallback; short gives fallback from other exams of the same section only; zero own questions; no questions anywhere (same error as today); metadata saved as described; other user's token cannot read another attempt.
- [ ] 7. Report recipe: SQL over `exam_attempt_sections.metadata` (JSON_EXTRACT) grouped by `exam_attempts.exam_id` for shortage and by `fallback_by_exam` for sources. Put the final queries in section 4.
- [ ] 8. Backend deploy is by push to `main` (needs the user's explicit go-ahead). After deploy, create one real test per type and check metadata.

## 4. Progress / completed changes
- 2026-12-24: research only, no code. Found the live path and the two empty metadata columns (see section 1). Nothing committed.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-24 | Storage for the record | No new table. Use existing `exam_attempt_sections.metadata` and `exam_attempt_questions.metadata` (user) |
| 2026-12-24 | Must not break existing features | Yes. Old attempts keep NULL metadata, no reader may require it (user) |
| open | D1: what is "same section"? The same `section_id`, or a section with the same name in another exam (e.g. "General Studies")? Questions also carry `section_id_b`, check which one the live path uses | Client |
| open | D2: which tests? Only full-length, sectional, chapter (live `createExam`), or also mini/topic test and first practice test, and the daily test? | Client / user |
| open | D3: title says "weightage". Does it mean topic trend weightage (phase 156 to 160 algorithm plan) or only exam priority? | Client |
| open | D4: write per-question metadata only for fallback questions (lighter) or for all questions (simpler queries)? Recommendation: fallback questions only, per-section counts for all | User |

## 6. Blockers / risks
- D1 to D3 decide the final rule. Steps 1 to 4 can start after review, since they do not depend on them.
- ⚠️ `createExam` runs in a DB transaction and already costs a lot on full-length tests (see the note at the top of `attachRandomQuestions`, TEST-ISSUE-REPORT.md). The split must not bring back per-row queries.
- ⚠️ Exams with 0 own questions (10, 11, 17 locally) will now always fall back. That changes what those learners see (they get other exams' questions). Confirm with the client that this is wanted, not a data gap to fill first.
- ⚠️ A test can still end short if all exams together have too few questions in the section. Same as today, but now visible as `shortfall`.
- Local DB data may differ from production. Re-run the per-exam question count on production (read-only) before relying on the numbers above.
- Backend tests must not use RefreshDatabase against the local MySQL (it emptied `clearcut` once).

## 7. Dependencies / packages added
None. No migration, no env var.

## 8. Tests and verification
- [ ] Baseline on the OLD code: number of queries and time of `createExam` for full-length, sectional and chapter, plus the attempt rows it creates
- [ ] Break-it pass done (DEVELOPMENT_RULES §8.1): dead taps · retry = +1 request · double tap · network failures · en/hi/mr at 390px · numbers vs DB · analytics · other callers of shared code · (backend) second user's token, duplicates, invalid input
- [ ] **Not verified:** (fill after build)
- [ ] Old attempts (NULL metadata) still open, resume and show results

## 9. Next steps
1. The user reviews this plan and answers D1 to D4 (or says to go with the stated recommendation).
2. Create the backend branch and do step 1 (list every metadata reader) first.
