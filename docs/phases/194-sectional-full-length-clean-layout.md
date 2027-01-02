# Phase 194 — Sectional and Full-length tabs get the clean Chapter Tests layout

**Tickets:** (new, from user)
**Repos:** CM (apps/dashboard)
**Branch:** `feat/chapter-tests-clean-layout` (same branch as phase 193, so both ship together) — not committed, not pushed
**Created / start date:** 2027-01-02
**Status:** Implemented on branch feat/chapter-tests-clean-layout. Decisions D1 to D3 approved. Later desktop iterations: flat client design, compact TestCard row, subject in URL, blue reduced. Not verified: hi/mr, locked/resume states, deep links, skeleton under throttling, phone after latest changes.

> Follows [phase 193](193-chapter-tests-clean-layout.md). Reuse what 193 built; nothing new unless nothing fits.

---

## 1. Problem / objective
Chapter Tests now has the clean layout (Up next card with ring, collapsible groups, tile grid, badges, phone version). The **Sectional** and **Full-length Papers** tabs still show the old layout (left panel, old row cards, old progress box on phones). The user wants them to look and behave the same.

## 2. Scope
- **In:** desktop and phone layout of `SectionalTest.tsx` and `FullTest.tsx`; sidebar hidden for these tabs like Chapter Tests; i18n (en/hi/mr) for any new text.
- **Out:** test data, endpoints, analytics events, paywall logic, Change Paper modal, the exam flow, the Index button's behaviour on phones.

## 3. What is different per tab (read from the code)

| | Chapter Tests (done) | Sectional | Full-length |
|---|---|---|---|
| Subject tabs | yes | **no** (all sections on one page) | no |
| Groups | chapter (per subject) | **section** | **none** (flat list) |
| Test time | constant 10 min | `total_time / 60` per test | constant 150 min, 150 questions |
| Up next | first unattempted mandatory test in the subject | first unattempted mandatory test in any section | first unattempted mandatory test |
| Ring | tests done / tests in subject | tests done / all tests | tests done / all tests (selected paper) |
| Paper switch | Change Paper bar | same | same |

## 4. Implementation plan
- [ ] 1. Make `ChapterUpNextCard`, the group list and the tile renderer generic enough for three tabs (props for title source, minutes per test, optional subject name). Keep the file names or move to a neutral `TestListLayout` only if the rename stays small.
- [ ] 2. **Sectional desktop:** Up next card, no subject tabs, one collapsible group per section (first unfinished open), tile grid, badges (Next / Must attempt / Extra practice), tile minutes from `total_time`.
- [ ] 3. **Sectional phone:** Up next card, sections fold with the chevron (first open), smooth open/close, old progress box hidden.
- [ ] 4. **Full-length desktop:** Up next card + one tile grid with the same badges (no groups, since the papers are not grouped). 150 questions, 150 min.
- [ ] 5. **Full-length phone:** Up next card above the existing list, old progress box hidden.
- [ ] 6. `TestSeriesShell`: hide the left sidebar for all three tabs on desktop (decision D1).
- [ ] 7. Verify (tsc, check:colors, Playwright 1440 / 1024 / 390, en + hi + mr), break-it pass, record "Not verified".

Reused as-is: `ChapterUpNextCard`, `ProgressRing`, `AnimatedCollapse`, `SectionHeaderCard` (phone), `TestCard layout="tile"` with `badge`, `highlight`, `tileBgClassName`, `StatusChip`, `ChangePaperButton`, `PaywallFloatingWidget`, `FreeCreditsSidebarCard`.

## 5. Decision log (answers needed before step 1)
| # | Question | Recommended |
|---|---|---|
| D1 | The left sidebar on desktop has the Index of sections for Sectional. Hide it like Chapter Tests? Groups are collapsible, so the Index matters less, but it goes away on desktop. | Hide it (same as Chapter Tests) |
| D2 | Full-length has no groups. One grid with badges, or two headed blocks "Must attempt" and "Extra practice"? | One grid with badges |
| D3 | Phone: keep the old row cards for tests (as on Chapter Tests) and only change the top card and folding? | Yes, same as Chapter Tests |

## 6. Blockers / risks
- ⚠️ `FullTest` and `SectionalTest` feed `useTestListDataStore` (recommended test, progress) that the sidebar and the phone bottom bar read. Hiding the sidebar must not stop that data from being set.
- ⚠️ Deep links (`?startTest=`, `?paper=`, `?section=`) from Today's goals live in these two files. Their effects stay untouched.
- ⚠️ The Index modal on phones reads `indexSections` from the same store; folding sections must not break its scroll-to-section (phase 193 note: it scrolls, the tests stay hidden until opened).
- Sentry issue BF ("Maximum update depth") is in the Chapter Tests paper/section effects; not touched here.

## 7. Dependencies / packages added
None.

## 8. Tests and verification
- [ ] Baseline of the old Sectional and Full-length pages (screenshots, request counts)
- [ ] tsc, check:colors
- [ ] Playwright 1440 / 1024 / 390, en / hi / mr
- [ ] Deep links still open the named test; locked test opens the paywall; resume works
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1)
- **Not verified:** (fill at the end)
