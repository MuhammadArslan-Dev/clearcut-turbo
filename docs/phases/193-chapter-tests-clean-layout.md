# Phase 193 — Chapter Tests page: clean desktop layout

**Tickets:** (new, from client via user)
**Repos:** CM (apps/dashboard)
**Branch:** `feat/chapter-tests-clean-layout` — not committed, not pushed
**Created / start date:** 2027-01-02
**Status:** In Progress — final design approved (HSSC CET Group D Test Dashboard.png), built on the branch, Playwright check running; not committed

> No implementation before the user has reviewed this plan.

---

## 1. Problem / objective
The client finds the desktop page `/test-series/<course>?testType=chapter-tests` hard to read. The Learn page explains itself, this page does not. Problems on today's page (screenshot `.playwright-mcp/ts-chapter-current.png`):
- two dark blue pill bars (top nav and subject tabs) compete with each other;
- every card repeats "Must attempt" and "10 ques x 1 marks, 10 mins";
- every Start button is outlined, so nothing says which test to take next;
- the "5 Tests" pill looks like a button but is not one;
- flame emojis around "Next recommended";
- the left panel (Progress, Recommended Next, benefits, Index) is crowded.

Approved design (ChatGPT mockups made in one chat, user approved 2027-01-02): top bars stay exactly as they are; a full-width **Up next** card with a 0/11 ring; light subject tabs; each chapter group has one meta line and a progress bar; tests inside an open group are a **card grid, 3 per row on wide desktop, 2 per row on a smaller laptop (about 1024 px)**; only the recommended test has a filled Start button; the floating Current Paper bar stays.

## 2. Scope
- **In:** desktop (md and up) of the **Chapter Tests** tab only (`ChapterTest.tsx`), en/hi/mr text, the left panel for this tab.
- **Out:** Sectional and Full-length tabs (later, when the user says), the phone layout (stays as it is today), the top nav bars, the Change Paper modal, any backend or data change, analytics event names.

## 3. Implementation plan
Reuse first (DEVELOPMENT_RULES §3.3 ladder). Nothing new is created without the user's OK (D1).

| Need in design | Existing piece | Plan |
|---|---|---|
| Subject tabs, light underline | `ui/tabs/TabSwitch` already has `variant="underline"` and colour props; `SectionSwitchUI` wraps it with the dark bar (5 callers: ChapterTest, SectionsTab, AreaTab, ContentTabsBar, itself) | Step 2 of ladder: add an optional `appearance` prop to `SectionSwitchUI`, default = today's look, so the other 4 callers do not change. No new tab component. |
| Group header (title + meta line) | `SectionHeaderCard` puts the small text ABOVE the title and is a `div` with `onClick` (not keyboard reachable) | Not usable for this design (meta goes under the title) and not accessible as a toggle. Header written locally as `<h3><button aria-expanded>` in `ChapterTestDesktop.tsx`. |
| Progress bar in header | `ui/ProgressBar` (`color` / `backgroundColor` props, `showLabel`) | Reuse, pass token colours (`var(--color-brand)`, `var(--background-gray-subtle)`), no hex. |
| Test card in a grid | `TestCard` is a horizontal row with a 100 px actions column | Step 2 of ladder: add an optional `layout="tile"` to `TestCard` (default = row, so Sectional/Full/mobile stay byte-identical). Same props, same handlers, same analytics. |
| "Next" badge, done tick, Start / View report | `StatusChip`, `CircleTickIcon`, `CounterCard`, `@clearcut/ui/button`, `Text` | Reuse. Note `StatusChip tone="info"` is blue-600, not brand: override at the call site (§3.1 gotcha). |
| Up next card | `TopicListCard` + the Sidebar's `RecommendedNextSection` logic (resume vs start, `flow.push`, `pre-test-confirmation`) | Reuse the data and handlers from the store (`recommendedTests`, `progressData`); card shell from `Card` (`@clearcut/ui/card`). |
| 0/11 ring | `ui/ScoreRing` exists but is a score ring (percent, red/amber/green tiers: a ring at 0 would turn red). `AnimatedScoreRing` (practice), `ReportSummary`, `apps/tools` `ProgressRing` do not fit either. | **New `ui/ProgressRing.tsx`** (neutral brand colour, "x / y" centre), same SVG recipe as `ScoreRing`. |
| Collapse / expand a group | Nothing found (no Accordion / Collapsible in dashboard; Radix is not used here) | **Needs a small local toggle, D3.** Default: first group with a pending test open, the rest collapsed. |
| Left panel (Progress, Recommended Next, benefits, Index) | `layout/testSeries/Sidebar.tsx`, shared by all three tabs | Not rendered for the Chapter tab (`TestSeriesShell`: `testType` chapter-tests or absent); Sectional and Full keep it. **It also carried two live things that the design does not show, so they were moved, not dropped:** the free-credits card (`FreeCreditsSidebarCard`, new optional `divider` prop) sits in a card above "Up next" only for users in that treatment, and the paywall Unlock bar (`PaywallFloatingWidget`) sits under the chapter list. |

Steps:
- [x] 1. `TabSwitch` underline variant: its button mode has no indicator (the code is commented out), so the underline is a bottom border on the tab through the colour props. No change to `TabSwitch`.
- [x] 2. `SectionSwitchUI` optional `appearance="underline"`; `TestCard` optional `layout="tile"` (+ `badge`, `highlight`); `FreeCreditsSidebarCard` optional `divider`.
- [x] 3. New `ui/ProgressRing.tsx`, new `tests/ChapterTestDesktop.tsx` (Up next card, tabs, collapsible groups, tile grid `grid-cols-2 xl:grid-cols-3`).
- [x] 4. `ChapterTest.tsx` renders the desktop layout when not mobile (`useIsMobile`, one tree at a time, so the DOM never holds both); phones keep the old list. Query, store writes and effects untouched.
- [x] 5. `TestSeriesShell` hides the left panel for chapter-tests; `testListPage` widens the container to 1200 px and hides the "Based on latest pattern" banner on desktop for this tab.
- [x] 6. i18n: `testListContent.chapterPage.*` in en/hi/mr (appended, pre-existing keys asserted unchanged).
- [ ] 7. Verify (see §8).

## 4. Progress / completed changes
- 2027-01-02: branch created, existing code and components audited, this plan written.
- 2027-01-02: built. Files: `ui/ProgressRing.tsx` (new), `features/test-series/components/tests/ChapterTestDesktop.tsx` (new), `ChapterTest.tsx`, `cards/TestCard.tsx`, `ui/tabs/SectionSwitchUI.tsx`, `features/free-credits/FreeCreditsSidebarCard.tsx`, `layout/testSeries/TestSeriesShell.tsx`, `pages/testListPage.tsx`, `messages/{en,hi,mr}/testListContent.json`. `tsc` clean for these files, `check:colors` pass.
- Behaviour notes: ring and group counts are **tests attempted / tests in the subject (or chapter)**, optional tests included, so they match the cards on screen (mobile still counts chapters). "Up next" follows the selected subject and shows "all done" text when nothing is left. A finished tile shows score + View report only; re-attempt stays inside the attempt history sheet. "Up next" Start does not send `Test Card Clicked` (the old sidebar button never did).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2027-01-02 | Which design? | First design with red parts removed, top bars unchanged, test rows as cards 2 or 3 per row (user) |
| 2027-01-02 | Reuse existing components, new only after confirming none fits | User. Audit above; the two gaps are D2 and D3. |
| 2027-01-02 | "Change paper" link top right | Dropped, the floating Current Paper bar stays (user) |
| 2027-01-02 | Final design | `HSSC CET Group D Test Dashboard.png` (user). No page title, no "Why this test series" card, no Index button. |

**Open, need the user:**
- D1 to D3 were taken as approved when the user said "this design is final, build it" (same message). D4: Index button removed on desktop for this tab (it is not in the final design); phones keep it.
- 🛑 **D5** The design shows no Unlock bar and no free-credits card. Both are live (payments, CC-196), so they were kept, in a quiet place (see §3). Confirm or tell me to drop them.

## 6. Blockers / risks
- ⚠️ `Sidebar` and `TestSeriesShell` are shared by Sectional and Full-length; the hide must be conditional on `testType === "chapter-tests"` and desktop only.
- ⚠️ `ChapterTest` writes `recommendedTests` and `progressData` into `useTestListDataStore` for the sidebar and mobile `ProgressCard`; keep writing them (mobile and the other tabs still read them).
- ⚠️ `setIndexSections` effect drives the mobile Index button; leave it.
- ⚠️ `TestCard` card body click starts the test on mobile; the tile must keep the double-tap and locked/paywall paths (`unlock`, `openPaywall`, free-credit chip, `resumeUuid`).
- Known Sentry issue BF ("Maximum update depth", `setChapters`): do not touch the paper/section effects in `ChapterTest.tsx` (lines 102 to 162) while restyling.
- Colour guard: no new hex; `ChapterTest.tsx` and `TestCard.tsx` already contain `#0083ff` literals, do not add more and lower the baseline where a token fits.

## 7. Dependencies / packages added
None. No new env vars, no backend change.

## 8. Tests and verification
- [ ] Baseline measured on the OLD code (screenshot at 1440 and 1024, request count on load, dead taps on header / "N Tests" pill)
- [ ] `tsc --noEmit`, `pnpm check:colors`, vitest (eslint is broken on this machine, say so)
- [ ] Real browser (Playwright via a sonnet subagent): 1440 px 3 cards per row, 1024 px 2 per row, en + hi + mr, long Hindi names do not overflow
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1): double tap Start = one modal, locked test opens the paywall, resume shows Resume, network failure shows Retry, free-credit chip still shows, Sectional and Full-length tabs unchanged, mobile 390 px unchanged, paper switch does not loop
- [ ] Numbers vs DB: "x / y done", score "3 / 10" and the 0/11 ring against a real user's attempts
- 2027-01-02 Playwright (sonnet agent, screenshots `.playwright-mcp/p193-*.png`): 1440 = 3 per row, 1024 = 2 per row and no horizontal overflow, 6 subject tabs switch, groups open/close (double click consistent), Up next and Next tile open the same pre-test sheet, View report opens history, 1 list request on reload, no 4xx, no React/hydration console errors, Hindi texts fit, 390 px phone layout unchanged, Sectional tab still has the left panel. `tsc` clean for touched files, `check:colors` pass.
- Found and fixed: a subject with no tests said "finished every test" (now the Up next card is hidden there).
- [ ] **Not verified:** Marathi page in the browser; real phone; a fast tap right after a subject switch (list re-renders once, the agent saw one retry); full-length tab screenshot; whether the floating Current Paper bar covering a group header bothers users (same sticky behaviour as before); `/hi` Up next title mixes English chapter name with Hindi test name (names come from data); eslint (broken on this machine); commit/merge not done.

## 9. Next steps
Get D1 to D4 from the user, then steps 1 to 6.

## Follow-ups after the first review (2027-01-02)

Done on the same branch, all checked in the browser at 390 px and 1440 px:

- Desktop polish: flat grey tiles with a grey border (recommended tile keeps the 2px blue border), equal tile height, "Extra practice" chip in the same slot as "Next", group card radius 10px, ring 84px, subject name next to "Up next".
- Phone: same Up next + ring card (one shared `ChapterUpNextCard`, old progress box hidden on the chapter tab), underline subject tabs (a little taller), chapters fold with a chevron (first chapter of each subject open), smooth open/close (`ui/AnimatedCollapse`, same timing as the preparation sidebar, reduced-motion respected).
- Guidance: one hint line in the Up next card (`chapterPage.upNextHint`), a "Next" marker on the chapter header that holds the recommended test (also when folded), and tapping the text of the Up next card opens that chapter and scrolls to it. The Start button keeps starting the test.
- Copy cleanup: removed the middle dot from `chapterPage.groupMeta` (en/hi/mr).

Not verified: Hindi and Marathi wording of the hint on a real screen; a real phone; how the animation feels (only heights were sampled in dev mode); Index button jumping to a folded chapter (it scrolls, the tests stay hidden until opened).
