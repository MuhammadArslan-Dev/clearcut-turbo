# Phase 159 — Algorithm D: after the exam (Pass / Fail / Result awaited) + next exam from the user's preparation

**Tickets:** (new, from user 2026-12-04: "agr exam pass ha to user ko kia suggest kren, uski preparation ke base pr")
**Repos:** BE (outcomes, recommender, career chain) · CM (sheet, Exams tab section, Learn) · RN · n8n
**Branch:** not created
**Created / start date:** 2026-12-04
**Status:** Data check done 2026-12-14 (157 is live, so mastery exists). Plan split into slices below, nothing coded yet. Waits for the user to approve slice 159-1 / 159-2. D1-D4 stay with the client; the first two slices do not need them.

> Smart Learning plan sections 11 + 12.

---

## 1. Problem / objective
When an exam date passes, the student has no reason to stay. Goal: ask how the exam went, react to each answer, and suggest the next exam ranked by how ready the student already is ("KVS ke liye aap 62% taiyar ho") using their strong topics and the overlap between syllabi.

## 2. Scope
- **In:** exam outcome question (Pass / Fail / Result awaited / Didn't take) after the exam date and on the result date; per-answer screens; optional marks; next-exam recommender; career chain table; Exams tab "Aapke liye agla exam"; course switch offer (phase 142 switch); referral ask on Pass (CC-200).
- **Out:** certificates / verified results; payments changes beyond the existing course switch.

## 3. Implementation plan
- [ ] Data check: exam dates (Exams tab data), `exam_type` (eligibility / job), state; how syllabi map to shared topics (subjects / navigation) and whether a cross-exam topic map exists or must be built.
- [ ] `user_exam_outcomes` (user, exam, cycle date, outcome, marks nullable, asked_at, answered_at). Ask once after the date, once on the result date, one reminder after 3 days, then stop.
- [ ] Screens (Learn page / app open sheet, en/hi/mr): Pass → congratulations + share card + next exam + referral; Fail → "Kahan number gaye" (157) + next attempt date + 30-day weak-section plan, progress kept; Awaited → next-exam list + result-date reminder; Didn't take → next cycle.
- [ ] Recommender score = 0.35 × ready % + 0.20 × syllabus overlap + 0.20 × time (2-6 months best) + 0.15 × career chain + 0.10 × state match. Ready % = Σ(section marks × user mastery on that topic) / total marks of the new exam.
- [ ] `exam_career_chain` (from exam → next exam, reason) filled by the content team (admin panel); start with CTET → CTET P2 / KVS / NVS; HTET → Haryana bharti / HKRN / CTET; UPTET → Super TET / CTET.
- [ ] Exams tab section "Aapke liye agla exam" inside the existing bands (reuse `ExamTicket`, `TicketTear`); "Shuru karo" = existing `useCourseStore.open("single", exam)`.
- [ ] Course switch offer for paid users (phase 142 admin switch logic — reuse the service, not the admin UI).
- [ ] Amplitude: "Exam Outcome Reported" (outcome, exam, marks_given), "Next Exam Suggested" / "Next Exam Added".
- [ ] Use reported marks to check the Cutoff Meter forecast (160).

## 3b. Slices (proposed 2026-12-14, waiting for the user's yes)
| Slice | What | Needs a client decision? |
|---|---|---|
| 159-1 Outcome capture | BE: `user_exam_outcomes` (user_id, exam_id, cycle_date, outcome pass / fail / awaited / didnt_take, marks nullable, asked_at, answered_at, ask_count), `GET /v2/exam-outcome/pending` (enrolled in an exam whose `examDate` is past and no answer yet, max 3 asks per cycle enforced server-side), `POST /v2/exam-outcome`. FE: one bottom sheet on Learn (en/hi/mr), shown once per ask, dismiss = ask again later (up to 3), the 4 answers + optional marks. Amplitude "Exam Outcome Reported". Gives the reported marks phase 160-4 needs | No (in-app only, no share card, no WhatsApp) |
| 159-2 Next exam | BE `NextExamRecommender`: ready % = overlap of shared chapters with the user's mastery (phase 157) on them, + time to exam + state match; career chain weight 0. `GET /v2/next-exams` top 3. FE: "Aapke liye agla exam" band in the Exams tab (`ExamTicket`, start = `open("single", exam)`), point `pick_next_exam` at it, "Next Exam Suggested" event | No (career chain waits for D3) |
| 159-3 later | Pass / Fail follow-up screens, share card (D2), WhatsApp ask (D1), paid switch (D4), career chain content (D3) | Yes, all four |

## 4. Progress / completed changes
- 2026-12-14 **159-1 built** (BE `feat/phase-159-exam-outcome`, CM `feat/phase-159-exam-outcome`, both uncommitted, not merged, flag OFF): BE `config/exam_outcome.php` (`EXAM_OUTCOME_ENABLED` default false, window 30 days after the exam date, max 3 asks, 3 days apart, skips dropped / cleared enrolments), table `user_exam_outcomes` (unique user + exam + exam date), `ExamOutcomeService` (`candidates`, `shouldAsk` pure, `ask` counts the ask in a locked transaction, `answer` keeps marks for pass / fail only and lets a later answer correct the earlier one), `ExamOutcomeController`: `POST /v2/exam-outcome/ask` and `POST /v2/exam-outcome` (auth:sanctum, throttled, own data only, 404 while off, exam by uuid). CM: `ExamOutcomeSheet` (BottomSheet on phones, Modal on desktop) mounted in `LearnPage`, `useExamOutcomeAsk` (runs once per session, no retry), `lib/api/examOutcome.ts`, messages `ExamOutcome` en/hi/mr, event "Exam Outcome Reported" (outcome, exam, marks_given). "Result awaited" counts as an answer for now (it is not asked again on the result date: later slice).
  - Verified: 3 unit tests (ask rule) + 4 feature tests on the real local MySQL data in a rolled-back transaction (404 while off; ask once, wait 3 days, stop after 3 asks; answer stores outcome and marks, a correction replaces it, awaited drops marks, an answered exam is never asked again; bad outcome / marks above 1000 / negative marks give 422, unknown exam or exam not enrolled gives 404); migration applied locally with `--path`; dashboard Vitest 219 pass, typecheck, eslint, colours clean; Playwright with the fixture user (CTET, date 12 Dec): English 390 px sheet, Later = no request, no sheet after a reload; Hindi 390 px, passed + marks 96 saved (DB row correct), Save disabled for marks 5000; Marathi 1280 px Modal, "result not out yet" hides marks and saves; 1 ask request per page load; fixture row left reset.
  - Not verified: Hindi / Marathi / English at the other widths, the Marathi sheet's first 2.5 s frame measured like a phone sheet at 1280 px (probably the open animation, later frames correct), the phone app, real result-day behaviour. Production needs: the migration `2026_12_14_200000_create_user_exam_outcomes_table` and `EXAM_OUTCOME_ENABLED=true`.
- 2026-12-04: plan written.
- 2026-12-14 data check (BE `main`, local DB, read-only):
  - `exams` (15 rows): `name`, `short_name`, `state`, `exam_type` ("Eligiblity" [sic] / "Job"), `status`, `upcoming_exam_date` (year string), `metadata` (a double-encoded JSON string: `exam_date`, `exam_mode`, `duration`, `cutoff`). Real dates: past CTET (2026-12-12), UPTET (2 Jul), UTET + MAHATET (29 Sep); future HTET (26 Dec), RRB NTPC (20 Dec); 9 exams have no date ("Upcoming").
  - `ExamPatternService::examDate()` returns the date even when it is past (null only for "Upcoming"/missing); `daysToExam()` returns null once past. The FE has no "after the exam" state: `lib/dashboard/examMode.ts` only covers the last 29 days; the Exams tab only has a `held` band. BE `DecisionService::stage()` already returns `past` (real date, `daysToExam` null) and the plan pool has a placeholder `pick_next_exam` task (weight 2.0 in the past stage, link `/dashboard/my-courses`, no ranking).
  - Nothing exists for `user_exam_outcomes`, `exam_career_chain`, an exam topic map, or an "exam date passed" automation.
  - Cross-exam topic map needs NO new table: `exams -> e_navigations -> mapping_navigation_sections -> e_sections -> mapping_section_chapters (entity_id = s_chapters.id) -> s_chapters -> s_topics`, and `s_chapters` ids are shared across exams. Distinct chapters: HTET 390, CTET 126, UPTET 126, UTET 129, MAHATET 110; shared: HTET+CTET 126 (all of CTET), HTET+UPTET 126, CTET+UPTET 125, HTET+MAHATET 102, UTET+MAHATET 104, CTET+MAHATET 101. Job exams (UP PGT / TGT, UGC, RRB NTPC) not counted yet. Pitfalls: `mapping_*` rows have `deleted_at`; `metadata` is double-encoded.
  - FE: new band goes in `ExamsTab.tsx` after "mine" (`group(band, node)`, `ExamSection`, `tickets()` -> `ExamTicket`, `onStart` -> `useCourseStore.open("single", exam)`; add the key to `BandKey`, `BAND_LABEL`, the jump-bar chips). Ask-once prompts today use localStorage (`ReferralAsk` + `lib/referral/askState.ts`); "max 3 asks, across devices" needs the ask state in the backend.
  - Course switch: `CourseSwitchService` (`sources`, `plan`, `switch`) needs an `Admin` argument and has no user endpoint (admin routes only). A user flow = new controller + system actor = D4.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| | 🛑 D1 Ask in-app only, or also WhatsApp ("Result aa gaya? Batao")? | 📞 client |
| | 🛑 D2 Share card wanted? Wording? | 📞 client |
| | 🛑 D3 Who fills the career chain + exam topic map, and for which exams first? | 📞 client |
| | 🛑 D4 Paid user passes: offer switch of the remaining days to the next exam, or a new purchase? | 📞 client |

## 6. Blockers / risks
- ⚠️ "Pass" is self-reported: never tie money or rewards to it.
- ⚠️ Cross-exam topic mapping is content work; without it ready % falls back to subject-name overlap (less precise).
- Don't nag: max 3 asks per exam cycle.

## 7. Dependencies / packages added
None. Tables: `user_exam_outcomes`, `exam_career_chain` (+ topic map if missing).

## 8. Tests and verification
- [ ] Unit: ask schedule, recommender ranking with fixtures.
- [ ] Each outcome screen en/hi/mr 390 + 1280; dismiss / answer later.
- [ ] Real local user with a past exam date: sheet appears once, answer stored, Exams tab shows the suggestion.
- [ ] **Not verified:** real result-day behaviour; RN app.

## 9. Next steps
Client answers D1-D4 and assigns the content work; build after 157.
