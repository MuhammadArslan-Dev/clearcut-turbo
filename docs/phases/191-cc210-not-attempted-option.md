# Phase 191 — CC-210 Exam-level 5th option "Not attempted" and scoring rules

**Tickets:** CC-210 (assignee Muhammad Arslan, High; screenshot attached by Ganesh Jaiswal, not read yet)
**Repos:** BE (`clearcutoff-main-backend`) · CM (`apps/dashboard`)
**Branch:** one dedicated branch per repo, created from `main` when the plan is approved (not created yet) — not committed, not pushed
**Created / start date:** 2026-12-30
**Status:** In Progress (plan approved) — D1 to D4 answered with the recommended options on 2026-12-30, screenshot read. Backend B1 to B7 written on BE branch `phase-191-not-attempted-option` (uncommitted); Pest tests pass (ScoringTest 16/16). Backend committed `e8e7c46`. Frontend F1 to F5 written on CM branch `phase-191-not-attempted-option` (uncommitted), typecheck and colour guard clean; not yet seen in a browser.

> Resume rule: a fresh session reads this file, then `docs/DEVELOPMENT_RULES.md`, then `TEST-ISSUE-REPORT.md` (exam attempt audit) before touching code.

---

## 1. Problem / objective

Older exams have 4 options. HSSC has a 5th option, "Not attempted" (Hindi: "uttar nahi dena chahte"), which the test engine does not handle. We need an exam-level switch for the 5th option and per-exam scoring for it, plus a separate "Blank" outcome and a warning before submit.

**Rule chosen by the user (2026-12-30):** the switch lives in the existing `exams.marking_schema` JSON as a new key `not_attempted_option`.
- `{"correct":1,"wrong":-0.25,"unattempted":-1,"not_attempted_option":true}` → 5th option shown.
- Key missing or false → exactly today's behaviour (4 options). Today only HSSC has a negative `unattempted`, but we do NOT derive the option from that value, because "blank deduction" and "5th option exists" are two different things.
- The client (content team) adds the key in the exam sheet. Until they do, nothing changes anywhere.

Marks table (from the ticket):

| User action | Result label | Marks |
|---|---|---|
| Correct option 1-4 | Correct | `correct` |
| Wrong option 1-4 | Wrong | `wrong` (0 or negative) |
| 5th option | Not attempted | 0, always |
| Nothing marked | Blank | `unattempted` (deduction), full length tests only |

## 2. Scope

- **In:**
  - BE: read the flag, expose it, accept option 5 only for flagged exams, score it, split Blank vs Not attempted in the result, limit blank deduction to full length tests.
  - CM: show the 5th option on the exam attempt screen, count it correctly, warn about blanks before submit, show the two outcomes separately in the result and review.
  - i18n en / hi / mr for every new string.
- **Out (explicitly not doing):**
  - No new DB column or migration (the flag rides in `marking_schema`).
  - No change to question upload, sync of questions, explanation pages or any `correct_option` data (stays 1-4).
  - Daily test, topic (mini) test, first practice test and practice test keep 4 options (see D2).
  - No admin UI for the flag in this phase (client edits the sheet; admin Exams page can show it read-only later).
  - HSSC rule values are not changed by us (see 6, blocker B1).

## 3. Implementation plan

Backend (`C:\laragon\www\clearcutoff-main-backend`)
- [ ] B1. `ScoringService`: new `examOptions(?int $examId): array{not_attempted_option:bool}` reading `exams.marking_schema` through the existing `decode()` (it is a double-encoded string). Strict `=== true` check so `"false"`, `0`, `"no"` mean off.
- [ ] B2. `ScoringService::score($items, $examId, $ctx = [])`: `$ctx['blank_deduction']` (bool). Selected `5` when the exam flag is on → status `not_attempted`, marks 0, not counted as correct or wrong. Selected `5` when the flag is off → treated as invalid input, same as `wrong` is NOT acceptable here (see B3, rejected earlier at the request layer). Selected null → status `unanswered` (Blank), marks = `unattempted` only if `blank_deduction`, else 0.
- [ ] B3. `ExamController::submitAnswer` / `markReview` (`in:1,2,3,4`, lines ~639 and ~764): allow `5` only when the attempt's exam has the flag; otherwise keep the 422. Never store `is_correct = true` for 5. `correctOption()` stays 1-4 so a 5th option can never be the key.
- [ ] B4. `ExamController::endExam`: pass `blank_deduction = ($exam->type === 'full-length')` (confirm the exact `type` strings in `exam_attempts.type`), keep the `is_correct` re-derive loop, store `not_attempted` in `result` and in each `sections[]` row. Old results without the key stay valid (frontend defaults to 0).
- [ ] B5. Expose to the attempt and result payloads: `ExamResourceNew` (attempt) gets `settings: { not_attempted_option, blank_deduction }`; `ExamResource` / `ExamSyncResource` get `has_not_attempted_option` (boolean, no raw JSON for the frontend to parse).
- [ ] B6. Other readers of `user_option`: `AnswerLogService` (Cutoff Meter), `QuestionAnswerReader` / `QuestionStats*`, `QuestionStatsExact`. Option 5 must count as skipped, never as a wrong answer and never as a pick of option E. Check each one.
- [ ] B7. Pest tests (sqlite memory only, never the local DB): flag on/off, option 5 accepted/rejected, marks for the 4 rows of the table, blank deduction only in full length, section totals, old result shape, `correct_option = 5` impossible.

Frontend (`apps/dashboard`)
- [ ] F1. Attempt screen (`exam/pages/mainContent.tsx`, `exam/components/QuestionViewPanel.tsx`): if `exam.settings.not_attempted_option`, append a 5th `QOption` (reuse the existing component and `OptionsGrid`; no new colours). It is a fixed button from the exam setting, never from question data. Label from i18n. Payload `user_option: "5"` (the current code sends `String(index + 1)`, so index 4).
- [ ] F2. `useExamStore` stats: a question with option 5 is "answered" for the navigator (so the learner can move on) but counted separately as Not attempted; Blank = total − answered − not attempted. Check `getStats()` and `QuestionFilter`, `QuestionNavigationPanel`, `QuestionsDock`.
- [ ] F3. `ExamEndConfirmationSheet`: today "unanswered" uses `notVisited`, which is not the same as blank. Add the Blank count; show "X questions are blank, marks will be deducted" only when `settings.blank_deduction` is true and the exam has a negative `unattempted` and X > 0. Otherwise keep the current rows.
- [ ] F4. Result and review (`exam-report/ExamReportSheet.tsx`, `exam-outcome/ExamOutcomeSheet.tsx`): legend and counts show Correct, Wrong, Not attempted, Blank as four separate things (today `skipped = result.unanswered`). The review of a question where the learner chose 5 shows the chosen state on the 5th option chip, not on options 1-4 (`userOption` index 4 must not highlight a missing option).
- [ ] F5. i18n en/hi/mr in `messages/` (register nothing new unless a new namespace file is added). Hindi and Marathi copy goes through write-like-human and is flagged for native review.
- [ ] F6. Amplitude: reuse existing events, add properties only (for example `not_attempted_count` on the existing test-submit event). No new event names.

## 4. Progress / completed changes

- 2026-12-30 (backend, branch `phase-191-not-attempted-option`, uncommitted, Pint passes, php -l clean):
  - `app/Services/Scoring/ScoringService.php`: `NOT_ATTEMPTED_OPTION = 5`, `examOptions()` (strict `=== true`), `score($items,$examId,$ctx)` with `blank_deduction` (default false, so daily/topic/practice no longer deduct blanks, per D1), new status `not_attempted` (0 marks, never right or wrong, even if the switch is later turned off), `not_attempted` in totals and sections.
  - `app/Http/Controllers/API/V2/ExamController.php`: `user_option` accepts 1-5; new `assertOptionAllowed()` gives 422 for 5 on an exam without the switch; option 5 stores `is_correct = null`; `endExam` passes `blank_deduction = type === 'full-length'`, stores `result.not_attempted`.
  - `app/Http/Resources/Exam/ExamResourceNew.php`: attempt payload has `settings.not_attempted_option` and `settings.blank_deduction` (full length + negative exam-level `unattempted`; warning only, scoring decides marks). Decision: `ExamResource`/`ExamSyncResource` are NOT changed (the attempt payload is the only consumer).
  - `AnswerLogService` (Cutoff Meter) and `QuestionAnswerReader::examAttemptSkips`: option 5 is a skip, never a wrong answer.
  - `tests/Feature/ScoringTest.php`: 5 new CC-210 tests (switch strictness, marks table, blank only on full length, correct key can't be 5, answer API 422/200, end-exam split, chapter test, other user's token). Run on 2026-12-30 with the user's go-ahead: `DB_CONNECTION=mysql DB_DATABASE=clearcut php artisan test tests/Feature/ScoringTest.php` (DatabaseTransactions, rolls back) → 16 passed, 165 assertions (5 new + 11 old).
- 2026-12-30 (frontend, branch `phase-191-not-attempted-option` from `main`, uncommitted):
  - New `apps/dashboard/src/components/features/exam/notAttempted.ts` (local index 4 = server "5", `withNotAttemptedOption`, `isNotAttemptedLocal/Server`).
  - `exam/types/exam.ts`: `Exam.settings` (`ExamSettings`). `exam/store/useExamStore.ts`: `SectionStats.notAttempted`, counted inside `answered`.
  - `exam/pages/mainContent.tsx`: 5th `QOption` row after the question's own options when `exam.settings.not_attempted_option`, label by the question's language (en/hi/mr). Save, clear and mark-review send "5" through the existing `index + 1` path, no change needed there.
  - `ExamEndConfirmationSheet.tsx`: danger row "X questions are blank, marks will be deducted" only when `settings.blank_deduction` and blank (= total − answered) > 0.
  - `ReportSummary.tsx` / `ExamReportSheet.tsx`: for exams with the 5th option, "Skipped" becomes "Blank" and a separate "Not attempted" tile, bar segment and legend appear; review chip "Not attempted" for a question where option 5 was picked. 4-option exams render exactly as before.
  - i18n: `modals.examNotAttempted` (optionEn/Hi/Mr), `modals.examSubmission.blankDeduction`, `modals.performanceReport.legend.notAttempted/blank` in en, hi, mr.
  - Checks: `tsc` no errors in the touched files (82 pre-existing errors elsewhere), eslint shows only old `any` errors, `pnpm check:colors` passes.
- 2026-12-30: ticket read from Jira (screenshot not opened). Code mapped: scoring in `app/Services/Scoring/ScoringService.php`, submit in `ExamController::endExam`, answer validation `in:1,2,3,4` in `ExamController` (~639, ~764), attempt UI in `exam/pages/mainContent.tsx`, confirm sheet `ExamEndConfirmationSheet.tsx`, result `ExamReportSheet.tsx`. No code changed.

## 5. Decision log

| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-30 | How is the 5th option switched on? | `marking_schema.not_attempted_option: true`; missing key = 4 options as today (user) |
| 2026-12-30 | Negative marking and blank deduction | Taken from the same schema (`wrong`, `unattempted`); handle negatives correctly (user) |
| 2026-12-30 D1 | Blank deduction "full length only" also for instance-level `e_instances.marking_scheme.unattempted` (REET_2011 has -1) and for exams without the flag? Today the deduction applies to every test type. Proposal: yes, limit it to full length everywhere, as the ticket says. | Recommended option accepted (user) |
| 2026-12-30 D2 | Which test types show the 5th option: only full length, or also sectional/chapter tests created through `ExamController`? Daily, topic and practice stay 4 options. Proposal: every attempt created by `ExamController` for a flagged exam. | Recommended option accepted (user) |
| 2026-12-30 D3 | Is the 5th option "answered" for the Save and Next button and the navigator colour (so the learner can leave the question)? Proposal: yes, shown as its own status in the result only. | Recommended option accepted (user) |
| 2026-12-30 D4 | Old submitted attempts: leave as they are (no re-score). Proposal: yes. | Recommended option accepted (user) |

## 6. Blockers / risks

- **B1 (client):** HSSC Staff Nurse negative marking and blank deduction must come from the official advertisement before the sheet is changed. The local DB shows HSSC at `wrong -0.25, unattempted -1`; deduction values differ between HSSC advertisements, so do not assume.
- ⚠️ `marking_schema` is overwritten by the Exams sync from the BigQuery sheet. The new key must be added in the sheet too, or the next sync removes it. Tell the client.
- ⚠️ The field is stored double-encoded on many rows; every reader must go through `ScoringService::decode()`, never `json_decode` once.
- ⚠️ Behaviour change (D1): blank deduction stops applying to non-full-length tests. This changes marks for any exam with a negative `unattempted`. Check REET and HSSC numbers before and after.
- ⚠️ Cutoff Meter and question stats must not treat 5 as an answer (B6). Dashboard Sentry/Amplitude consumers of `result.unanswered` keep meaning Blank.
- Risk: the frontend currently maps option index to `index + 1`; a 5th item must not shift the correct-answer highlight in review for 4-option data.
- Screenshot read (2026-12-30, saved at Downloads/image-20261230-053736.png): a real HSSC paper. Each question lists (1) to (4) and then "(5) Not attempted" as the last line, in the same list and style as the other options, in Hindi and English (Hindi: uttar nahi dena chahte). So F1 is simply a 5th row at the end of the same option list, same component, no separate button style. The screenshot shows only the question paper, nothing about the result or warning layout, so F3/F4 follow the existing design system.

## 7. Dependencies / packages added

None. No migration. No env var. Content team updates `marking_schema` in the sheet.

## 8. Tests and verification

- [ ] Baseline measured on the OLD code (HSSC and one 4-option exam: submit with blank + wrong answers, note marks and result JSON)
- [x] Backend Pest tests (B7), ScoringTest 16/16 on sqlite memory; `php artisan test --list-tests` first, never run RefreshDatabase against local `clearcut`
- [x] Break-it pass (done through the Playwright run above; offline Save and Next, Tab focus and tap-again-to-clear are PRE-EXISTING gaps, see section 9)
- [ ] (original checklist) Break-it pass (DEVELOPMENT_RULES §8.1): dead taps on the 5th option · retry = +1 request · double tap · answer API failing · en/hi/mr at 390px · numbers vs DB · analytics properties · other callers of `ScoringService` (daily, mini, first practice, cutoff meter backfill) · second user's token · option 5 sent for an exam without the flag (must 422) · option 0, 6, "5 " as invalid input
- [x] Playwright check (2026-12-30, `sonnet` subagent, user 27620, HSSC stage 186): 5th row en/hi, option 5 saves "5" and restores after refresh, clear works, confirm sheet blank count = DB (60 then 4, 0 when all answered), full-length `blank_deduction` true / chapter false, result tiles Blank vs Not attempted match DB, 0/6/7/abc give 422, option 5 on a 4-option exam 422, another user's attempt 404, double tap = 1 request, 390px hi/mr no overflow. One defect found and fixed: review chip showed Incorrect for option 5 (`Number(null)===0`).
- [x] Related tests (2026-12-30, user's ok): sqlite memory: CutoffMeterTest + QuestionStatsTest + StreakByTestTest → 29 passed, 23 skipped (needs MySQL), incl. "reads skips from exam attempts". One `QuestionStatsTest` "fixed number of queries" failure appeared once and did not repeat in 3 reruns (flaky). MySQL `clearcut`: 5 failures (2 CutoffMeterTest, 3 ProgressTrackerTest) are PRE-EXISTING: same 5 fail on pristine code with my patch removed (patch saved and re-applied; same 6 files / 223 lines).
- [ ] **Not verified so far:** `composer test` on sqlite as CI runs it; CutoffMeter MySQL-only tests for option 5 skips (the exam-attempt answer log path with a real option 5 row has no dedicated test yet); Marathi text on the 5th row (no mr question data locally); Hindi/Marathi copy by a native speaker; result screen at 390px in hi/mr; a separate sectional HSSC test; the 5 pre-existing failures are not investigated. HSSC scoring in practice: e_instances 111 to 116 carry {correct 1, wrong 0, unattempted -1} with negative_marking 0, so wrong and blank cost 0 today even though exams.marking_schema says wrong -0.25: needs the client's official rule.

## 9. Next steps

1. User reviews this plan and answers D1 to D4, and shares the Jira screenshot or says to download it.
2. Create the branches from `main` in BE and CM, read `TEST-ISSUE-REPORT.md`, then build B1 to B7 first (backend alone can be tested with Pest), then F1 to F6.
3. Tell the client: add `not_attempted_option: true` to the HSSC `marking_schema` in the sheet, and send the official Staff Nurse marking rule.

### Done 2026-12-30
- Backend commit `e8e7c46`, frontend commit `05e1e5c`, both on branch `phase-191-not-attempted-option`, not merged, not pushed.
- Local test setup (local DB only): HSSC `marking_schema` got `not_attempted_option: true`; view `v_exam_enrollments` recreated with SQL SECURITY INVOKER (its definer `mysql`@`%` did not exist locally); fixture user 27620 enrolled via the app's EnrollmentSyncService.
- Pre-existing gaps seen, not part of this ticket: tap on a selected option does not clear it; the "answer not saved" toast never shows (no ToastContainer mounted); option rows are not keyboard focusable; start modal says "No negative marking" as static copy.
- Open: client to add the key to the HSSC sheet and send the Staff Nurse marking rule; option card padding reduced on the exam attempt screen (user feedback).

### Report layout (2026-12-30, user feedback)
- Performance Report: Analysis shows the 5th "Not attempted" row (amber border when picked, new `selected` state in `@clearcut/ui/option-card`, additive).
- Summary and Analysis tabs removed: one scroll, summary first, then the "Analysis" heading and the question list (section pills stick under the header while the list is on screen). The "Tab Viewed" report event went with the tabs. "Marks by section" and "Your test habits" removed (`TestHabits.tsx` now unused, left in place).
- Browser check (sonnet subagent): en 1280px, hi/mr 390px, HSSC full-length and chapter, HTET control: all pass. Open question, not from this change: the General Awareness section shows the Hindi section's questions (empty section falls back to the previous list).
