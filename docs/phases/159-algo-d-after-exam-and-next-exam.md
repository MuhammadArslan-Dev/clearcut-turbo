# Phase 159 — Algorithm D: after the exam (Pass / Fail / Result awaited) + next exam from the user's preparation

**Tickets:** (new, from user 2026-12-04: "agr exam pass ha to user ko kia suggest kren, uski preparation ke base pr")
**Repos:** BE (outcomes, recommender, career chain) · CM (sheet, Exams tab section, Learn) · RN · n8n
**Branch:** not created
**Created / start date:** 2026-12-04
**Status:** 159-1 and 159-2 LIVE (2026-12-18, client approved the design). 159-1: BE `f0dfd01`, FE `58e9e7e`. 159-2: BE `1fa7ba0` on `main` with `NEXT_EXAM_ENABLED=true` set on the Coolify backend app; FE band "Picked for you" in the Exams tab. 159-3 (pass / fail follow-up, share card, WhatsApp ask, paid switch, career chain) waits for D1-D4 with the client.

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
- 2026-12-18 **159-2 fix after the live check** (BE branch `fix/phase-159-next-exam-overlap`): the first live version showed "100% syllabus already covered" on every card. Cause: overlap was the share of the paper inside the syllabi of the learner's enrolled exams; chapter ids are shared and small papers sit inside big syllabi (HTET), so it was about 100% for nearly everyone (300 real users: REET 291 exactly 100, UP PGT 250 exactly 100). Now:
  - Overlap = marks-weighted share of the paper made of chapters the learner has practised (at least 1 answer in `user_chapter_ratings`, any exam). 300 real users after the fix: REET avg 24% (2 to 100), HPTET 14% (1 to 70), UP PGT 10% (2 to 56).
  - Only exams of a family the learner already prepares for (`exams.exam_id` prefix before the first underscore: `teaching_`, `railway_`); a learner with no enrolment is not filtered. RRB NTPC (railway) no longer shows for a teaching learner.
  - Exams dated sooner than `NEXT_EXAM_MIN_DAYS` (default 30) are not suggested (RRB NTPC was 2 days away and also in "Step 1 · Urgent", so it showed twice). Unknown dates are kept.
  - Verified: 7 unit + 9 feature tests on the real local MySQL data (rolled back); 300 real users: 7 get no suggestion, none gets a railway exam. FE copy unchanged ("N% syllabus already covered" now means practised).
  - Not verified: ranking quality (REET with no date can still rank above a dated exam), unknown mastery counting as 0 keeps ready % low.
- 2026-12-18 **159-2 backend built** (BE `main` `60070ca` + `1fa7ba0`; `NEXT_EXAM_ENABLED` default false in code, true on Coolify): `config/next_exam.php`, `app/Services/NextExam/NextExamRecommender.php`, `NextExamController`, route `GET /v2/next-exams` (auth:sanctum, throttle 30/min, 404 while off, own data only). Rules: candidates = active exams the learner has NO enrolment in (any status), with a mapped syllabus, whose date is not past (unknown date allowed). Per exam it takes the paper (level with sections) the learner is closest to. Chapter weight = section marks / chapters in the section; ready % = marks-weighted mastery (phase 157, best row over all exams for that chapter, unknown = 0) and is hidden (`null`) when fewer than 3 chapters are known; overlap % = marks-weighted share of chapters the learner already studies in their enrolled exams. Score = 0.35 ready + 0.20 overlap + 0.20 time + 0.10 state (+ career chain weight 0 until D3); time: unknown 0.3, 2-6 months 1.0, under 14 days 0.1; state: same state 1, all-India 0.6. Exams with no overlap and no known chapter are dropped. Top 3. Syllabus map cached 1 h (`next_exam:syllabus:v1`). Default choices that need the user's yes: unknown mastery counts as 0 (honest) and hides the %; any enrolment, even dropped or cleared, keeps an exam out of the list.
  - Verified: 5 unit tests (time, state, score, paperFit) + 6 feature tests on the real local MySQL data in a rolled-back transaction (404 off, 401 without login, max 3, enrolled exams excluded, past dates excluded, no ratings gives null %, caller-only data); positive control: removing the enrolled-exam filter made 2 tests fail; one real learner answered in 72 ms.
  - FE (built after the BE): Exams tab band "Picked for you" after "Step 1 · Urgent" (green tint from `--color-success`, tokens `--exams-band-next-*`), existing `ExamTicket` with an optional `hint` prop (white hint card, 8px radius, ready % + bar, "N% syllabus already covered", centred), jump chip "For you", messages `examType` en/hi/mr, event "Next Exam Suggested" (once per visit), `useNextExams` (10 min cache, no retry, any error = no band). The Exams tab list has no uuid, so the tab matches on the public `exam_id` (BE sends `exam.code`). Verified with Playwright (Sonnet) on the fixture user: 1 request per load and per client-side revisit, order, chip, state filter and search, 404 / 500 / empty = no band, hi / mr 390 no cut text, computed radius 8px, bar 3%, centring delta 0. Not verified: production data and ranking on real learners, the event on a return visit, the HPTET hint in hi / mr (swipe row), real device, job exams never suggested (no mapped syllabus), a deleted-user rating row locally.
  - Not verified (earlier list, still true): production data (needs `NEXT_EXAM_ENABLED=true`), ranking quality on real learners (REET with no date ranked above HTET 8 days away for one local user), job exams (no mapped syllabus, never suggested), a deleted-user rating row exists locally (user 4354) which is harmless here.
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
