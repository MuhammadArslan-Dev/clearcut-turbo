# Phase 160 — Algorithm E: study plan to the exam date + smarter Cutoff Meter forecast + mock test habits

**Tickets:** (new, from user 2026-12-04)
**Repos:** BE (forecast, plan, mock analysis) · CM (Cutoff Meter, Learn, result screens) · RN
**Branch:** not created
**Created / start date:** 2026-12-04
**Status:** Not Started — waits for 157.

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

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| | 🛑 D1 Show the forecast as a range (recommended) or one number? | |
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
