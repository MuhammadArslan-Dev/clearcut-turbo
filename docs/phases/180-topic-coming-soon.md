# Phase 180 — "Coming soon" card for a preparation section without content

**Tickets:** (new, from user)
**Repos:** CM (apps/dashboard)
**Branch:** `feat/topic-coming-soon` — not committed, not pushed
**Created / start date:** 2026-12-25
**Status:** In Review — built and checked in the browser (en/hi/mr, 390 and 1440); not committed

---

## 1. Problem / objective
`/preparation/<course>?section=139&chapter=127&topic=1234` stayed on a grey skeleton forever. Cause: `GET v2/preparation/get-section-chapters?section_id=139` answers `chapters: []`. `Sidebar.tsx` only calls `setChapters` when `syllabus.chapters.length > 0`, so the store never gets chapters, `selectedTopic` stays undefined, and `VideoWrapper` / `RelatedContentWrapper` / the sidebar list keep their loading skeleton. No topic request is ever sent because there is no topic. Wanted: a calm "Coming soon" card (client-approved design), no sidebar.

## 2. Scope
- **In:** detection of "section has no topic", the card, hiding the sidebar + topic controls in that state, en/hi/mr text.
- **Out:** a topic that exists but has no video/notes (unchanged), analytics event (no fitting existing event), backend.

## 3. Implementation plan
- [x] `hooks/useSectionNoContent.ts`: true only when the section's chapter query has resolved with no chapter holding a topic (same query key as the Sidebar, no extra request). Loading / error / unknown section = false, so a slow load keeps its skeleton.
- [x] `components/TopicComingSoon.tsx`: Card + outlined pill Button + inline SVG (brand tokens only).
- [x] Store: `hasNextSection` selector + `goToNextSection` action (same move as the "Next section" step of `goToNextTopic`, which needs a topic to start from).
- [x] `PreparationShell`: no Sidebar when empty; children keep ONE position in the tree (moving them remounted the page and looped); phone shows the Topbar inside the content layer.
- [x] `preparationPage`: renders the card (+ paper bottom bar); `BottomBar` / `BottomBarV2`: Previous / Test / Next hidden when empty.
- [x] i18n `TopicComingSoon` (en/hi/mr) in `messages/{en,hi,mr}.json`.

## 4. Progress / completed changes
2026-12-25: all of the above. Files: see plan.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-25 | What is "next topic" for a section with no topic? | The first screen of the next section of the paper (same as the Next control after the last topic). Button hidden on the last section. |

## 6. Blockers / risks
A next section can be empty too (the card shows again). Phone bottom bar is an empty white strip when there is no paper action.

## 7. Dependencies / packages added
None.

## 8. Tests and verification
- [x] Baseline on old code: skeleton for good, 1 `get-section-chapters` for 139 returning `chapters: []`.
- [x] Playwright: 1440 and 390, en/hi/mr; double tap on the button = 1 section move, 1 request; content URL unchanged (video + sidebar); bad section id keeps the old skeleton.
- [ ] **Not verified:** last section without next (button hidden) on real data, slow network, Save-Data, real phone.

## 9. Next steps
User review, then commit.
