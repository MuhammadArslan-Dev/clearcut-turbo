# Phase 143 — Learn tab: "Design #11" (mobile + desktop) on real data

**Tickets:** (new, from user)
**Repos:** CM (apps/dashboard) only. No backend change.
**Branch:** `phase-143-learn-design-11` (from origin/main) — not pushed, not merged
**Created / start date:** 2026-12-02
**Status:** In Progress — plan written first, implementation follows in the same session

> Reference: `C:\Users\Admin\Downloads\clearcutoff-dashboard-final (1).html`, **Option 11 (final pick)** + the **"Option 11 · Desktop"** tab. Only Option 11 is built; Options 1-10 (exam-urgency explorations) are ignored, except that Option 11 itself embeds urgency option U9 ("Exam mode stage switcher") under the top card, so that block is part of Design #11.

---

## 1. Problem / objective
Replace the layout of the logged-in Learn tab (`LearnPage.tsx`) with Design #11, as close to the reference as the existing tokens/components allow, with every widget fed by the existing backend data. A widget with no data for the active course is not rendered at all and appears by itself when its React Query data arrives. The new **Exam mode** widget shows only in the last 29 days before the exam.

## 2. Design #11 inventory (reference order)

**Mobile (375px phone in the reference):** (1) top card · (2) Exam mode (only < 30 days) · (3) Free vs Full course · (4) Today's Free Test (ticket) · (5) Today's Plan (3 tabs) · (6) Streak + daily goal · (7) App store listing. Bottom nav (exists in app shell). No greeting, no resume bar.

**Desktop (1280):** sidebar (exists) · header row: greeting + sub line left, amber "N-day streak" pill right · 2-column grid `400px | 1fr`: left = top card, Exam mode, Free vs Full; right = Today's Free Test, Today's Plan, Streak + daily goal, App listing · floating bottom bar: Current Exam + Change Exam | resume topic | "10 min to today's goal" | Resume (= existing `ResumeBar`).

Mobile order = left column followed by right column, so the page is two stacked wrappers (one DOM, no duplicated widgets).

## 3. Widget -> real data -> visibility (hide when empty)

| # | Widget (design) | Component (new / re-skin) | Real data / hook / store | Visible when | Loading / error |
|---|---|---|---|---|---|
| 1 | Top card (blue "My Courses", emblem, name, Edit, free-test dots, meter, Continue) | `MyCoursesWrapTwo` / `MyCourseCard` — **kept as is** (reference says "same as today"; phase 98 already is this design). Only change: optional `hideBuy` so the Buy block moves into widget 3 | `useMyActiveCourses`, `useCoursesCutoffMeter`, `useCoursesProgressSummary`, `useFreeCredits` | as today | as today (skeleton) |
| 2 | Exam mode | **new** `ExamModeCard` | `daysToExam(exam.metadata)` (`lib/dashboard/courseCardMeta.ts`, IST calendar day, the helper the course card already uses); meter summary (today / needed) from the already-cached `useCoursesCutoffMeter`; CTA target from today's goals (widget 5 data) | `0 <= days < 30` (see §4) | no space reserved while hidden; data = course list already loaded, so no flash |
| 3 | Free vs Full course | **new** `FreeVsFullCard` (Buy button moved out of the course card) | course `status`/`stage_id`/`created_at` (`trialDaysLeft`), `getPriceForVariant("1month")`, `useCoursesProgressSummary` (chapters_total, tests_total), `useFreeCredits` (free tests, only in the treatment) | course has a subject picked and is not paid (same rule as today's `unlockFor`) | same card as before; handler + `Purchase Intent Initiated` event unchanged |
| 4 | Today's Free Test (ticket: date block, FREE, chips, Start) | re-skin `DailyTestWidget` in place (logic, setup-lock, analytics kept) | `useDailyTestHistory(courseId)` (question count, minutes, attempted) | course known (as today); chips hide until the history has numbers | card kept while loading (CC-116), values `-` |
| 5 | Today's Plan (tabs Topic / Sectional / Full) | **new** `TodaysPlanCard` | `useCutoffMeter(group_code, caps.cutoff_meter).goals` (BE `TodayGoalsService`, phase 111, same data as the Target tab): next topic, sectional, full-length, `progress`, `completed_today`, `locked`; links via the existing `goalHref` | `cutoff_meter` capability on AND `goals` present | hidden (never a spinner flash); a goal with `status:"none"` shows "all done" |
| 6 | Streak + daily goal | re-skin `LearningStreak` in place | `getStreak` (`/v2/streak`): `current_streak`, `longest_streak`, `today_minutes`, `required_minutes`, `week[]` (14-day window; the Mon-Sun week is cut from it) | data loaded | hidden on error / no data (was an error line) |
| 7 | App store listing | re-skin `AppDownloadWidget` in place (WebView/installed probe, deep link, store link kept) | none (product copy) | as today (hidden in the RN WebView / app installed) | — |
| 8 | Desktop header (greeting + streak pill) | extend `HomeGreeting` (greeting kept, quote card removed, streak pill from `useLearningStreak`) | `useAuth`, streak query shared with 6 | desktop only; pill hides until streak data | — |
| 9 | Desktop bottom bar | `ResumeBar` unchanged | `useResumeState` | as today | as today |

## 4. Exam Date rule (Exam mode widget)
- **One helper, no second one:** `daysToExam(exam.metadata)` — whole IST calendar days from today to `exam_date`; `null` for missing / "Upcoming" / unparseable / **past**; `0` on the exam day. It is the helper `MyCoursesWrapTwo` already passes to the card ("N days to exam").
- Visible iff `days != null && days < 30`. So: **30 days = hidden, 29 = shown, exam day (0) = shown** with "Exam day" wording, **after the exam = hidden**, unavailable = hidden.
- Stage chosen automatically from days (design: "Switches automatically by days left"; the reference's "30/7/2 days left" tabs are a preview toggle and are not built): 8-29 Build base · 3-7 Mock week · 0-2 Revise only.
- Decision for the user: the old countdown (`RemainingTimeWrapper`, `new Date(examDate)` + `floor(ms/day)`, local time, 1s timer) is NOT reused — it is off by up to a day around midnight vs IST. The new widget and the course card therefore always agree.

## 5. What disappears from the old Learn page (components stay in the repo, unrouted)
Today's Goals (video/notes/quiz counts), Next Milestone, the countdown card, Quick Revision (Notes / PYQs / Important topics), the mobile greeting + the desktop quote card, and the empty mobile resume wrapper (it rendered nothing but left ~114px of bottom padding — removed). `setup-first` (banner + gate + "finish setup" mode: only banner, course card and Daily Test) is kept. Backend endpoints used by the removed widgets are not touched. The "Add Exam" swiper slide still hides all widgets on mobile.

## 6. Content the design has but the backend cannot give (not built, not faked)
Forecast chart with "Your pace", the day-by-day revision strip with subjects, "Today's focus" checklist, the admit-card/PYQ checklist, per-task minutes ("15 min"), "500 topics" / "114 tests" (we have chapters_total / tests_total, used instead), "Best: 3 days" when 0. Exam mode shows stage bar + advice + "Today X / Needed Y" tiles (meter, only when unlocked) + a CTA to the real next goal. Mark as decision D1.

## 7. Icon mapping (product icons / lucide, nothing new)
cal -> `CalendarDays` · book -> `BookOpen` · file -> `FileText` · flag -> `Flag` · lock/unlock -> `Lock`/`Unlock` · flame -> `Flame` · snow -> `Snowflake` (course card, exists) · chev -> `ChevronIcon` (MainButton `rightIcon`, as today) · play -> `Play` · check -> `Check` · x -> `X` · star -> `Star` · target -> `Target` · gift -> `Gift` · clock -> `Clock` · video -> `Video` · bell -> `Bell`. The reference's blue check-tile app icon has no equivalent asset -> check the existing app logo asset in `public/images`, else `MainAppLogo`. No equivalent needed for gear (`SettingGearIcon` exists).

## 8. i18n (en / hi / mr)
New keys in the existing `DashboardHome` namespace (`messages/{en,hi,mr}/dashboardHome.json`, already registered in `request.ts`): `examMode.*`, `freeVsFull.*`, `plan.*`, `streakGoal.*`, `appCard.*`, `ticket.*`, `streakPill`. Existing keys reused: `target.goals.*` (goal titles/progress), `myCourses.buyFullCourse|renewCourse|priceNote`, `DailyTests.widget.*`. **Hindi and Marathi copy is written by me and needs native review** (D2). Numbers/dates through `Intl` with the locale.

## 9. Analytics
No new events. Kept: `Content Started` (`daily_test_widget`), `Purchase Intent Initiated` (`learn_dashboard`), `App Download Initiated`, `Cutoff Meter Action Clicked` (from the plan rows, `surface: learn_page`-style via the existing tracker; see §11 note), streak minute logging (`useStreakTracker`) untouched. `Content Started source: next_milestone` in `ResumeBar` is left (it is the existing, relied-on value).

## 10. Risks / open decisions (user can change)
- D1 Exam-mode content limited to real data (§6).
- D3 **Today's Plan depends on the Cutoff Meter capability** (flag OFF in production per memory) -> the widget is hidden for everybody until the flag is on. Alternative: fall back to resume-state + progress-summary.
- D4 Buy block moves out of the course card (also on desktop) into "Free vs Full".
- D5 Quick Revision, Today's Goals, Next Milestone, countdown no longer on Learn.
- D6 Streak: `current_streak` (BE `StreakService`, consecutive days) and the week ticks (days with >= 10 min) can disagree by design (e.g. 1 tick, streak 0 because the run was broken). Shown as the backend says; "N of 7 days" counts the ticks of the calendar week.
- Layout shift: widgets that depend on later data (plan, exam mode) render nothing until the data is there; they are below the fold on mobile except Exam mode (inside the first screen, depends only on the course list that already gates the card).
- Shared code: `MyCourseCard` gains an optional prop (default = old behaviour).

## 11. Test plan
`tsc` (per-file vs baseline), eslint on touched files, `check:colors`, Vitest for the Exam-mode rule (30 / 29 / 0 / past / Upcoming / null, IST boundary) — `lib/dashboard/examMode.test.ts`; Playwright at 390 and 1280, en/hi/mr; reference HTML rendered at the same widths for side-by-side; data / no data / data appears (route interception, flagged TEST ONLY); exam date 30/29/0/past by intercepting the course response; break-it pass (§8.1): dead taps, double tap, failing network, request counts, CLS, analytics, other callers of `MyCourseCard`.

## 12. Progress / completed changes
- 2026-12-02: built on branch phase-143-learn-design-11. New: features/learn/{ExamModeCard,FreeVsFullCard,TodaysPlanCard,useLearnCourse,useOpenGoal,styles}, lib/dashboard/examMode.ts (+ test). Re-skinned in place: DailyTestWidget (ticket), LearningStreak (+ weekOf.ts), app-download-widget, HomeGreeting. LearnPage = two columns. MyCourseCard got hideBuy; MyCoursesWrapTwo lost the mobile Buy widget and now passes trialStartedAt to the desktop card (it always showed "3 days left" on desktop before). CutoffMeterSurface gained learn_page. i18n: 60 keys x 3 languages in DashboardHome.
- Local dev server on 3020 returned 500 (Jest worker exceptions): stopped, .next/dev deleted, restarted with a 4 GB heap - environment only, no code change.

## 13. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-02 | Which design | Option 11 + Option 11 Desktop (user) |

## 14. Tests and verification
- [x] Vitest: examMode (30 hidden / 29 shown / 0 shown / past hidden / IST midnight edges / Upcoming / double-encoded) 14 tests, also under TZ=America/New_York; whole dashboard suite 144 passed.
- [x] tsc: no error in a touched file (92 pre-existing repo-wide errors unchanged); eslint on touched files: only pre-existing findings; check:colors green.
- [x] Browser (real backend, REET fixture session, 390 and 1280, en + mr): layout matches the reference; hi/mr no horizontal overflow; plan tabs switch; double tap on Start = one navigation; ONE cutoff-meter detail request and ONE shared progress-summary request.
- [x] Exam mode in the browser by replacing the cached course list (test only): 31 and 30 days hidden, 29 shown, 8 / 7 / 3 / 2 stages correct, exam day shown (EXAM DAY), yesterday hidden; the course card's own "N days to exam" line agreed in every case.
- [x] Data appears / disappears (cache replaced, test only): Today's Plan hides without goals and returns by itself; streak card + pill hide without streak data and return.
- [ ] **Not verified:** real phone; Slow-4G CLS numbers; Hindi by eye (screenshot taken, only Marathi inspected); a paid plan / no free credits / no level (setup-first) user; the cutoff_meter flag OFF path against a real flag-off backend; native review of hi/mr copy; analytics payload capture; Exam mode for a course whose meter is locked.

## 15. Polish pass (branch phase-143b-learn-design-polish, 2026-12-02)
Rule kept: product tokens and product icons only (the app icon stays the brand icon).
- Streak week row: two-letter labels (en Mo Tu We Th Fr Sa Su; hi/mr "सो मं बु गु शु श र") through one ICU key `DashboardHome.weekdayShort` (no product abbreviations existed to reuse). No overflow at 390px.
- "My Courses" heading above the card removed on Learn only: `MyCoursesWrapTwo` got optional `hideTitle` (default false); Learn passes it.
- Washed-out Continue / Buy buttons: not a styling bug. `MainButton showShimmer` sweeps a white shimmer over the button; the earlier capture caught it mid-sweep. Settled computed style: background rgb(0,131,255) (brand token), effective opacity 1, no gradient.
- Today's Plan secondary line: the row already shows chapter and section names (real). Minutes and a chapter number are NOT in the goals payload (`TodayGoalsService`: next_topic has topic/chapter/section names + ids; sectional has test_number/questions/section; full-length has test_number only; `est_time_min` exists only on the old plan actions) -> not shown.
- Left as is: Exam mode forecast / preview tabs / pace (not built by decision); heading and greeting sizes follow the product's fluid typography; reference radius 18px vs token-based 16px (rounded-2xl).
