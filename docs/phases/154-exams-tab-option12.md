# Phase 154 — Exams tab Option 12 (clear coloured sections + jump chips)

**Tickets:** (new, client-approved design "Option 12 — FINAL v2 · clear coloured sections")
**Repos:** CM (apps/dashboard)
**Branch:** `phase-154-exams-option12` — committed locally, not pushed, not merged
**Created / start date:** 2026-12-04
**Status:** In Review — built and verified locally; waiting for the user's look + go-ahead to merge

---

## 1. Problem / objective
The live Exams tab (Option 11, phase 145) shows its sections one after another on the same grey page, so it is hard to see where one section ends. The client approved Option 12 of `clearcutoff-exams-v6.html`: the same design, but every section sits in its own tinted band (coloured left edge, small uppercase label, white cards, ticket notches in the band colour) and a chip bar (one chip per section with its count) jumps to a section and highlights the section in view. Sticky on phones, static row under the blue header on desktop.

## 2. Scope
- **In:** bands, labels, jump chips + scroll-spy, notch fill, en/hi/mr copy, flag to restore Option 11.
- **Out:** data, cards, buttons, links, analytics, Official website links (phase 151), the state filter, the disclaimer — all unchanged. The mockup's "Tap 🔔 for an alert" sub-title was not used (there is no alert feature); the existing "Date not announced yet" stays.

## 3. Implementation plan
- [x] Band colours as tokens in `apps/dashboard/src/styles/tokens.css` (`--exams-band-<key>-bg|border|edge`), mixed from existing tokens only.
- [x] `SectionBand.tsx` (band + edge + label, `bandVars()` sets `--band-*` CSS vars).
- [x] `SectionJumpBar.tsx` (chips, sticky < md, tap = `scrollTo` on the scroll container, IntersectionObserver scroll-spy, 700 ms tap lock).
- [x] `ExamSection` gets optional `onBand` (white icon tile + count pill, tighter top margin); default = old look.
- [x] `ExamTicket` notches: `bg-[var(--band-bg,var(--background-gray-subtle))]` (old fill when not in a band).
- [x] `ExamsTab`: `USE_SECTION_BANDS = true` flag (false = Option 11 exactly as before).
- [x] Copy `examType.jumpTo|chip*|band*` in en/hi/mr.

## 4. Progress / completed changes
2026-12-04
- Files: `apps/dashboard/src/components/features/exams-tab/{ExamsTab,ExamSection,ExamTicket,SectionBand,SectionJumpBar}.tsx`, `apps/dashboard/src/styles/tokens.css`, `apps/dashboard/messages/{en,hi,mr}/examType.json`.
- Mockup colour → token mapping:

| Section | Mockup tint / border / edge | Token used |
|---|---|---|
| My exams | #EEF5FF / #D6E6FF / blue | `--color-primary-subtle` (#e8f2fb) / `--color-primary-soft` (#dbeafe) / `--color-brand` |
| This month | #FFF3F2 / #FBD5D5 / red | `color-mix(--color-danger 6%, --background)` / `color-mix(--color-danger 20%, --background)` / `--color-danger` |
| Later months (not in mockup) | — | same recipe with `--color-info` |
| Coming soon | #F1F4F8 / #E2E8F0 / #475569 | `--color-background-gray-subtle` (#f1f5fa) / `color-mix(--color-border-gray-subtle 60%, --background)` / `--color-text-gray-subtle` (#40566d) |
| Held | #F7F8FA / #E5E7EB / #9CA3AF | `--background-soft` (#f9fafb) / `color-mix(--color-gray-border 25%, --background)` / `--color-gray-border` (#9ca3af); label text `--color-gray` for contrast |

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-04 | The live page also has "later month" sections the mockup doesn't show. One chip per month? | One "Upcoming" band (chip "Later", count = all later exams) holding the month rows; colour = `--color-info` family so it differs from My exams blue and This month red (agent; easy to change in tokens.css) |
| 2026-12-04 | Tints must be opaque? | Yes: the notch circle sits half over the white card, a translucent tint would show two colours. Hence `color-mix` with `--background`, not the `*-bg-soft` rgba tokens |
| 2026-12-04 | Desktop chip row background | Transparent on the page (the dashboard header is a rounded card, a full-width white strip under it looked detached); mockup uses white |
| 2026-12-04 | Chip bar with 1 section | Shown (with its count); hidden only when no section is shown. Skeleton chips while the exam list loads (no layout jump) |

## 6. Blockers / risks
- Scroll-spy uses IntersectionObserver with the dashboard `<main>` as root; if the page shell changes which element scrolls, `scrollParent()` finds the new one automatically (falls back to the window).
- Only one band visual exists for "later" months; local data had none, so that band was not seen in a browser.

## 7. Dependencies / packages added
None.

## 8. Tests and verification
See the agent report in the session; summary:
- [x] `tsc` dashboard: 92 errors (baseline 92), none in changed files
- [x] eslint on `exams-tab/`: clean; `pnpm check:colors`: no new hardcoded colours
- [x] vitest `examsCalendar.test.ts`, `officialLink.test.ts`: 13 passed
- [x] Playwright 390×844 + 1280×800, en/hi/mr, local user with HTET + REET trial (screenshots `.playwright-mcp/phase154-*.png`)
- [ ] **Not verified:** real Android/iOS phone and the RN WebView (sticky bar + smooth scroll inside the app shell), the "later months" band (no such exams in local data), Option 11 fallback only by code review / quick render.

## 9. Next steps
User reviews the screenshots → merge `phase-154-exams-option12` into `main` on their go-ahead (auto-deploys the dashboard).

---

## 154b — Sticky state filter, jump chips removed (2026-12-04)
**Branch:** `phase-154b-sticky-state-filter` (from `main` 1a0a0a6) — committed locally, not pushed.

User request: the state filter ("Select your state") must stay frozen at the top while scrolling. Change of plan the same day: **hide the section jump-chip bar entirely** (phones and desktop); the state filter is the only sticky element. The coloured bands stay.

- `StickyStateFilter.tsx` (new): CSS `position: sticky` inside the scrolling `<main>` (no `fixed`, RN WebView safe), direct child of the tab root (not in a `space-y` column). Phones: always white + `shadow-sm`, 74px tall with the title. Desktop: on the page colour under the rounded blue header, white + shadow only once stuck (`data-stuck`, set from a passive scroll listener on transitions only, so no re-render per frame); bleeds over `main`'s 12px side padding (`-mx-3 px-12`) and sits at `md:-top-3` because Chrome offsets a sticky child by the scroll container's `md:pt-3`, which left a 12px strip where cards showed through. Desktop decision: sticky too — on the page colour it looks the same as before until it sticks, then reads as a white toolbar flush with the top; static-on-desktop would have made the state filter unreachable on long lists.
- `scrollUnderStickyFilter()` (same file): "Add another exam" scrolls `main` so the first exam band lands just under the sticky filter.
- Removed: `SectionJumpBar.tsx` (only ExamsTab used it), its scroll-spy, the `data-band-end` sentinel, the `jumpTo`/`chip*` copy in en/hi/mr. `SectionBand` keeps `data-band`.
- Filtering unchanged (`useCourseFilters`); band count pills come from the same filtered groups.

---

## 154c — Jump chips back, one sticky block (2026-12-04)
**Branch:** `phase-154c-chips-back` (from `phase-155c-donecard-options` c52387d, so the Learn done-card work stays in history) — committed locally, not pushed.

The user brought the section jump chips back and kept the state filter sticky: chips row on top, state chips below, as ONE sticky block (`StickyStateFilter`, now padding-free; each row brings its own padding). `SectionJumpBar.tsx` and the `jumpTo`/`chip*` copy were restored from git (`c0f993c^`), not rewritten; the bar is no longer sticky itself — it reads the enclosing block (`[data-sticky-filter]`) for the spy line, the IntersectionObserver margin and the jump offset, and chip taps reuse `scrollUnderStickyFilter()`. "Add another exam" taps the first exam chip again. The `data-band-end` sentinel is back. Phones: the "Select your state" title is hidden (block 88px); desktop keeps it (122px). Same look rules as 154b: phones always white + shadow; desktop page colour until stuck, then white + shadow.
