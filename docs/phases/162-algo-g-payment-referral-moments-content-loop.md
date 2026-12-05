# Phase 162 — Algorithm G: payment timing, referral moments, content quality loop, new-user first week

**Tickets:** (new, from user 2026-12-04); referral itself is CC-200
**Repos:** BE · CM (Learn, payment, paywall) · admin panel · n8n
**Branch:** not created
**Created / start date:** 2026-12-04
**Status:** Not Started — last in the order; each part waits for the data it uses.

> Smart Learning plan sections 13, 16, 18, 19.

---

## 1. Problem / objective
Offers and asks appear at fixed places, not at the user's best moment; content problems are found by complaints; new users get the same start whatever they know. Goal: show payment and referral asks at "value moments", feed the content team a weekly to-do list, and give new users a first-week path from their placement (practice) test.

## 2. Scope
- **In:** value moments (big score / meter jump, credits used up, trial last 2 days, payment page opened 2+ times, "expensive" reason) → which plan / offer; referral moments (exam passed, 7 / 30-day streak, meter zone up, best score, payment success); content loop (flagged questions from 156, hard questions without explanation, chapters with < 50 questions, most-wrong topics per exam); new user: onboarding practice test as placement test, first-week path, an early "win".
- **Out:** new prices or discounts (client decision, Amplitude/GrowthBook controlled); the referral feature itself (CC-200).

## 3. Implementation plan
- [ ] Moments as events from `UserSignals` + existing events (Payment Initiated / Outcome, Continue Free Clicked reasons, Cutoff Meter Unlocked / Score Updated).
- [ ] Payment: decide the card / plan to show at each moment; discount only for users with a price signal ("expensive" reason, repeated visits); every rule behind GrowthBook A/B; no fake timers.
- [ ] Referral: max 1 ask per user per week; moment logged; measure "Referral Link Shared" by moment.
- [ ] Content: admin panel "Content health" page + weekly email to the content team.
- [ ] New users: practice test (phase 57/119) sets first ratings / mastery; 7-day path in "Aaj ka plan" (158).

## 4. Progress / completed changes
- 2026-12-04: plan written.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| | 🛑 D1 Which offers are allowed at which moment (and their limits)? | 📞 client |
| | 🛑 D2 Content team owner + weekly report format | 📞 client |

## 6. Blockers / risks
- ⚠️ Payment changes touch revenue: A/B only, kill switch, read in Amplitude before rollout (same as phase 140).
- ⚠️ The practice-test A/B (phase 119, skip vs no-skip) is still running: don't change the practice test until it ends.

## 7. Dependencies / packages added
None expected.

## 8. Tests and verification
- [ ] Per part: unit rules, en/hi/mr screens, A/B exposure once per user, events captured.
- [ ] **Not verified:** revenue effect until the A/B reads out.

## 9. Next steps
Start parts as their data is ready: content loop right after 156; referral moments with CC-200; payment timing after 160.
