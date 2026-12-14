# Phase 160 — Algorithm E: study plan to the exam date + smarter Cutoff Meter forecast + mock test habits

**Tickets:** (new, from user 2026-12-04)
**Repos:** BE (forecast, plan, mock analysis) · CM (Cutoff Meter, Learn, result screens) · RN
**Branch:** not created
**Created / start date:** 2026-12-04
**Status:** Reading done 2026-12-14 (157 is built; ratings are OFF in production). Plan refined below, nothing coded yet. Waits for the user to approve the slices in section 4.

> Smart Learning plan sections 7, 9, 10.

---

## 1. Problem / objective
Students don't know if they are on track, what score they would get today, or which habits cost them marks. Goal: (1) a plan to the exam date with "Time par / Thoda peeche / Bahut peeche"; (2) the Cutoff Meter shows a forecast range ("80-88") and "kahan se number aayenge"; (3) after a test, the student's 3 habits (rushing, slow, changing answers, running out of time).

## 2. Scope
- **In:** remaining work vs remaining days; plan stage by days left; forecast = Σ(section marks × mastery) with a range; pass chance vs cutoff; marks gain per weak section; habit detection from `exam_attempt_questions.time_spent`, `user_option`, `visited`, order.
- **Out:** rebuilding the Cutoff Meter UI (phase 97-104 design stays; only numbers and one line are added).

## 3. Implementation plan
- [ ] Read the unified scoring engine (phase 102/103) and Cutoff Meter backend (97) first — the forecast must extend them, not compete (one source of truth for scores).
- [ ] Study plan: units left (Weak / not started = 2, Theek = 1, Strong = 0) ÷ (days left − 10 revision days) → daily target; last 7 days actual → status; feeds 158's task scoring.
- [ ] Forecast: section marks × mastery, range ± 12 → ± 5 as data grows; pass chance from forecast vs cutoff and range; gain list per weak section.
- [ ] Habits from answer rows: too fast + wrong, too slow + right, slow + wrong, last 20 % skipped, changed answer to wrong (needs answer-change data — check if stored; if not, log it from now), same wrong option repeatedly.
- [ ] UI: Cutoff Meter line "Aap 6 number door ho · Pedagogy +3, Maths +4"; result screen "Aapki 3 aadatein"; Exams tab "Aapka haal" next to the exam.
- [ ] Calibration: compare forecasts with reported marks from 159.

## 4. Progress / completed changes
- 2026-12-04: plan written. Verified: `exam_attempt_questions` has `time_spent`, `visited`, `marked_for_review`, `user_option`.
- 2026-12-14 reading (BE `main`):
  - **The Cutoff Meter already forecasts.** `CutoffMeterService::compute()` = round(Σ section marks), section marks = `getMastery()` x section total marks, `getMastery()` = smoothed first-attempt accuracy `(correct + 1.5) / (attempted + 3)` over the last N answers per section (its comment: "switching to Elo means replacing that one function"). It also returns `gap` (pass mark - meter), per-section `marks_lost`, `confidence` (low < 30 / medium / high > 150 counted answers) and, via `presentation()`, a `band` of +-15 / 6 / 4 marks by confidence (`cutoff_meter.band_marks`), cooling after 3 idle days, and zones. So the "range" (80-88) and "X number door" already exist as `meter`, `band` and `gap`; the client (MyCourseCard, TargetPage, meterReading.ts) already reads them. **Phase 160 must not add a second forecast number.**
  - **What is genuinely missing:** (1) "kahan se number aayenge": which weak chapters/sections would close the gap. `MasteryMap::forLevel()` (phase 157, cleaned up 2026-12-14) already returns per-chapter `gain` and the top 3 `priorities`; section `marks_lost` is in the meter. Nothing joins them into one line. (2) the study-plan status ("Time par / Thoda peeche / Bahut peeche"). (3) the test-habit analysis.
  - Section marks come from `ExamPatternService::sections($stageId)` (also `maxMarks`, `passMark`, `daysToExam`). `exam_attempt_questions` has `time_spent`, `visited`, `marked_for_review`, `user_option`, `is_correct` but **no answer-change history**: "changed to wrong" cannot be detected yet.
  - Safety: the meter drives payments (A/B phase 140), so its maths stays untouched; phase 160 only ADDS fields/lines next to it, behind a flag.

- 2026-12-14 **160-1 built** (BE `feat/phase-160-gain-plan`, CM `feat/phase-160-gain-line`, both uncommitted): `CutoffMeterService::gainPlan()` (pure: sections where reaching 75 % accuracy closes the gap, gain = round(max(0, 0.75 - accuracy) x section marks), biggest first, max 3, gains under 1 dropped, empty when locked / gap <= 0) returned as `gain_plan` by `GET /v2/cutoff-meter/{course}`; one line under "Range" on the Target meter card (`myCourses.meterGain`, en/hi/mr), shown only when unlocked, not cooling, gap > 0 and the list is not empty. The meter, gap and band maths are untouched. No flag: it only adds a field and a line. It does not use phase 157 ratings, so it works while `RATINGS_ENABLED` is off.
  - Verified: 3 unit tests (`tests/Unit/CutoffMeterGainPlanTest.php`) pass; Playwright on a real local user (meter 42, gap 48, pass 90, band 6): the API's `gain_plan` (Social Studies +30, Child Development & Pedagogy +15, Hindi +14) matches a hand calculation; the line renders in en / hi / mr at 390 and 1280 px with no overflow; exactly 1 `/cutoff-meter/` request per load and per reload; the meter, gap and range numbers on screen equal the API.
  - Not verified: the line hidden for a locked / cooling / gap 0 user (no such user), the 16 MySQL-only meter feature tests (skipped locally), section names stay English in hi / mr (they come from the API), the phone / RN app.

- 2026-12-14 **160-2 built** (BE `feat/phase-160-study-plan` = cleanup + 160-1 + this, CM `feat/phase-160-study-plan-line`, uncommitted): `StudyPlanMath` (pure), `StudyPlanService`, config `cutoff_meter.study_plan`; `GET /v2/cutoff-meter/{course}` returns `study_plan` {status, days_left, chapters_left, units_left, study_days, needed_per_day, actual_per_day} or null. Units left: weak / abhi_pata_nahi / shuru_nahi_kiya = 2, theek = 1, strong = 0; the last 10 days before the exam are kept for revision; pace = "touches" per day over the last 7 IST days (a touch = a day with 5+ answers in one chapter); status = pace / needed pace: >= 0.9 on_track, >= 0.5 slightly_behind, else far_behind. Null when `RATINGS_ENABLED` is off, the exam date is unknown or past, the level has no chapters, or the meter is locked. The Target meter card shows "Study plan: far behind. 12 days to the exam, 133 chapters left." (en/hi/mr, `myCourses.meterPlan`). Needed pace per day is NOT shown (54 chapters a day reads absurd).
  - Verified: 5 unit tests (`StudyPlanMathTest`); real local HTET users (12 days to the exam) all `far_behind`, maths matches; Playwright: CTET (no exam date) shows no line and keeps the 160-1 line; HTET course shows the line in en / hi / mr at 390 px with days and chapters equal to the API, no overflow, 1 `/cutoff-meter/` request per load.
  - Not verified: `on_track` / `slightly_behind` rendering, locked meter, the phone / RN app.
  - Decided by the user 2026-12-14: option B. With 3 or fewer study days left and a pace that is not enough, the status is `revision` ("time to revise") instead of "far behind" (config `revision_phase_study_days` = 3, my reading of "close to 0"). HTET today (12 days left, 2 study days) now reads "time to revise".

- 2026-12-14 **160-3 built on the exam report only** (CM `feat/phase-160-test-habits`, uncommitted; user chose the exam report over the daily test): `lib/dashboard/testHabits.ts` (pure) + `features/exam-report/TestHabits.tsx` on the Summary tab, en/hi/mr (`modals.performanceReport.habits`). No backend change, no new request: the report already has each question's `user_option`, `is_correct` and `time_spent`. Habits (3 or more cases each, at most 3 shown, biggest first, nothing shown for a clean test): wrong answers in under 10 s; wrong answers that took more than max(90 s, 2 x the learner's median time); 2+ blanks in the last 20 % of the paper (at least half of them); one option behind 50 %+ of the wrong answers (needs 4+ wrong). "Changed answer to wrong" is NOT built: answer changes are not stored (the exam store overwrites `user_option`, `POST /v2/exam/answer` keeps no history).
  - Daily test result NOT done: the daily test stores no per-question time (`user_question_answers.time_spent_sec` is null for daily tests, the submit sends answers only), and free users get no `questions[]`. Needs a small separate task: send `times` with the daily test submit, store it, return it.
  - Verified: 7 Vitest tests (dashboard suite 219 pass); Playwright on 3 real finished attempts, hand computation from `get-exam` equals the screen (CTET sectional: 3 habits, two chapter tests: no card); en / hi / mr at 390 px, no overflow; Analysis tab and the rest of Summary unchanged; 1 `get-exam` request per open.
  - Not verified: slow_wrong and the 3-habit cap on real data, a clean test with many answers, a full-length attempt, desktop width, the phone / RN app. The only triggering attempt is synthetic (every answer option A, 1 to 3 s).

- 2026-12-14 **160-3b daily test time tracking built** (BE `feat/daily-test-question-time` from `main`, CM `feat/daily-test-question-time` from `feat/phase-160-test-habits`, both uncommitted): the attempt page counts seconds per question (`useQuestionTimes`, refs only, paused while the tab is hidden or while submitting) and sends `times` {question_id: seconds} with the submit; the backend validates (`times` array, max 300, integers >= 0), keeps only this attempt's question ids, caps each at 3600 s and stores them in the new nullable JSON column `daily_test_attempts.times` (migration `2026_12_14_100000`, additive, `down()` drops it); the PAID result returns `time_spent` per question (null when none was sent); the result page shows the same "Your test habits" card. Free users get no `questions[]`, so no card for them. **The time is NOT copied into `user_question_answers.time_spent_sec`**: the Cutoff Meter drops answers under `min_time_sec` as guesses when a time is known, so that would move the meter. A resumed attempt loses the seconds counted before the reload (in-memory only); questions with no time are ignored by the time rules.
  - Verified: BE `AdaptiveDailyTestTest` 7 passed on the real local MySQL data inside a rolled-back transaction (5 old + 2 new: foreign question id dropped, 99999 s capped to 3600, submit without `times` still works and stores NULL); migration applied locally with `--path` only (a plain `migrate` would also run another branch's `drop notification_channel_deliveries`); Playwright, one real CTET daily test as the paid fixture user: exactly 1 submit request with `times` for all 10 questions (integers, ids from the test), the paid result returned matching `time_spent`, the card showed "4 wrong answers came in under 10 seconds" + "4 of your 4 wrong answers were option A" (equal to a hand calculation), 390 px en / hi no overflow, a reload shows the same card.
  - Not verified: slow_wrong and late_skips on a daily test, the free-user view (no card expected), Marathi, a resumed attempt, the phone / RN app. The 80 s on one question in the run came from the test script's own waits.

## 4b. Proposed slices (waiting for the user's yes; each is a separate branch, flag OFF)
| Slice | What | Touches the meter number? | Needs |
|---|---|---|---|
| 160-1 | "Kahan se number aayenge": one backend field `gain_plan` on the meter/target response = top weak sections/chapters with marks they can add, built from `MasteryMap` + section `marks_lost`; line on the Target page / meter card ("Aap 6 number door ho. Pedagogy +3, Maths +4") | No (reads only) | `RATINGS_ENABLED` on in production (else the chapter part is empty; section part still works) |
| 160-2 | Study plan status: days left (`daysToExam`) vs chapters left (weak / not started = 2, theek = 1, strong = 0), last 7 days of real work, plus status "Time par / Thoda peeche / Bahut peeche" | No | exam date; 157 labels |
| 160-3 | Test habits: result screen "Aapki 3 aadatein" from `exam_attempt_questions` (too fast + wrong, slow + wrong, last 20 % skipped, same wrong option) | No | none for these rules; "changed answer to wrong" needs new logging first (separate small task) |
| 160-4 | Calibration: compare forecast with reported real marks | No | phase 159 reported marks (not built) |

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-14 | D1 Range or one number? | Already answered by the live meter: it shows the number plus a `band` (+-15 / 6 / 4 by confidence). 160 adds no new number (Claude, from the code; user to confirm) |
| | 🛑 D2 Show pass chance % to students, or only "X number door"? | 📞 client |

## 6. Blockers / risks
- ⚠️ Cutoff Meter is live and drives payments (payment page meter, A/B 140): any number change is a product change → A/B, not a silent switch.
- Answer changes may not be stored today → habit "changed to wrong" only from the date logging starts.

## 7. Dependencies / packages added
None expected.

## 8. Tests and verification
- [ ] Unit: forecast maths, range shrink, stage switch, habit rules with fixtures.
- [ ] Numbers vs DB for one real user; meter before/after on the same data.
- [ ] en/hi/mr 390 + 1280.
- [ ] **Not verified:** forecast accuracy until real results (159) arrive.

## 9. Next steps
After 157: read phases 97-104 code, then build forecast behind a flag.
