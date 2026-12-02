# Phase 145 — Exams tab: "Option 11 FINAL" (mobile + desktop) on real data

**Tickets:** (new, from user)
**Repos:** CM (apps/dashboard) only. No backend change.
**Branch:** `phase-145-exams-tab-design` (from origin/main) — not pushed, not merged
**Created / start date:** 2026-12-02
**Status:** In Progress — plan written first, implementation follows in the same session

> Reference: `C:\Users\Admin\Downloads\clearcutoff-exams-v4.html` (title "Exams tab v3 carousels", header "10 options + Option 11 FINAL"). The file itself marks **Option 11 "FINAL · Blue story header + boarding-pass tickets"** (tag "Final pick") as the final one, so that is what is built (mobile `m()` + desktop `d()`). Options 1-10 are ignored.
> Same job type as phase 143 (Learn Design #11): helpers (`daysToExam` / IST day logic), tokens, icons and the "hide a block when it has no data, show it when React Query data arrives" rule are reused.
> **Constraint for this phase: only the page itself changes. No modal / bottom sheet / dialog is touched** (level picker / "Start trial" sheet = `BuySigleCourseModal`, Edit, payment, paywall, login). They are only opened exactly as today.

---

## 1. Problem / objective
Replace the layout of the Exams tab (`/dashboard/my-courses`: "Teaching Exams by Clear Cutoff", state chips, exam cards with "Start 3-day FREE Trial") with Option 11: blue header band with a story-circle row of every exam, search, a "My exams" swipe row, and exams grouped by calendar (This month -> Date to be announced -> Held) as boarding-pass tickets in swipe rows (arrows on desktop). Every element comes from the existing data; a block with no data is not rendered and appears by itself when the data arrives.

## 2. Option 11 inventory (reference order) and data

**Mobile (375px reference):** (1) blue header: "Teaching Exams" + count pill, story row of all exams · (2) search box · (3) My exams (swipe row: enrolled cards + "Add another exam") · (4) This month (tickets) · (5) Date to be announced (tickets) · (6) Held · next cycle (tickets). Status bar / bottom nav are the app shell (unchanged).

**Desktop (1280):** sidebar (shell, unchanged) · blue gradient band: title + subtitle "N exams · M this month · pick one and start a 3-day free trial" left, search (400px) right, story row below (arrows) · My exams carousel (360px cards, arrows) · This month (340px) · Date to be announced (300px) · Held (300px). Carousels have `<` `>` buttons instead of the mobile "swipe" hint.

## 3. Block -> real data -> visibility -> states

| # | Block | Component | Real data (hook / API / store) | Visible when | Loading / empty / error |
|---|---|---|---|---|---|
| 1 | Header title + count pill | `ExamsTab` | `t("examType.title")`; count = exams still available to the user (server `GET /blog/exam?status=active` minus the user's enrolled exams — the list the page already used) | always (title); pill when count > 0 | skeleton band while `data` undefined |
| 1b | Desktop subtitle | same | count + number of exams in "This month" (calendar rule §4) | "· M this month" part only when M > 0 | — |
| 2 | Story row | `ExamStories` | the available exams (after state filter + search); ring red = this month, white 55% = date TBA, white 25% = held; sub-label = "N days" / TBA / Held | at least one exam | skeleton circles |
| 2b | Story tap | same | opens the existing trial sheet: `useCourseStore.open("single", exam)` (same call the old card CTA made) | — | — |
| 3 | Search | `ExamsTab` | client-side filter on loaded exams (short name, full name, state in all languages). Design element, no backend. Filters stories, tickets and My exams | always | no match anywhere -> "No exams found" line |
| 3b | State filter (kept from the old page) | existing `Filters` + `useCourseFilters` (unchanged logic) under the search | exam `state` / `translation` | exams loaded | `FiltersSkeleton` |
| 4 | My exams cards | `MyExamCard` | `useMyActiveCourses()` (enrolments; active first), name = `short_name` + `levelName(metadata)`, status = `getCourseStatus` + `trialDaysLeft` (same as the Learn card), score bar = `useCoursesCutoffMeter` (`display_meter` / `max_marks`, colour zone; only when the meter is on and unlocked) else chapters bar from `useCoursesProgressSummary`, Continue = the Learn card's own handler (`Content Started`, `courseHome()`, or `openSetupSheet` when no level picked) | learner has >= 1 enrolment | skeleton card while `useMyActiveCourses` first load; none -> block hidden and appears when the list arrives |
| 4b | "Add another exam" dashed card | same row | scrolls to the first exam group | the page has >= 1 exam group | — |
| 5 | This month | `ExamGroup` + `ExamTicket` | `metadata.exam_date` of each exam, `examCalendarDate()` (IST), same year+month as today IST and date >= today | group has exams | hidden if empty |
| 5b | (Later months) | same | date in a later month: one group per month, "January 2027"… (design has no such group; needed so no exam disappears — decision D2) | group has exams | hidden if empty |
| 6 | Date to be announced | same | `exam_date` missing / "Upcoming" / unparseable | group has exams | hidden if empty |
| 7 | Held · next cycle | same | `exam_date` before today (IST) | group has exams | hidden if empty |
| 8 | Ticket | `ExamTicket` | date block (day, month+year, weekday via `Intl`, locale), pill N DAYS LEFT / TODAY / HELD, logo `logo_url`, `short_name`, type pill from `exam_type`, `name`, Mode / Duration / Cutoff from `metadata`, CTA `examCard.ctaTrial` (3-day) -> `open("single", exam)` | per exam; each stat hidden when the field is missing | — |

## 4. Calendar rule (single source)
- One date helper family in `lib/dashboard/courseCardMeta.ts`: new `examCalendarDate(metadata, now)` (year, month, day, weekday, signed IST `days`); `daysToExam()` is rewritten on top of it (same results, so the Learn card / Exam mode do not change). No second date parser.
- Groups (`lib/dashboard/examsCalendar.ts`, Vitest): `days < 0` -> Held (most recent first) · same IST year+month and `days >= 0` -> This month (soonest first; exam day shows TODAY) · later month -> one group per month · missing/"Upcoming"/unparseable -> Date to be announced. Month boundary uses today's IST month, so 23:30 UTC on the last day of the month is already next month in IST.
- Held and "this month" can both contain an exam from earlier this month: earlier-this-month = Held.

## 5. Kept / re-skinned / removed
- **Kept (logic untouched):** `getCourses()` server fetch (5 min revalidate), `useCourseFilters` + `Filters` (state chips), `useCourseStore` + `BuySigleCourseModal` mounted on the page (modal itself unchanged), `close()` on mount, `useMyActiveCourses` (shared cache), BottomNav, the Learn redirect to this page when the user has no course.
- **Re-skinned/new:** `CoursesList` becomes the composer of the new blocks; new `features/exams-tab/*` (`ExamsTab` parts, `ExamTicket`, `ExamStories`, `MyExamCard`, `HScroller`, `ExamLogo`); `CoursesSkeleton`.
- **Removed from the page (files stay unrouted):** old grid of `CourseCard`, the white `DashboardTopBar` with "by Clear Cutoff" + green tick (Option 11 has no such line), "Select your state" is kept but moved under the search.

## 6. Things the design has that the data cannot give (not built, not faked)
- "Notify me" on date-TBA tickets: no reminder backend / table exists. Not shown (decision D3).
- "Up next: <topic>" on My exams cards: resume position is one request per course; adding N requests to this page was not done (D4). Chapters / score bar is shown instead.
- Add-to-calendar button (other options only, not in Option 11).
- Design "Level 2 (TGT)" etc. on My exams: real `levelName()` is shown when the learner picked one.

## 7. Icon mapping (product icons / lucide, nothing new)
search -> lucide `Search` · check (logo badge) -> dashboard `CheckIcon variant="design"` (as the old card) · plus -> `Plus` · chev -> `ChevronRight` (Learn card uses it) · chevL -> `ChevronLeft` · swipe -> `ArrowRight` · bell -> not used (Notify not built) · logo disc = real `exam.logo_url` (fallback initials tile). Sidebar / bottom-nav icons are the shell's own.
Colours: product tokens only. Mapping: `--blue-d` -> `--color-brand-dark`; band end colour = `color-mix(brand-dark, black)`; red -> `--color-danger*`; green -> `--color-success*`; amber -> `--color-warning*`; blue-l -> `--color-primary-bg-soft`; bg -> `--color-background-gray-subtle`; slate/grey tickets -> existing gray tokens.

## 8. i18n (en / hi / mr)
New keys in `messages/{en,hi,mr}/examType.json` (namespace `examType`, already registered): `countPill`, `subtitle`, `subtitleMonth`, `searchPlaceholder`, `myExams`, `addAnother`, `addAnotherHint`, `thisMonth`, `dateTba`, `held`, `daysLeft`, `today`, `inDays`, `tbaShort`, `heldShort`, `examDate`, `toBeAnnounced`, `typeEligibility`, `typeJob`, `mode`, `duration`, `cutoff`, `swipe`, `noResults`, `scrollLeft`, `scrollRight`, `continue` reuse of `myCourses.continueLearning*`. Existing keys reused: `examCard.ctaTrial`, `examMode.online|offline`, `course.courseStatus.*`, `myCourses.*`. Dates/month names via `Intl` with `en-GB`/`hi-IN`/`mr-IN` + `-u-nu-latn` (Latin digits, like the rest of the app). **Hindi and Marathi wording is mine: needs native review (D5).**

## 9. Analytics (unchanged)
No new event. Trial CTA / story tap = `useCourseStore.open("single", exam)` exactly as before (the modal fires its own events). My exams Continue = `Content Started` (existing event, same payload shape) with `source: "exams_tab"` (new value of an existing property, decision D6) / `Exam Edit Started` not used here.

## 10. Modals intentionally untouched
`BuySigleCourseModal` (level/paper picker + "Start trial"), `EditCourseModal`, `FullCoursePaymentModal`, payment success / failed, `MainPaywall`, `LockedContentModal`, login. Only opened through the same store calls; their files are not edited.

## 11. Risks / open decisions
- D1 State filter is not in Option 11 but the brief says keep it: placed under the search (existing component, existing look).
- D2 Later-month groups added (data would otherwise vanish); order inside Held = newest first.
- D3 No "Notify me". D4 No "Up next". D5 hi/mr wording. D6 `source: "exams_tab"`.
- D7 "Add another exam" card only scrolls to the first group (this page already is the add-exam page).
- Real data today (2026-12-02): every dated exam is in the past or "Upcoming", so "This month" is empty in production now and is hidden; Held + TBA show. This-month / later groups are verified by Vitest and by replacing the list in the browser (test only).
- Layout shift: My exams appears after `useMyActiveCourses` (usually cached from the shell); a skeleton card holds the space while it first loads.
- Shared code: `daysToExam` refactor (covered by existing exam-mode tests + new tests).

## 12. Test plan
Vitest (calendar grouping: this month / later / TBA / held / month-end IST / exam day / garbage dates / double-encoded metadata, also TZ=America/New_York); `tsc` per touched file vs baseline; eslint on touched files; `check:colors`; Playwright (own tab, existing session, real backend) at 390 and 1280, en + hi + mr: with data / without data / data appears (React Query cache replaced, TEST ONLY), state filter, search, CTA opens the unchanged sheet, double tap = one open, failing network, request counts, reference HTML side by side (screenshots in `C:\Users\Admin\Downloads\exams-tab-design\`); break-it pass (§8.1).

## 13. Progress / completed changes
- 2026-12-02: built. New `features/exams-tab/{ExamsTab,ExamStories,ExamSection,ExamTicket,MyExamCard,ExamLogo}`, `lib/dashboard/examsCalendar.ts` (+ test); `courseCardMeta.ts` gained `examCalendarDate()` and `daysToExam()` now uses it (same results); `CoursesWrap` renders `ExamsTab`; `HomePage` no longer renders `DashboardTopBar`; 25 i18n keys x 3 in `examType.json`. Held / TBA ticket bands use darker gray tokens than the reference (white text contrast).

## 14. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-02 | Which design | Option 11 FINAL (the file marks it final) — user brief |
| 2026-12-02 | Modals | Not touched, only opened as today — user brief |

## 15. Tests and verification
- [x] Vitest 24 passed (10 new calendar tests; also TZ=America/New_York). tsc: no error in a touched file (91 repo-wide, was 92). eslint touched files clean. check:colors green (dashboard 430, was 525).
- [x] Browser, real backend + fixture session, 390 + 1280, en/hi/mr: matches reference; no horizontal overflow in hi/mr; state filter (UP -> 3 exams) and search (ctet -> 1, zzzz -> empty line); CTA opens the unchanged level sheet, double click = 1 level request; load = 5 API calls each once, 0 extra on filter/search.
- [x] My exams: delayed response -> hidden then appears by itself; empty response -> hidden, all 10 exams listed; aborted request -> page and tickets still render.
- [x] This month / later month / TODAY groups: server exam dates temporarily shifted in a local edit (reverted) - SIMULATION; real data today has only TBA + Held.
- [ ] **Not verified:** real phone; Slow-4G CLS; paid / trial-ended / locked-meter / no-level learner cards; cutoff_meter flag OFF path; Hindi/Marathi native review; analytics payload of `Content Started source=exams_tab`; RN WebView; "Add another exam" card on a device.

## 16. Section headers update (branch phase-145b-exams-section-headers, 2026-12-02)
Reference updated (`clearcutoff-exams-v4 (1).html`): only Option 11's section headers changed (`sh2` / `secX` / `T11`). Each header = icon tile (38px phone / 44px desktop, soft tint) + title with count pill + one-line sub-title; arrows on desktop, "swipe" hint on phone (existing `ExamSection` behaviour reused; no request, no analytics).
- Titles / sub-titles (keys in `examType`): My exams = "Continue learning" / "Pick up where you left off" (product `GraduationCapIcon`, brand tile) · This month = "Exams this month" / "Prepare before the date" (`Clock`, danger tile) · Later months (our D2 groups) = month name / "Prepare before the date" (`Clock`, brand tile) · TBA = "Dates coming soon" / **"Date not announced yet"** (`Bell`, gray tile) · Held = "Held earlier" / "Get ready for the next cycle" (`RotateCw`, light tile). hi/mr wording is mine (review).
- Decision for the user: the reference TBA sub-line "Tap bell for an alert" promises a reminder; there is no Notify backend, so the honest "Date not announced yet" is used.
- Icon rule: reference `refresh` / `book` paths not copied; lucide equivalents. Tile tints are tokens (`--color-primary-bg-soft`, `--color-danger-bg-soft`, gray-200).
- Visibility rules unchanged (header hides with its empty section; counts real). Checked at 390 and 1280 in en/hi/mr, no horizontal overflow; this-month/later groups via a temporary local date shift (reverted).

## 17. Logos (branch phase-145c-exam-logos, 2026-12-02)
`ExamLogo` now copies the reference `.logo` geometry with the exam's real `logo_url`: round disc, inset 3px white ring (35%), 16px brand tick badge with 2px white border at bottom-right (-2px), story circle = 64px ring + 3px padding + 54px logo with 2px white border (red/orange ring this month, white 55% TBA, white 25% Held), ticket logo 40px, My exams logo 44px phone / 50px desktop. Real logos: `object-contain` on white with a hairline gray border; initials on the brand radial gradient only when `logo_url` is missing or fails to load. Measured in the browser: 64 / 54 / 16 px, identical to the reference; the reference has no dim/grayscale for Held, so none is applied.
