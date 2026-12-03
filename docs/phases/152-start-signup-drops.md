# Phase 152 — /start signup drops (Clarity, 2026-12-03)

**Tickets:** (new, from user — Clarity recordings of 2026-12-03)
**Repos:** CM (apps/landing `/start`, packages/auth)
**Branch:** `fix/start-signup-drops` — committed, not pushed, not merged
**Created / start date:** 2026-12-03
**Status:** In Review — built and verified locally (OTP API stubbed); waiting for the user's go-ahead to merge

---

## 1. Problem / objective
Today's Clarity recordings of landing `/start` (the paid-ads signup page) showed five ways students were lost or exposed:
1. **OTP-step drops (the biggest group, in Chrome and Safari as well as FB/IG in-app browsers):** OTP sent → student switches to the SMS app → comes back to empty OTP boxes, or to the phone step after the in-app browser reloaded the page → leaves.
2. **False "not a real mobile number":** `isFakeMobileNumber` rejected any number with one digit 5+ times anywhere. One student retried 4 times with the same (real) number, got "केवल असली मोबाइल नंबर दर्ज करें" each time and left. Measured on 100,000 random 6-9 numbers: the old rule rejects **1.7%**.
3. **Privacy:** the OTP step's "Sent to +91 XXXXX XXXXX" line is plain text, so the full number was visible in recordings.
4. **Hint too early:** Nibbu's "OTP nahi aaya? Thoda ruko, phir Resend dabao" came after ~6-12 s of idle, before most SMS arrive and while Resend was still locked.
5. **Error on an untouched field:** "10 अंकों का मोबाइल नंबर डालें" was visible under an empty phone field the student had not typed in.

## 2. Scope
- **In:** the fake-number rule (shared by /start and the shared login modal), Clarity masking of the rendered phone number (/start + shared OTP screens), OTP-step persistence + refocus on /start, hint timing, untouched-field error.
- **Out:** design, copy, Truecaller logic, redirect, backend. The shared login modal does not get the OTP-step persistence (it is a modal on content pages, not the ads landing step). `identifyClarityUser` still sends the phone as a Clarity custom tag after a successful login (an earlier deliberate decision, `packages/analytics/src/clarity.ts`) — not changed here, flagged in §6.

## 3. Implementation plan
- [x] Fix 1 — `packages/auth/src/validators.ts` `isFakeMobileNumber`: fake only when all digits are the same, a run of **8+** identical digits, a straight ascending/descending sequence (mod 10) over all 10 digits, or two digits alternating over all 10. Indian rule (6-9, 10 digits) unchanged. Callers: `/start` (`StartAuthForm`), the shared modal (`packages/auth/src/screens/login-screen.tsx`, used by blog, landing, tools) and `getPhoneValidationError` (analytics `validation_error`). `inline-auth-flow.tsx` never used it (unchanged).
- [x] Fix 2 — `data-clarity-mask="True"` (Clarity masks an element by the presence of this attribute) on the phone text: `/start` OTP step `<b>`, `packages/auth/src/screens/otp-screen.tsx` (shared modal OTP screen), `packages/auth/src/screens/inline-auth-flow.tsx` (onboarding result step). Inputs are left to Clarity's own input masking.
- [x] Fix 3 — `/start`: sessionStorage `cc-start-otp-step-v1` = `{ phone, sentAt, resendCount, isNewUser }` (never the OTP), written after a successful send and after each resend; read in a layout effect on mount (valid number, < 10 min old) → opens straight on the OTP boxes (first box focused via the existing `autoFocus`), timer from `sentAt`, no API call and no Verification Sent. Cleared on "Change", on success/Truecaller redirect (`finishThenGo`), when expired or unreadable. Resend timer is now computed from the wall clock (a hidden tab's interval may pause). `visibilitychange` → visible on the OTP step re-syncs the timer and refocuses the first box when the OTP is empty. One-time-code autofill untouched (same `OtpBoxInput`).
- [x] Fix 4 — Nibbu's `otpIdle` nudge waits until 30 s after the last send (= when Resend unlocks); copy unchanged.
- [x] Fix 5 — the empty-field error (`errEnter10`) is now shown, like the partial-number one, only after a blur with digits or a real submit; the keyboard's Enter/Go on a never-typed empty field (the field is auto-focused on arrival) shows nothing and does not shake, but still records `submit_invalid` (handleLogin unchanged).

- [x] Found in the break-it pass (pre-existing, same file): a CTA tap within ~100 ms of typing the 10th digit sent a 2nd OTP and a 2nd Verification Sent (the auto-send runs in a 100 ms timeout while `loading` is still false). `submitPhone` now ignores taps while that auto-send is pending (`autoSendPendingRef`).

## 4. Progress / completed changes
- 2026-12-03: all five fixes on `fix/start-signup-drops`. Files: `packages/auth/src/validators.ts`, `packages/auth/src/screens/otp-screen.tsx`, `packages/auth/src/screens/inline-auth-flow.tsx`, `apps/landing/src/components/pages/StartAuthForm.tsx`, new test `apps/landing/src/services/fake-mobile-number.test.ts` (packages/auth has no test runner; same reason as `auth-form-interacted.test.ts`).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-03 | Run length for "long run of one digit" | 8 (agent). A run of 8 leaves 2 free digits — no real series; VIP numbers with 6-7 zeros in a row (98100 00000) exist and are sold. A missed fake costs one SMS nobody can verify; a false reject is a lost signup with no way past. New rule: 0 rejections in 1,000,000 random valid numbers (old: 1.7%). |
| 2026-12-03 | Persistence window | 10 minutes from the last send, this tab only (sessionStorage). |
| 2026-12-03 | Cause of the untouched-field error | Most likely the keyboard's Go/Enter on the auto-focused empty field (it is a form submit; nothing else sets `errEnter10`). Not proven from the recording — Clarity masks input contents. |

## 6. Blockers / risks
- Shared package change (`@clearcut/auth/validators`) also changes the shared login modal in blog, landing and tools — intended (same rule everywhere). More numbers now get an OTP SMS (only clear fakes are stopped).
- `InlineAuthFlow` (landing onboarding result step / `/teaching/*/questions`) has no fake-number check at all (pre-existing, documented as intentional in the old validator comment); `9999999999` gets an OTP there. Not changed here.
- The number sits in sessionStorage for up to 10 minutes (own device, own tab, cleared on success/change) — same exposure as the field itself.
- `identifyClarityUser` sets the phone as a Clarity custom tag after login (pre-existing, not part of this phase) — worth a separate decision if recordings must not carry the number at all.

## 7. Dependencies / packages added
None.

## 8. Tests and verification
- `apps/landing`: `tsc --noEmit` 0 errors; `vitest run` 13 files / 99 tests pass (new `fake-mobile-number.test.ts`: fancy numbers pass, fakes fail, random-number false-reject < 0.1%); eslint on `StartAuthForm.tsx` 0 errors (1 pre-existing warning, unused `handleWhatsAppLogin`). `packages/auth` `tsc` 0 errors; blog and tools `tsc` show 0 errors in `packages/auth` files. `pnpm check:colors` passes.
- [x] Baseline on the OLD code: old rule rejects 1.7% of 100,000 random 6-9 numbers (incl. `9810009000`, `9810000000`); new rule 0 of 1,000,000.
- Playwright (Chromium 390x844 mobile, landing dev on :3005, every `apptest.clearcutoff.in` call stubbed — no SMS sent; Amplitude bodies captured with `cc-analytics-local`), en + hi:
  - a. `9810009000` / `9999012345` → 1 login call, OTP step; `9999999999` / `9876543210` → "Enter only a real mobile number" / "केवल असली मोबाइल नंबर दर्ज करें", 0 login calls.
  - b. send → wait 5 s → reload: opens on the OTP boxes for the same number, first box focused, "Resend OTP 0:23/0:24", login calls 1, **Verification Sent 1** (reload re-fires only the page-view events as before); saved value has no OTP field.
  - c. visibilitychange → visible with boxes blurred and empty: first box focused; with a digit typed, focus is not moved.
  - d. Playwright clock: at 12.5 s Nibbu still says "OTP bhej diya…", Resend disabled (0:18); the hint first appears at 30 s, with Resend enabled (en only).
  - e. untouched empty field: no message; Enter/Go on it: no message, `submit_invalid` tracked, 0 login calls; CTA tap on empty: "Enter your 10-digit mobile number" / "10 अंकों का मोबाइल नंबर डालें"; "98765" then blur: short-number error.
  - f. "Change"/"बदलें": key removed, reload stays on the phone step.
  - g. OTP 1111: verify 1, redirect 1 (`/onboarding?token=…`), key removed; triple submit → verify 1, redirect 1, Authentication Outcome 1; wrong OTP → message + box 1 refocused.
  - h. `<b data-clarity-mask="True">+91 98100 09000</b>` (en + hi). Inline flow (`/teaching/htet/questions`) phone wrapped in `<span data-clarity-mask="True">`.
  - i. CTA tap 0/50/150/400 ms after the 10th digit: before the fix 0/50 ms gave 2 login calls + 2 Verification Sent; after: 1 and 1 in all four.
  - Screenshots: `.playwright-mcp/start-fix-*.png`.
- [x] Break-it pass: double tap (send + verify), wrong OTP, reload, visibility, en + hi at 390px, analytics counts, other callers (shared modal via unit tests; inline flow in browser).
- [ ] **Not verified:** a real FB/IG in-app browser reload and a real trip to the SMS app on an Android/iOS phone (one-time-code chip after restore); real SMS arrival times; Clarity actually masking the element in a live recording (needs a deploy); the shared `AuthModal` phone step in the browser — landing has no UI that opens it (all CTAs go to `/start`), so the new rule there is covered by unit tests only (blog/tools modals not opened); Marathi — landing has no `mr` messages for /start beyond the component's `mr` copy (`/mr/start` answered 200 but was not walked through); the hint timing in hi.

## 9. Next steps
User reviews; merge to `main` on go-ahead (landing deploy). After deploy: check in Clarity that the "Sent to" number is masked, and compare the OTP-step drop and `submit_invalid`/`fake_number` counts in Amplitude for a week before/after.
