# Phase 166 — Onboarding clarity: location-first language and exams, "days left", A/B

**Tickets:** (new, client feedback 2026-12-10)
**Repos:** CM (apps/dashboard) · BE (location lookup, only if option A below is chosen)
**Branch:** `docs/phase-166-onboarding-clarity` (this plan only). Code branch to be created after the plan is reviewed.
**Created / start date:** 2026-12-10
**Status:** Blocked – Decision — data analysed, plan written, waiting for the answers in §5. No code changed for this phase yet.

---

## 1. Problem / objective
Client feedback (2026-12-10): images only in the **exam** step, language step stays plain; if we know the learner's location, put the language of that state on top; the exam step must let the learner decide at once (which exam, and in how many days); if onboarding is clear nobody adds a second exam within 30 minutes, if it is confusing they pick again; run it as a proper A/B.

**What the data says (Amplitude, last 30 days to 10 Dec, 2,181 learners who completed onboarding):**

| Signal | Number |
|---|---|
| Onboarding Started → Completed | 98.6% (2,174 / 2,205), median 12 s. Nobody drops out: the problem is not completion |
| Second exam added within 30 min of onboarding | **0.8%** (17), within 24 h 1.1% (24) |
| "Exam Edit Started" within 30 min of onboarding | **3.9%** (85), median 3.6 min. This is the better "I chose wrong" signal |
| Where learners are (Amplitude IP region) | Haryana 48% (1,053), Maharashtra 18% (394), Delhi 162, Uttar Pradesh 131, Madhya Pradesh 110 |
| Exam picked, Haryana | HTET 94% (1,096 of 1,163): location already predicts the choice |
| Exam picked, Maharashtra | CTET 69% (281), MAHATET 31% (126): most pick the national exam, not their own state's |
| Exam picked, Uttar Pradesh | CTET 112, UPTET 9 |
| Exam picked, Madhya Pradesh / Delhi | CTET 106 of 109 / HTET 138 (Delhi), CTET 39 |

Note: "New Exam Added" also fires for the exam chosen *inside* onboarding (94% within 30 min, median 24 s), so the "second exam" number above counts a second add after that one.

**Reading:** about half of the learners (Haryana) already choose right; the doubt is in the other states. The 30-minute "second exam" metric is real but rare (17 learners a month).

## 2. Scope
- **In:** language step plain (no artwork) with the learner's state language first when location is known; exam step keeps the logos (the only step with images), exams of the learner's state first, a "N days left" chip only when the date is reliable; an A/B with a flag, exposure event and metrics.
- **Out:** payment, other pages, rewriting exam content, new analytics event names where an existing event with a property will do.

## 3. Implementation plan
- [ ] T1 Language step: remove the artwork and the corner decoration (plain white cards, name + radio); same plain card in the Profile language modal (shared `LanguageOptionCard`).
- [ ] T2 Location source (🛑 D1): a small `GET /v2/geo` (or edge header) returning `{ state, language }`; learners with no result get today's order.
- [ ] T3 Language order: map state → language (Haryana, Delhi, UP, MP, Bihar, Rajasthan, Punjab… → Hindi; Maharashtra → Marathi; unknown → unchanged). Reorder only, no new text.
- [ ] T4 Exam step: sort = exams of the learner's state, then national (India), then the rest; filter chips stay.
- [ ] T5 "N days left": parse `metadata.exam_date`; show only for a future date; hide for "Upcoming" or a past date (🛑 D3: today HTET 26 Dec 2026 and CTET 12 Dec 2026 are valid, but UPTET "2 July 2026", UTET and MAHATET "29 September 2026" are already past, and 6 exams say "Upcoming").
- [ ] T6 A/B: flag `onboarding_location_first` with the existing flag setup (GrowthBook/Amplitude, same as `onboarding_level_step`), 50/50 by user id, control = the onboarding that is live now, variant = T1 to T5; log `[Experiment] Exposure` once; no flag = control.
- [ ] T7 Read-out dashboard in Amplitude (below) before turning the flag on.

**Metrics for the A/B**
- Primary: share of learners with "Exam Edit Started" within 30 min of "Onboarding Completed" (baseline 3.9%).
- Secondary: second "New Exam Added" within 30 min and within 24 h (baseline 0.8% / 1.1%), "Onboarding Step Reversed", time from start to completed, first "Test Started" within 30 min.
- Guardrails: completion rate (98.6%), JS errors, enrolment failures.
- Sample size: to see 3.9% fall to 2.5% (80% power) about 2,500 learners per arm, roughly 5,000 in total. At about 73 learners a day that is ~10 weeks. The 0.8% metric would need over 10,000 per arm, so it cannot be the primary. Because Haryana (48%) already picks right, the effect will sit in the other states: read the result split by region (Haryana vs rest).

## 4. Progress / completed changes
- 2026-12-10: data pulled from Amplitude (above). Verified: the backend has no stored state or city for a user (the `users` table has none), and app.clearcutoff.in is served by Next directly, so there are no Cloudflare location headers today. The only location we have is Amplitude's IP-based region.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-10 | 🛑 D1 Where does the location come from? A) IP lookup on our side with the free offline MaxMind GeoLite2 file (account + licence key, no data leaves our server); B) turn on Cloudflare visitor-location headers (needs the dashboard behind Cloudflare); C) ask "your state?" as an extra first step (more taps); D) no location, only `?course=` from landing | open (user / client) |
| 2026-12-10 | 🛑 D2 Control = the onboarding that is live now (the redesign merged on 10 Dec, `b233a61`), variant = location-first. OK? | open |
| 2026-12-10 | 🛑 D3 Who fixes the exam dates (3 past dates, 6 "Upcoming")? Without them "days left" shows for 3 of 11 exams only | open |
| 2026-12-10 | 🛑 D4 State → language list (above is my guess) | open |

## 6. Blockers / risks
- ⚠️ The redesign with artwork on the language step is already live for everyone (merged 10 Dec). If control must be "before the redesign" it has to be rebuilt as a flag path.
- ⚠️ IP location is approximate (mobile networks, VPN); it only reorders, never hides an option.
- ⚠️ The A/B needs ~10 weeks for a clear read; plan a directional read at 2 weeks and a final one at the planned size.
- Exam dates are free text in `metadata.exam_date` ("26 December 2026", "2026-12-12", "Upcoming"); parsing must be defensive.

## 7. Dependencies / packages added
Only if D1 = A: MaxMind GeoLite2 City file + licence key (env), no new npm package needed if read with a small library. Otherwise none.

## 8. Tests and verification
- [ ] Baseline measured on the OLD code
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1), en/hi/mr at 390px, no-location fallback, a past or "Upcoming" date, flag off = byte-for-byte today's onboarding
- [ ] **Not verified:** everything in this phase is still a plan
- [ ] Amplitude: exposure once per learner, both arms present, region split works

## 9. Next steps
Get answers to D1–D4, then T1 (safe, no dependency) and T6 (flag skeleton), then T2–T5 behind the flag.
