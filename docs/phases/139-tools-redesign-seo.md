# Phase 139 — Tools pages: redesign and SEO

**Tickets:** (new, from user)
**Repos:** CM (apps/tools)
**Branch:** not created yet
**Created / start date:** 2026-11-30
**Status:** Blocked – Decision — design list written; no design or code yet.

## 1. Problem / objective
Make the tool pages simpler and clearer (in the style of the approved UPTET pages, phase 138) and improve search ranking.

## 2. Scope: designs and the pages they cover (English counts; hi and mr share the design)
| # | Design | URL | en pages |
|---|---|---|---|
| 1 | Resizer exam page | `/tools/resizer/{exam}` | 118 |
| 2 | Age limit exam page | `/tools/age-eligibility-calculator/{exam}` | 85 |
| 3 | Single-purpose tool | `/tools/resizer/{image-compressor, signature-compressor, 75-face-coverage, add-name-date}` | 4 |
| 4 | Resizer home | `/tools/resizer` | 1 |
| 5 | Resizer category | `/tools/resizer/{category}` | 8 |
| 6 | Age calculator home | `/tools/age-eligibility-calculator` | 1 |
| 7 | Age calculator all exams | `/tools/age-eligibility-calculator/all` | 1 |
| 8 | Tools home | `/tools` | 1 |
| 9 | Syllabus tracker | `/tools/syllabus-tracker` | 1 |

Total 220 English pages (658 sitemap URLs with hi and mr).

## 3. Findings (live check, 2026-11-30)
- GSC 27 Aug–27 Nov: TNPSC resizer 23,821 clicks / 902,025 impressions / position 6.7; age pages mostly position 8–10 (top one: MPSC, 28 clicks).
- Data to verify against official sources: UPTET age limit shown (max 35) vs notification copy with no upper limit; conducting body name; MPSC General max 32.
- Bugs: "Popular Calculators" section shows no cards; at 390px logo overlaps the language button; resizer upload box starts below the first screen.
- `/tools`: 97 words, title "Free Tools", no exam links; `/hi/tools` redirects to `/tools`.
- Generic FAQ answers on resizer pages; sitemaps have no lastmod.

## 4. Plan
- [ ] Design one at a time (ChatGPT mockup), user approves each.
- [ ] Fix wrong data and bugs first.
- [ ] Build after the user says so; roll the resizer template out on low-traffic exams first, TNPSC last.

### SEO rules for the build (designs alone do not improve ranking)
- Keep URLs; do not drop useful existing text (e.g. the resizer pages' "Official Requirements" photo/signature guidelines, not drawn in design 1).
- Titles/descriptions by search intent ("compressor", size + KB, "age limit"); FAQ and breadcrumb schema; all links in HTML.
- Verified data first. Roll out on low-traffic exams, compare 4–6 weeks of Search Console data, TNPSC last.

**App download banner (user, 2026-12-01):** keep the existing blue `AppDownloadWidget` on every page; ignore the white banner drawn in the mockups.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-11-30 | Pages to redesign | List requested (user) |
| 2026-11-30 | Start design | Yes; one design at a time, wait for approval before the next (user). Design 1 mockup uses HTET sample values from the live page (not officially verified), desktop + mobile. |

### Design files (`docs/toolsui/`)
| # | File | Status |
|---|---|---|
| 1 | `01-resizer-exam-page.png` | **Approved** (user, 2026-11-30). Mobile column stops after "How to resize" (FAQ, links, course button, footer not drawn). |
| 2 | `02-age-limit-exam-page.png` | **Approved** (user, 2026-11-30). Desktop and mobile complete; HTET sample values from the live page, not officially verified. |
| 3 | `03-single-tool-page.png` | **Approved** (user, 2026-11-30). At build: mobile numbers Upload 1, Configuration 2; width/height stay empty and optional. Sample: Add Name & Date. |
| 4 | `04-resizer-home.png` | **Approved** (user, 2026-11-30). At build: mobile Upload = 1; keep "Recently viewed" above search and the app banner before the footer (also on designs 1–3); no "Privacy Certified" badge. |
| 5 | `05-resizer-category.png` | **Approved** (user, 2026-11-30). At build use the real exam logos (mockup logos are wrong). |
| 6 | `06-age-calculator-home.png` | **Approved** (user, 2026-11-30). Left out "Why Aspirants Trust Us" and accuracy / "updated for 2026–2027" claims (data not verified). |
| 7 | `07-age-all-exams.png` | **Approved** (user, 2026-11-30). At build all 85 exam links must be in the HTML (a "Show all" button may only reveal them visually). Age values come from the live page, unverified. |
| 8 | `08-tools-home.png` | **Approved** (user, 2026-11-30). |
| 9 | `09-syllabus-tracker.png` | **Approved** (user, 2026-11-30). First to be built (user). Reuse existing cards, buttons, pills, badges; new component only if none fits. |

## 8. Tests and verification
- [ ] To be filled at build time.

## 10. Build: design 9, Syllabus Tracker (2026-11-30, branch `phase-139-syllabus-tracker`, uncommitted)
- Reused: `PageBreadcrumbs`, `Button` (state pills), `Card`, `FAQAccordion`, `MoreTools` (optional title/items), `AppDownloadWidget`, `Stepper`/`ExamLogo` (restyled), `SiteHeader` (new optional `layout="split"`). New: `SyllabusIntro` only.
- Differences from the mockup: exam search kept (removing it would drop a feature); existing how-it-works text and about paragraph kept.
- One `<h1>` (intro); tracker step headings are now `<h2>`. FAQ schema added.
- typecheck 0, tools tests 70/70, colours ok, build ok. Playwright pass: pending.

## 11. Tracker inner pages (user asked for a review, 2026-11-30)
Live check (desktop, 390px): paper/level picker and chapter tracker weak on mobile; duplicated title "HTET — Level 1 (PRT) — Level 1 (PRT)". Design A `docs/toolsui/10-tracker-level-picker.png` (paper/level picker): **approved** (user, 2026-11-30); at build use lighter headings and keep a small Log out link for signed-in users. Design B (chapter tracker): in progress.
- **Design B approved** (user, 2026-11-30): remove the Cards/List switch (one list), lighter headings. Build A + B after the first-screen build is finished.
- (earlier note) Design B `docs/toolsui/11-tracker-chapters.png` (chapter tracker): was waiting for user approval. Mockup text says "7 of 7" while two rows are unchecked (prompt error); at build counts come from the data.

## 12. Build and verification: designs 9, A and B (2026-11-30, uncommitted)
Supersedes the "Differences from the mockup" line in section 10 (user, same day): search box, about paragraph and Cards/List switch removed; how-it-works shortened; lighter type scale than the mockups; other sections hidden once an exam is chosen (`lib/syllabusFocus.ts`, still in the server HTML).
Fixed while testing: Back looping on deep links, re-choosing a tracked paper wiping its ticks, CTET Back from the tracker staying on the tracker, empty state chips, duplicate React key.
Passed (Playwright, en/hi/mr, 390 + 1366): wizard to tracker (CTET, HTET, REET), double taps, retry +1, tick persistence, cross-exam credit, add paper/level, menu keyboard, save states and load with the local test login, resizer/age pages same metrics as live, CLS under 0.1 (dev and exported build). typecheck, 70 tests, colour guard, build, seo:check pass. Lint not run (no ESLint config in apps/tools).
Not verified: real Android / iPhone, FB/IG in-app browser, screen reader, Cloudflare Pages deploy, production backend login or save, live analytics.

## 13. Release (2026-12-01, user: "live karo")
- Merged and pushed `4c32f6b`; Tools Pages deploy `https://5b790102.clearcut-tools.pages.dev` (rollback: `06ac9838`, commit `872c0ad`). First upload stalled overnight (PC asleep); second upload finished.
- Live, fresh browser, en 390 + 1366, hi and mr 390: picker -> HTET levels -> tracker, tick a chapter, reload keeps it; one h1, no horizontal overflow, no page errors; all 4 level rows on the first screen. Resizer, age and tools pages answer 200.
- Not verified live: login / Save for Future, tracked-list with saved account data, real phone, FB/IG browser.
