# Phase 149 — Learn / Target polish: card borders, ticket notches, Target goals on Learn, Exam mode stage switcher

**Tickets:** (new, from user)
**Repos:** CM (apps/dashboard) only. No backend change.
**Branch:** `phase-149-card-borders` — not committed, not pushed
**Created / start date:** 2026-12-03
**Status:** In Review — built and checked in the browser (layout preview, 390 + 1280, en/hi/mr); not yet seen with a real course inside the 30-day window.

---

## 1. Problem / objective
Client feedback on the Learn page (Design #11, phase 143): cards disappear on the grey page background, the ticket notches look wrong, the Learn "Today's plan" should be the same card as the Target tab, the payment card should come before Exam mode, and Exam mode must match Design #11's U9 "stage switcher" exactly.

## 2. Scope
- **In:** (a) card borders, (b) ticket notches, (c) Target goals card on Learn, (d) card order, (e) Exam mode switcher.
- **Out:** backend, forecast / pace data, a per-day study plan (none exists), changing `examMode.ts` visibility.

## 3. Implementation plan / what was done
- [x] (a) Learn and Exams cards use the Target token `--color-border-gray-subtle`: `LEARN_CARD` in `learn/styles.ts`, and `ExamTicket.tsx`.
- [x] (b) Ticket notches on `ExamTicket.tsx` and `DailyTestWidget.tsx` are inner-half circles carrying the card border (clip-path); the Daily Test ticket border is now slate 1px.
- [x] (c) Learn shows the Target `TodayGoalsCard` through `learn/LearnGoalsCard.tsx` (analytics surface `learn_page`), flag `USE_TARGET_GOALS_ON_LEARN` in `LearnPage.tsx`; old `TodaysPlanCard.tsx` kept.
- [x] (d) Free vs Full (payment card) is now above Exam mode in the left column of `LearnPage.tsx`.
- [x] (e) Exam mode stage switcher: new `learn/ExamModeSwitcherCard.tsx` (container + exported presentational `ExamModeSwitcherView`), pure helpers + tests in `lib/dashboard/examModeSwitcher.ts(.test.ts)`, flag `USE_EXAM_MODE_SWITCHER = true` in `LearnPage.tsx` (false = old `ExamModeCard.tsx`, untouched). Strings: 11 new keys in `messages/{en,hi,mr}/dashboardHome.json` (namespace already loaded).

### Exam mode switcher: real vs generic
- Visibility unchanged (`examModeState`: real exam date, fewer than 30 days, or exam day). The current stage's tab is selected first; other tabs only PREVIEW (stage range text, "Preview" pill, no countdown number, no CTA). Tabs are `role=tablist/tab/tabpanel`, 44px high, arrow/Home/End keys, visible focus. Tab labels use the real stage ranges ("29–8 days left" etc.), not the design's "30 / 7 / 2".
- **Build:** the backend's real weekly Cutoff Meter history (`trend`, "last 5 weeks") as a line, the real pass mark as a dashed "Needed" line, today's value as the marker (today's meter is appended only when it differs from the last saved week). Fewer than 2 points: the Today / Needed tiles; meter locked: nothing. **No forecast, no "Your pace", no needed path.**
- **Mock:** the real calendar days (IST) from today (up to 7, never past the exam day), today filled, exam day labelled "Exam", every other day labelled only "Mock" (no invented subjects). Previewing it earlier shows the 7 real days before the exam.
- **Revise:** the design's 4 generic checklist items (advice, not user data); ticks are device-local (`cc-exam-mode-checks-v1:<group_code>`, try/catch, works without storage).
- **CTA (current stage only):** same as the old card: build -> next sectional goal, mock -> next full-length goal (both through `useOpenGoal`, same analytics), revise -> `/{group_code}/content/notes` with `Content Started` source `quick_revision`; added a ref guard so a double tap sends one event / one navigation. Hidden when there is nothing to act on, as before.

## 4. Progress / completed changes
2026-12-03: all of the above. Temporary preview route `app/[locale]/exam-mode-preview` was used for the layout check and deleted.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-03 | Design shows a forecast / pace; backend has none | Not drawn; real meter history + pass mark instead (user rule: real data only) |

## 6. Blockers / risks
- Tab labels differ from the design ("30 / 7 / 2 days left") on purpose: the real stage windows are 29–8 / 7–3 / 2–0.
- The test account's course may be outside the 30-day window, so the card is hidden there.

## 7. Dependencies / packages added
None.

## 8. Tests and verification
- `npx vitest run src/lib/dashboard/examModeSwitcher.test.ts`: 14 passed.
- eslint on the new files + LearnPage: 0 errors (2 pre-existing LearnPage warnings). `pnpm --filter dashboard typecheck`: 92 errors, same as the known backlog, none in the touched files. `pnpm check:colors`: no new hardcoded colours.
- Visual (layout preview with explicit sample props, NOT a data test) at 390 and 1280, en/hi/mr; compared with the design's three tab states. Screenshots in `C:\Users\Admin\Downloads\exam-mode\`.
- Checked in the preview: rapid tab taps, arrow keys, no CTA/countdown in previews, 0 days ("EXAM DAY"), 29 days, meter locked (no chart), fewer than 2 trend points (tiles), no horizontal overflow in hi/mr, checklist persistence.
- [ ] **Not verified:** a real course inside the 30-day window on /dashboard; double tap on the CTA in the browser (code guard only); network failures; localStorage disabled in a real browser; analytics events captured; desktop two-column placement on the real page; the other phase-149 items (a)–(d) were verified earlier in the session by the user.

## 9. Next steps
User review; merge when approved.
