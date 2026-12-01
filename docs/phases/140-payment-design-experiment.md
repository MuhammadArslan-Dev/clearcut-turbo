# Phase 140 — Payment page design A/B test (GrowthBook 50/50, measured in Amplitude)

**Tickets:** (new, from the user, 2026-12-01: "design achha hai, code me banao, GrowthBook experiment 50/50, Amplitude me track, 7 din baad dekhenge")
**Repos:** CM (`apps/dashboard`, `packages/motion`) · GrowthBook (flag, no code repo) · Amplitude (read only)
**Branch:** `phase-140-payment-design` (from main 08e1261) — committed on the branch, not merged, not pushed to main, not deployed
**Created / start date:** 2026-12-01
**Status:** In Review — built and verified locally; GrowthBook flag created with production OFF and the experiment rule saved as an unpublished draft. Nothing is live. Waiting for the user's go-ahead to merge/deploy and to start the test.

> Builds on phase 118/119 (GrowthBook + Amplitude experiments, DEVELOPMENT_RULES §10A), phase 98/99 (Cutoff Meter on the My Courses card), CC-60/61/63/69/70/168 (payment page behaviour, all unchanged).

---

## 1. Problem / objective
The user approved a new design for `/payment/initiated` (ChatGPT mockups, final = last mobile + last desktop image): a countdown headline, a score card with the learner's own Cutoff Meter reading against the cutoff, a short "What you get" list, simpler plan cards and a compact footer. It must run as a 50/50 experiment against today's page and be read in Amplitude after 7 days; if it wins, it becomes the page and the old one is removed.

## 2. Scope
- **In:** the new design as a second arm of the same page (same state, prices, handlers, checkout, sheets, analytics); GrowthBook flag + draft experiment; `payment_design` + `meter_state` properties on the existing payment events; en/hi/mr copy; shared meter derivation; additive props on the shared Meter and PlanCard; tests; this doc.
- **Out:** any price, plan, checkout, autopay fallback, UPI waiting, continue-free or Meta pixel change; the backend; MainPaywall; the control page's look (byte-for-byte unchanged); starting the experiment; deploying.

## 3. Implementation plan
- [x] `lib/dashboard/meterReading.ts` — ONE derivation of what a meter summary displays (locked, cooling, value = round(display_meter ?? meter), gap = display_gap ?? gap, pass, max, toUnlock, marksToGo = ceil(gap), marksAbove). `MyCourseCard` now uses it (same output). `cutoffMeter.ts` shares its unlock default.
- [x] `packages/motion` Meter: additive props, all default off — `hideHeader`, `hideRider`, `hideLock`, `keepColours` (no grey while locked/cooling), `needle: { label }` (brand-blue line + round point + tag, never while locked). CSS classes `.bare`, `.needle*` only apply through those props.
- [x] `PlanCard`: additive `separator` (default "•"). (A temporary inline "solid" badge option was removed again when the user moved "Recommended" to the ribbon.)
- [x] `lib/payment/paymentDesign.ts` (pure, unit tested): flag key, values, `paymentDesignFromValue` (only "new_design" switches), `meterState`, `countdownDays` (0–90), `shortLevelLabel`, `examHasVideoLessons`.
- [x] `features/payment/design/PaymentDesignGate.tsx` — reads the flag; mounted only on the loaded page; keyed by `user.uuid`; skeleton until settled; dev-only localStorage override for QA.
- [x] `features/payment/design/PaymentDesignNew.tsx` — the new arm (presentational; everything functional comes from the page).
- [x] `payment/initiated/page.tsx` — renders the gate; control JSX unchanged (sheets moved into a fragment, same DOM order); `designProps()` on Plan Switched / Payment Initiated / Checkout Opened / Payment Outcome / Continue Free Clicked; `analyticsProps` into `useRazorpayPayment` (new optional option, events only).
- [x] `examPriceOverrides.ts`: `NEW_DESIGN_STRIKE_*` (display only, new design only).
- [x] i18n: `payment.design.*` in `messages/{en,hi,mr}/payment.json` (appended, existing keys byte-identical).
- [x] GrowthBook: flag + draft experiment (section 4).
- [ ] User go-ahead → merge, deploy, start (section 9).

## 4. Progress / completed changes
- 2026-12-01 — Built as above. Files:
  `apps/dashboard/src/lib/dashboard/meterReading.ts` (new), `lib/dashboard/cutoffMeter.ts`, `components/features/dashboard/mycourse/MyCourseCard.tsx`, `packages/motion/src/meters/Meter.tsx`, `packages/motion/src/meters/meters.module.css`, `components/features/payment/PlanCard.tsx`, `lib/payment/paymentDesign.ts` + `.test.ts` (new), `components/features/payment/design/PaymentDesignGate.tsx` + `PaymentDesignNew.tsx` (new), `app/[locale]/(protected)/(payment)/payment/initiated/page.tsx`, `hooks/course/useCoursesCutoffMeter.ts` (`cachedCourseMeter`, cache read only), `hooks/payment/useRazorpayPayment.ts` (`analyticsProps`), `lib/analytics/paymentFunnel.ts` (`payment_design`, `meter_state` on `PayContext`), `lib/payment/examPriceOverrides.ts`, `messages/{en,hi,mr}/payment.json`.
- 2026-12-01 — **GrowthBook (done in the browser, user signed in):** flag `dash_all_payment_design_202612`, project clearcutoff, String, default `current`, **production OFF**, Revision 1 live with no rules (in no payload). **Revision 2 = DRAFT, not published:** experiment rule "Payment page design: current vs new score-card design", tracking key = flag key, split by `user_id`, 100 % of units, Control `current` 50 % / New design `new_design` 50 %, no targeting. Goal metrics could not be attached (GrowthBook has no data source; by design results are read in Amplitude) — they are written in the experiment description and in section 6 here.

### How it works (for reviewers)
- **Who is exposed:** the gate mounts only after the page has course, user and prices (the same moment the current page shows its content). That is where GrowthBook is evaluated, so `$exposure` = "learners who saw the loaded payment page", identical for both arms. Learners bounced away earlier (no level picked, no `exam_id`) are never exposed.
- **No flash:** until the flag answers (one tick with the server payload, ≤ 500 ms otherwise) the page keeps its existing skeleton. Every failure path (no key, not a production host, GrowthBook down/slow, flag off, unknown value) = control. Without a GrowthBook key the control renders on the first paint exactly as before.
- **Sticky:** hashed on `user_id` (users.uuid), so the same learner gets the same design on every device, in the RN WebView and on every revisit. The gate is keyed by `user.uuid` (no stale-user variant).
- **Requests:** control sends exactly the requests it sent before (its `meter_state` is read from the react-query cache only). The new design adds at most ONE `GET /v2/cutoff-meter?courses[]=<group_code>` (skipped when the Learn page's batch is cached and < 5 min old) and reads `progress/capabilities` (normally cached already).
- **Local QA:** `localStorage["cc-dev-payment-design"] = "new_design" | "current"` then reload. Only in `next dev` (`process.env.NODE_ENV` is inlined, production builds drop it); sends no exposure.

### Screen states (all in the new design only)
| State | What shows |
|---|---|
| Score below cutoff | "64 / 150", chip "26 marks to go" (light blue), needle "You: 64", zone colours solid up to the score |
| Near (inside "Almost there") / exactly at cutoff | chip "N marks to go" / "At the cutoff" (green) |
| Above | chip "+12 above cutoff" (green), needle past the cutoff line |
| Never tested / locked | "? / 150", chip "No score yet", colours + cutoff line stay, no needle, line "Take any test with 5+ questions to unlock" |
| Cooling / early estimate | same as unlocked (cooled value, as on the course card); NO extra line (user, 2026-12-01) |
| Meter off / request failed (after 1 retry, ~5 s) / course not in the answer | exam logo + "HTET Exam" + existing subtitle in the same card size (no jump) |
| Meter loading | skeleton of the same size |
| Exam 0–90 days away | "HTET Exam: N days to go" ("1 day to go"); day 0 = "HTET Exam is today" |
| > 90 days, past, "Upcoming", missing | the existing source-based headline (e.g. "Unlock Full Access", trial/plan ended) |
| Single-level exam (HPTET, UP PGT, UP TGT) | "Full syllabus: <level>" instead of "All levels: …" |
| Max not 150 (e.g. 300) | scale, cutoff, zones and "N / 300" follow the meter's own max/pass (zone widths scale) |
| Exam without video lessons (UGC) | "Notes & study material" instead of "Video lessons & notes" |

### Data checks (local DB `clearcut`, 2026-12-01)
- Video lessons/notes per exam (topic_contents → t_video_contents / t_note_contents via navigation → section → chapter → topic): HTET 834 videos / 1553 notes, REET 325/349, CTET 418/558, UPTET 414/552, HPTET 474/994, UP PGT 291/283, UTET 419/558, MAHATET 303/498, **UGC 0 videos / 321 notes**, **UP TGT: no topics found through that chain** (content may be mapped differently — not verified). Full mock tests exist for every active exam (mapping_tests by exam instance: 12–101).
- Levels (root navigations): HTET 3 (PRT/TGT/PGT), REET/CTET/UPTET/UGC/UTET/MAHATET 2 (Paper 1/2), HPTET/UP PGT/UP TGT 1.
- **The local copy is not production.** Re-check UGC / UP TGT on production before starting (open decision D3).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-01 | Build the approved design and test it 50/50 in GrowthBook, read in Amplitude after 7 days | Yes (user) |
| 2026-12-01 | Flag key | `dash_all_payment_design_202612` (DEVELOPMENT_RULES 10A.5 naming; the brief suggested `payment-page-design`) — values `current` (control) / `new_design` (me) |
| 2026-12-01 | Hash attribute | `user_id`, same as the other dashboard tests (me, per 10A.5) |
| 2026-12-01 | Struck-through prices on the new design | **Yes: ₹139 with ₹499, ₹99 AutoPay with ₹499, ₹699 12 months with ₹1999** (user; replaces the brief's "no struck prices"). Display only, `NEW_DESIGN_STRIKE_*`; control/MainPaywall keep ₹499/₹299/₹999 |
| 2026-12-01 | Line under the meter ("Cooled by 5 · one test restores it", range, early estimate) | **Removed** — only the never-tested "Take any test…" hint stays (user) |
| 2026-12-01 | "Recommended" badge | **On the top edge of the ₹99 AutoPay card (ribbon), solid brand blue**; moved from the ₹139 card, which stays preselected (user) |
| 2026-12-01 | "What you get" tests | **One line "Topic, Chapter and Full Length Tests"** replaces "Full mock tests" and "Chapter & topic tests" (user) |
| 2026-12-01 | Go-live | **User approved: test, merge to main, publish the GrowthBook draft and switch the experiment on** |
| 2026-12-01 | Desktop | Both columns start and end together, one card style, fits 1536x738 / 1440x900 without scrolling (user) |
| 2026-12-01 | Countdown headline | **Only 0–90 days ahead (90 included)**, else the existing headline (user). `COUNTDOWN_MAX_DAYS = 90` |
| 2026-12-01 | Countdown headline format | **"HTET Exam: 25 days to go"** ("1 day to go"; exam day = "HTET Exam is today"); hi "HTET परीक्षा: 25 दिन बाकी", mr "HTET परीक्षा: 25 दिवस बाकी" (user) |
| 2026-12-01 | Headline position | **Centred**: desktop over the grid; phone centred on the screen with a spacer balancing the back arrow (user) |
| 2026-12-01 | Desktop vertical layout | **Block centred in the viewport, 32 px title-to-cards gap**; no scroll at 1536x738 / 1440x900; short windows scroll from the top (user) |
| 2026-12-01 | Plan title separator | "1 Month - ₹139" as in the mockup (me; PlanCard default "•" unchanged) |
| 2026-12-01 | 🛑 D1 Start date + who starts | Open — user |
| 2026-12-01 | 🛑 D2 Stop rule / duration (see the power numbers: 7 days cannot detect a realistic lift) | Open — user |
| 2026-12-01 | 🛑 D3 UGC "Video lessons" claim, UP TGT content on production | Open — default: UGC shows "Notes & study material" |
| 2026-12-01 | 🛑 D4 hi/mr wording of the new strings | Open — have a native speaker review |

## 6. Blockers / risks
- ⚠️ **Money-adjacent experiment.** Prices and what is charged are identical in both arms (same `getPriceForVariant`, same plan ids, same checkout). Only display text differs (incl. the user-approved struck prices). The known backend price-trust issue (DEVELOPMENT_RULES §10) is unchanged and not made worse.
- ⚠️ **Purchase Intent Initiated** fires when the course data arrives, before the design is known, so it carries no `payment_design`; use `$exposure` as the denominator, not this event.
- ⚠️ **Control `meter_state`** is "unknown" when the learner opened the payment page directly (no cached meter) — by design, so the control arm sends no extra request.
- ⚠️ **Repeat exposures:** one `$exposure` per page view (deduped per page by the package). Count unique users.
- ⚠️ Another live dashboard experiment, `dash_all_setup_first_202611`, runs on the Learn card (different page). Not on this page; not interacting by design, but users can be in both.
- ⚠️ Kill switch: flag OFF in GrowthBook reaches learners in ~3–30 s through the phase 118 webhook (≤ 5 min if the webhook is down); open pages keep their design until reload.

### Production evidence (Amplitude project 673721, read only, IST calendar days)
- **Cutoff Meter is ON in production:** `Cutoff Meter Unlocked` / `Score Updated` / `Info Viewed` events arrive daily (first seen 2026-11-13, last seen 2026-12-01).
- Payment page (`Purchase Intent Initiated`) unique users: **1,128 in Nov 3–30** (weekly 311 / 338 / 350); **982 in Nov 13–30**.
- Of the 982 (Nov 13–30): **407 (41 %) had `Cutoff Meter Unlocked` in the 30 days before**, 208 (21 %) a `Score Updated`, 701 (71 %) submitted any test. So **roughly 40–70 % of treatment users will see a real score; the rest see the locked "? / 150" card.** The unlock event only exists since 2026-11-13, so 41 % is a lower bound.
- Funnel Nov 3–30 (1-day window): 1,116 page → 545 Payment Initiated → 542 Checkout Opened → **176 Payment Outcome = payment_successful (15.8 %)**.

### What 7 days can detect (two-sided α 0.05, power 80 %, baseline 15.8 %)
- 7 days ≈ 340 unique visitors → **~170 per arm → minimum detectable difference ≈ 11 percentage points (15.8 % → ~27 %, a +70 % relative lift).** A realistic design effect will not be significant in 7 days.
- +25 % relative (15.8 → 19.8 %): ~1,340 per arm ≈ 2,700 visitors ≈ **9–10 weeks** at current traffic (~40 new unique visitors/day).
- +15 % relative (15.8 → 18.2 %): ~3,600 per arm ≈ 7,200 visitors ≈ **~6 months**.
- Honest reading after 7 days: a direction and the guardrails (no big drop), not a winner. Recommended: run ≥ 4 weeks and decide with the user up front (D2).

### Day-7 Amplitude charts (create when the test has data; nothing published yet)
Dates: use calendar IST days as UTC epochs (e.g. start 2026-12-DDT00:00:00+05:30 → `[DateTimeOffset]::Parse(...).ToUnixTimeSeconds()`), start = the day the experiment was started, end = last full day.
1. **Exposure check** — Segmentation, `$exposure` where `flag_key = dash_all_payment_design_202612`, uniques, group by event property `variant` (expect ~50/50; `0` = current, `1` = new_design).
2. **Primary funnel by arm** — Funnel `$exposure` (flag_key = the flag) → `Payment Initiated` → `Checkout Opened` → `Payment Outcome` (`outcome = payment_successful`), ordered, 1-day window, group by user property `exp_dash_all_payment_design_202612`. Primary metric = last step ÷ first step.
3. **Plan split** — Segmentation `Payment Outcome` (`outcome = payment_successful`), uniques, group by `billing_type` (auto_renew / one_time) and `plan`, segmented by `exp_dash_all_payment_design_202612`. Guardrail: autopay share.
4. **Revenue per exposed user** — Segmentation formula `PROPSUM(A)/UNIQUES(B)`, A = `Payment Outcome` (`outcome = payment_successful`) summed on `final_price`, B = `$exposure` (flag_key = the flag); one segment per `exp_` value. Cross-check with backend `Payment Completed`.
5. **Continue free** — Segmentation `Continue Free Clicked` uniques ÷ exposed uniques, group by `reason`, per arm (property `payment_design` is on the event too).
6. **By meter state (new design)** — the funnel of chart 2 grouped by event property `meter_state` on `Payment Initiated` / `Plan Switched` (locked / below / near / above / off / unknown).

## 7. Dependencies / packages added
None. No env var, no backend change, no migration. GrowthBook flag `dash_all_payment_design_202612` (production OFF, draft experiment).

## 8. Tests and verification
- [x] Baseline on the OLD code: control at 390x844 screenshot before any change (`.playwright-mcp/p140/control-390x844-en.png`); control request list on load = auth-user, get-my-active-courses, progress/capabilities, payment/pricing ×2, exam/all-levels/1, payment/webhook-trigger, payment/checkout-initiated — unchanged with the gate (no cutoff-meter request in control).
- [x] `tsc` dashboard: 92 errors before and after, identical per file (no new errors); `@clearcut/motion` typecheck clean.
- [x] eslint on touched files: no new problems (the 6 errors in `page.tsx` / `useRazorpayPayment.ts` exist on main, compared against HEAD copies).
- [x] `pnpm check:colors`: no new hardcoded colours.
- [x] Unit tests: dashboard all green (`paymentDesign.test.ts` 14 tests incl. 0/89/90/91/past/missing days; `paymentDesignCopy.test.ts` renders the en/hi/mr headline through next-intl: "HTET Exam: 25 days to go", "1 day to go", "is today").
- [x] Real browser (dashboard dev server, real local backend, logged-in session, course 6b013c7182d31), screenshots in `D:\clearcutoff-projects\clearcut-master\.playwright-mcp\p140\`: real data 48/150 (cooling) en/hi/mr at 390x844, 360x640, 1440x900, 1536x738; states below/near/above/at-cutoff/locked/early/exam-today/90 vs 91 days/meter off/meter 500/max 300 single level/score 2/score 149 via **browser-only response rewrites** (Playwright route), stated as such.
- [x] 360x640: scrolled to the end, last plan bottom 475 px < sticky footer top 491 px (plans never hidden); no horizontal scroll at any width (scrollWidth = viewport).
- [x] Desktop 1536x738 and 1440x900 in en/hi/mr: whole page incl. pay button without scrolling; both columns end at the same y.
- [x] Plan rows do not resize when selected (101/73/73 px before and after).
- [x] Analytics, ingestion hosts blocked (Amplitude, Meta, Clarity, GA/GTM routed locally), both arms: `Plan Switched` and `Continue Free Clicked` carry `payment_design` (`current` / `new_design`) and `meter_state` (control: `unknown` on a direct load; new design: `below` for the real 48/150); `Purchase Intent Initiated` unchanged (no new props).
- [x] Meter request failure: fallback card after ~5 s, exactly 2 requests (1 retry), no layout jump.
- [x] Shared pieces: Meter defaults unchanged (new props off); PlanCard diff = optional `separator` only; MyCourseCard uses the shared derivation with identical output.
- [ ] **Not verified:** a real GrowthBook evaluation and `$exposure` (the experiment is inert locally and the rule is a draft; the gate path was exercised via the dev override, which sends no exposure); the pay button / Razorpay checkout in either arm (never tapped: no test-mode key confirmed); real Android phone and the RN WebView; FB/IG in-app browser; production data for UGC / UP TGT content; hi/mr wording by a native speaker; LCP/CLS on a production build; Amplitude charts on real data; visual diff of MyCourseCard / Target page / MainPaywall against main (checked by code review + render, not pixel diff).

## 9. Next steps
1. User decisions D1–D4.
2. Merge `phase-140-payment-design` into main (auto-deploys the dashboard; nothing changes for learners: the flag is OFF and the rule a draft).
3. Verify the deploy on app.clearcutoff.in (payment page unchanged).
4. GrowthBook: publish Revision 2, then switch `production` ON. Watch chart 1 (exposure split) and Sentry for a day.
5. Read the charts in section 6 on day 7 (direction + guardrails) and at the agreed end date.
6. Kill switch / rollback: switch `production` OFF on the flag (seconds via webhook) — everyone gets the current page; code rollback = revert the merge.
7. If the new design wins: make it the only page (render `PaymentDesignNew` unconditionally, delete `PaymentDesignGate`, the control JSX in `page.tsx`, the dev override, `PAYMENT_DESIGN_*` and `designProps`), archive the flag in GrowthBook, keep `payment_design` out of new events. If it loses: delete `components/features/payment/design/`, `paymentDesign.ts`, the strike constants and `payment.design` copy; keep `meterReading`.
