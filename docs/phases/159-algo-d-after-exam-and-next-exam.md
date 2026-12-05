# Phase 159 — Algorithm D: after the exam (Pass / Fail / Result awaited) + next exam from the user's preparation

**Tickets:** (new, from user 2026-12-04: "agr exam pass ha to user ko kia suggest kren, uski preparation ke base pr")
**Repos:** BE (outcomes, recommender, career chain) · CM (sheet, Exams tab section, Learn) · RN · n8n
**Branch:** not created
**Created / start date:** 2026-12-04
**Status:** Not Started — needs 157 (mastery) and content data (exam → topics map, career chain).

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

## 4. Progress / completed changes
- 2026-12-04: plan written.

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
