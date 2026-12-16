# Phase 171 - Resume option in the "Your attempts" modal (chapter, sectional, full-length tests)

**Tickets:** (new, from client feedback on `/test-series/<id>?testType=sectional-tests`)
**Repos:** CM (apps/dashboard) · BE (clearcutoff-main-backend)
**Branch:** CM `feat/test-resume-option`; BE branch not created yet (waits for decision D1) - nothing pushed
**Created / start date:** 2026-12-16
**Status:** In Progress - frontend part started; the backend part is Blocked - Decision (D1, D2)

---

## 1. Problem / objective
The "Your attempts" modal lists every attempt of a test as a card with a "View report" button. The list endpoint (`GET /v2/exam/exam-attempts-list`) returns attempts with status `in_progress` AND `submitted`. So a learner who pressed Back without pressing End sees a card with score 0 and a "View report" button that opens an empty report.

Wanted (client):
- Attempt the learner ended (status `submitted`): card as today, **View report**.
- Attempt the learner left without End (status `in_progress`): card shows **Resume** (continue the same attempt), not View report.
- Same for chapter, sectional and full-length tests (one modal serves all three).

## 2. What exists today (checked in code)
| Piece | Fact |
|---|---|
| Modal | `components/features/test-series/components/modals/AttemptHistoryModal.tsx`, one card per attempt, always View report |
| List API | `ExamController::examAttemptsList`, raw `ExamAttempt` rows, statuses `in_progress` + `submitted`; `expired` rows are not returned |
| Open an attempt | `/exam/<attempt uuid>`; `getExam` returns the attempt with saved answers (`user_option`, `visited`, `marked_for_review`) |
| Timer on open | Frontend already uses `total_duration_seconds - time_used_seconds` (`useExamStore.ts:162`) and a 60 s heartbeat; `time_used_seconds` only grows through heartbeats (max 65 s each), so time spent away is NOT counted |
| Start a test | `createExam` always makes a NEW attempt (only a 10 s double-tap guard returns the previous one). The old unfinished attempt stays `in_progress` forever |
| Answer save | `assertExamMutable` rejects when `now > started_at + total_duration + 10 s` (wall clock, added for TEST-ISSUE-REPORT Security High #3) |

## 3. The blocker (why backend work is needed)
`assertExamMutable` uses the wall clock from `started_at`. A learner who leaves a 10 minute chapter test after 3 minutes and comes back an hour later has 7 minutes left by `time_used_seconds`, but every answer save is refused with "This exam has expired". So a Resume button without a backend change only works while the original wall-clock window is still open (for a chapter test, 10 minutes after the start).

## 4. Scope
- **In:** Resume vs View report on the card by status; Resume opens the same attempt; en/hi/mr label; analytics; backend rule so a resumed attempt can save answers (after D1).
- **Out:** changing how End/auto-submit works, the report page, daily tests (they already have their own Resume), new exam UI.

## 5. Implementation plan
Frontend (no decision needed):
- [ ] `AttemptCard`: status `in_progress` -> badge "In progress", no score/cutoff chip, button **Resume** (primary style); status `submitted` -> unchanged.
- [ ] Resume = close the modal and `flow.push('/exam/<uuid>')` (same navigation `CountDownModal` uses); no new attempt is created.
- [ ] Hide Resume when the attempt has no time left (`time_used_seconds >= total_duration_seconds`): the card shows "Time over" and no button (D3).
- [ ] i18n `testListContent.sectionalTestAttempts.resume`, `.inProgress` in en/hi/mr (+ `en.d.json.ts`).
- [ ] Analytics: reuse the existing test events (add a property `resumed: true` to the existing start event, not a new event) - check `lib/analytics/testFunnel.ts` first.
Backend (after D1):
- [ ] Anchor the "expired" wall-clock check to the resume, not only to `started_at` (see D1 options).
- [ ] Feature test: resume after the original window, answer saved; second user's token gets 404; a resumed attempt still expires when `time_used_seconds` is used up.

## 6. Decision log (waiting for the user)
| # | Question | Options | My pick |
|---|---|---|---|
| D1 | How should a resumed attempt be allowed to save answers after the original window? | (a) new `resume` endpoint that moves `started_at` to `now - time_used_seconds` (no migration; the original start time is lost) · (b) new nullable column `resumed_at` + `used_at_resume`, deadline = `resumed_at + remaining` (migration, keeps `started_at`) | (b), cleaner, original start date stays for history/analytics |
| D2 | How long can an unfinished attempt be resumed? | unlimited (until its time is used up) · 24 h · 7 days | 7 days; older ones show "Time over" and are not resumable |
| D3 | An unfinished attempt with no time left or past the window: what does the card show? | hide it · show "Time over" without a button · auto-submit it so View report works | auto-submit is the best result for the learner but touches scoring; "Time over" without a button is the safe first step |
| D4 | Should "Re-attempt" start a fresh attempt even when an unfinished one exists? | yes (as today) · warn first ("You have an unfinished attempt") | yes, and Resume sits on the card, so no extra warning |

## 7. Progress / completed changes
- 2026-12-16: plan written, code read (files above). Frontend started on branch `feat/test-resume-option`.
- 2026-12-16: `AttemptHistoryModal.tsx` (In progress badge + Resume, Time over), `messages/{en,hi,mr}/testListContent.json` (resume, inProgress, timeOver). Playwright (390 and 1536 px, en/hi/mr, sectional + chapter): Resume opens the same attempt, no create-exam, double click = one navigation.
- 2026-12-16: found while testing Resume (existing exam page bugs, also hit by F5): (1) the server stores answers "1".."4", the screen uses "0".."3", so a reloaded attempt showed every answer one option off and Save & Next re-saved the wrong option. `useExamStore.setExam` now converts to 0-based on a copy (the report shares the react-query cache and reads 1-based). (2) The selected option was only synced when the question index changed, so a freshly loaded attempt showed nothing selected. The `mainContent.tsx` effect now also depends on `question?.id`. Playwright (chapter test, desktop 1280): saved D/A/C come back as D/A/C after Resume and after F5, the Q1 re-save sends 4, the report of an older attempt still opens.

- 2026-12-16 (list cards, BE branch `feat/test-list-unfinished-attempts`): the test list counted ANY latest attempt as attempted (`SectionalTestService::latestAttempts` took `MAX(id)` of every status although its comment said "submitted"), so an unfinished attempt showed as completed (tick, "Score 0 / N", View Report, counter +1). Now the latest attempt excludes `in_progress`; each sectional/chapter row has `resume_attempt_uuid`, the full-length response has `resume_attempts` (`FullLengthExam`, whose MAX(id) subquery also got `status = submitted` so a newer unfinished attempt no longer hides the finished one). Cards show a solid Resume button (phone: "In progress" chip + card tap), the "Recommended Next" sidebar says Resume. `ExamAttempt::isResumable()` is the single rule: in progress, time left on the heartbeat clock AND `started_at + duration + 10 s` not passed (exactly what `assertExamMutable` enforces), so Resume is never offered for an attempt whose answers would be refused. `examAttemptsList` adds `can_resume` to every attempt. This is the INTERIM answer to D1: older unfinished attempts show "Time over" in the modal and Start Test on the card. D1 (resume after the original window) is still open and would widen `isResumable()`.
- 2026-12-16: attempts modal numbering (an attempt without `attempt_number` took its list position and repeated a real "Attempt 4"; now continues after the previous number) and the Re-attempt button cut at 1280-1536 px (Go back keeps its own width, Re-attempt takes the rest and may wrap).

## 8. Blockers / risks
- Resume without D1 only works inside the original wall-clock window, so do not merge the frontend alone to main without telling the client.
- Security: the wall-clock check exists so a client cannot stop heartbeating and get unlimited time. Resume weakens this by design (the learner can pause), so D2 caps it.
- Old `in_progress` rows already in the DB (every learner who ever pressed Back) will suddenly show Resume buttons; D2/D3 decide what the old ones look like. Count them first (SQL for the user to run on production).
- The test list card (outside the modal) shows an unfinished attempt as completed (green tick, "Score: 0 / N", View Report, section counter +1). Same cause as the client's complaint; not fixed yet, waits for the user's go-ahead.
- The header timer is seeded once from `total - time_used_seconds`; the 60 s heartbeat result is not applied to the displayed time (existing behaviour).
- The "Recommended Next" card sends create-exam with chapterId=null and gets a 403 (seen by the tester, not related to this phase).
- Scoring/report of a resumed attempt that is later ended: same `endExam` path, to verify.

## 9. Dependencies / packages added
None so far. Backend (D1 option b): one migration.

## 10. Tests and verification
- [ ] Baseline on the old code: modal for a learner with one in-progress attempt (screenshot)
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1): dead taps, double tap on Resume = one navigation, network failure on the list, en/hi/mr at 390px, another user's uuid, expired attempt
- [ ] Chapter, sectional and full-length each checked
- [ ] **Not verified:** real-device back button during a resumed exam; production data volume of old in-progress rows; Resume and F5 at 390px; full-length tests; the "Time over" badge; the report Analysis tab for an attempt with real answers (1-based path)

## 11. Next steps
Get answers to D1 to D4, then do the backend part and the end-to-end Playwright run.
