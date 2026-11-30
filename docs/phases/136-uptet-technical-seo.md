# Phase 136 — UPTET technical SEO (internal links, canonicals, soft 404, -v1 noindex, sitemap lastmod) + UPTET blog enablement check

**Tickets:** (new, from owner via coordinator, 2026-11-30)
**Repos:** CM (apps/landing, apps/blog, apps/tools) · BE read only
**Branch:** `phase-136-uptet-technical-seo` (from `main` = `origin/main` c1471c0) — not committed, not pushed
**Created / start date:** 2026-11-30
**Status:** In Review — fixes 1–5 built and verified locally; `uptet` added to the blog allowlist later on 2026-11-30 at the user's direct request (§10), verified against the production API, **not committed, not deployed**. Do not deploy the blog before the backend fix and answer data in §10.

---

## 1. Problem / objective
UPTET applications close 23 December. Improve crawling, indexing and internal linking of the existing UPTET pages: course page `clearcutoff.in/exam/uptet-preparation`, the second course page `/teaching/uptet`, the Tools resizer `/tools/resizer/up-tet` and age calculator `/tools/age-eligibility-calculator/uptet`, and `academy.clearcutoff.in/uptet/blog`. Later the same day: put UPTET on the blog's allowlist and make its real question pages indexable.

## 2. Scope
- **In:** (1) links course ↔ resizer ↔ age calculator; (2) `/hi/teaching/uptet` canonical check; (3) soft 404 on `academy…/<anything>/blog`; (4) `*-v1` teaching slugs; (5) landing sitemap fake `lastmod`; (6) UPTET blog enablement + content QA + revalidate-webhook check.
- **Out:** resizer specs or any exam data, age-calculator values, course copy/titles/testimonials, AI-bot rules in robots.ts, the `/teaching/uptet` vs `/exam/uptet-preparation` canonical/redirect decision, the CC-159 teaching template for UPTET, backend, CMS, databases, commit/push/deploy.

## 3. Implementation plan
- [x] Baseline on the live site and the old code (status, canonical, robots, hreflang, sitemap, links) — §8.1
- [x] (1) Tools: course links in ONE config file; reuse `TeachingLinks` ("More for {Exam}") outside the template; landing: reuse the HtetInfoPage related-links list pattern, targets in ONE data file, copy in `messages/{en,hi,mr}.json`
- [x] (2) Verified — no change needed
- [x] (3) Blog exam blog routes: unknown exam → 404, zero posts → `noindex, follow`, CMS failure → 5xx (never a cached 404/noindex), breadcrumb never links a 404 hub
- [x] (4) `noindex, follow` + self-canonical, no hreflang, out of sitemap (one rule `isCourseVariantSlug`)
- [x] (5) Omit fake `lastmod`
- [x] (6) `uptet` in `ALLOWED_EXAMS` — added after the user's direct request (§10); data/backend blockers remain

## 4. Progress / completed changes (2026-11-30)
**(1) Internal links**
- `apps/tools/src/config/examCourseLinks.ts` (new) — `EXAM_COURSE_PATHS = { "up-tet": "/exam/uptet-preparation" }`, the only place Tools keeps the course URL (change it here when the /teaching vs /exam decision is made).
- `apps/tools/src/lib/examCrossLinks.ts` (+ `.test.ts`) — `coursePathFor`, `courseUrl` (locale prefix), `ageCalculatorCrossLinksFrom` (age slug "uptet" ↔ resizer slug "up-tet").
- `apps/tools/src/components/TeachingLinks.tsx` — optional `coursePath` (wins over the sheet's `teachingPageSlug`) and `resizerSlug`; link text for the course = new `teaching.links.coursePage` ("{Exam} preparation course", en/hi/mr in `lib/dictionary.ts`), resizer link text = the resizer page's own H1 (`spoke.h1`). Template exams render exactly as before.
- `ResizerSpokePage.tsx` — shows the block when `template || coursePath`; resizer pages `resizer/[slug]`, `hi/…`, `mr/…` compute the age-calculator slug for such exams too (mr had none before).
- `AgeEligibilityPage.tsx` + the three `age-eligibility-calculator/[examSlug]` pages — optional `crossLinks` → `TeachingLinks` (course + resizer) before the FAQ.
- `apps/landing/src/lib/data/examToolLinks.ts` (+ test) — exam code → Tools slugs (`uptet` → resizer `up-tet`, age `uptet`); `components/shared/ExamToolLinks.tsx` (server, plain `<a>`, same markup as HtetInfoPage's related list); `coursr-marketing-page.tsx` got an optional `moreLinks` slot (rendered after FeaturesSection inside the white column); `exam/[slug]/page.tsx` passes it. Copy: `messages/{en,hi,mr}.json` namespace `examToolLinks` (+ `en.d.json.ts`).
- HTET resizer and the teaching-exams category page already link the UPTET resizer (RelatedExams / CategoryPage, data-driven, live baseline) — no change. A course link from the HTET page is not supported by an existing data-driven component, so not added.

**(2) `/hi/teaching/uptet`** — no change. Live HTML (2026-11-30): self-canonical `https://clearcutoff.in/hi/teaching/uptet`, en/hi/mr/x-default hreflang, Hindi `<title>`/H1. Code: `teaching/[slug]/page.tsx` passes `locale` (translated page per DEVELOPMENT_RULES §10). The Search Console report is a stale crawl (the self-canonical rule shipped 2026-10-19).

**(3) Blog soft 404** — `lib/blog/exam-segment.ts` (+ test): a segment names an exam only if it equals its exam_id, exam_id without prefix, or short_name (the old "exam_id ends with segment" rule made `/tet/blog` render PSTET). `lib/api/exams.ts`: `resolveExamOrThrow` (throws on CMS failure), `resolveExam` keeps null-on-failure for the sitemaps. `lib/api/posts.ts`: optional `strict` (rethrow) on `getPostBySlug` / `getHindiPostSlugs` / `getPostsByExam`. `lib/blog/exam-blog-seo.ts` (+ test): `blogListingRobots(count)`, `examBlogBreadcrumbs(...)`. `[examName]/blog/page.tsx` and `[examName]/blog/[slug]/page.tsx` use them. `ALLOWED_EXAMS` unchanged.

**(4) `-v1`** — `lib/data/courses.ts` `isCourseVariantSlug()`; `teaching/[slug]/page.tsx` adds `robots: noindex, follow`, keeps the self-canonical, drops hreflang for variants; sitemap filters with the same function (the old hardcoded set is gone, same output).

**(5) lastmod** — `app/sitemap.ts`: no `SITE_LAST_UPDATED`, no 2024 dates; `lastModified` only for the HTET info pages (`CHECKED_ON`, the date shown on the page). The landing sitemap has no CMS-backed pages, so no `updatedAt` is available. Tests in `sitemap.test.ts`.

**(6)** `[examName]/page.tsx` `generateStaticParams` now derives from `ALLOWED_EXAMS` (same output today). Editing `ALLOWED_EXAMS` was refused by the permission system (the original brief said not to; the lift came through the coordinator, not the user).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-11-30 | `-v1`: noindex or cross canonical? | noindex, follow + self-canonical, no hreflang. Not both: noindex + canonical to another URL are contradicting signals; the variant is not a duplicate (fewer sections). (agent, per brief) |
| 2026-11-30 | Course link target in Tools | `/exam/uptet-preparation` (indexed) in `config/examCourseLinks.ts`; owner still to decide vs `/teaching/uptet` |
| 2026-11-30 | Enable UPTET in blog | Allowed by the user directly (code only). Deploy order / unanswered questions: open, see §10 |

## 6. Blockers / risks
**🛑 UPTET blog enablement — do not ship yet (content QA, 2026-11-30, all 3,835 UPTET questions read through the public API, 39 calls paced at ~27/min):**
- **Subjects/chapters are unreachable**: `GET /blog/exam-index?exam_name=uptet` returns `paper-1`/`paper-2` with **0 subjects** (`/blog/get-subject?exam_id=uptet&slug=paper-N` → `[]`). Cause (backend, read only): `BlogExamRepository::getSubject` matches `stage_id_b LIKE 'UPTET_L1%'`, but UPTET questions use `UPTET_P1`/`UPTET_P2` (CTET has a hardcoded branch). With `uptet` allowlisted, every subject and chapter page would 404 (navigation validation) and none would be in the sitemap; only hub, 2 level pages, year listings and year pages would exist. Fix = backend change (out of scope).
- **No correct answer: 810 / 3,835 questions (21.1%)** (corrected in §10; the earlier 1,135 also counted 325 answered Sanskrit-only questions, which the cards do render). All 810 are on year pages; 408 / 3,358 on chapter pages (12.2%); 47 of 120 chapters >20% (e.g. `textile-science-and-art` 8/8). The page shows "Correct Answer: Option -" and marks any pick as wrong. Examples: question ids 29004, 29005, 29006, 29008.
- No explanation in any language: 270. Fewer than 4 options: 1 (29007 — all four empty, tally-mark images missing). Duplicate/empty options: 2 (29959, 32602). Questions with no chapter (year pages only): 477; chapter slug null: 0. No section: 870. Odd `$` count (math may not render): 42 en (e.g. 29019, 29098). Code-block questions (wide `<code>` on phones): 6 en + 1 hi + 4 sa (e.g. 29119). en text containing Devanagari: 61 (likely Hindi-language section questions). Locale sets: en+hi 1,710, en only 840, hi only 780, Sanskrit only 505 (not rendered by the blog). Wrong exam/stage: 0. Year pages over the 500 cap: 0 (max 480, 2013 P1).
- Revalidate webhook: the backend sync derives exam codes from `exam_instance_id` ("UPTET_2019" → "uptet", `SyncQuestionsNewJob::examCode`) and posts them to the blog's `/api/revalidate`; the blog keeps only `ALLOWED_EXAMS`, so UPTET updates revalidate automatically once `uptet` is allowlisted. No code change needed.

Other risks: `/teaching/uptet` and `/exam/uptet-preparation` are still two course pages for one exam (owner decision). The blog post route still falls back to a slug-only lookup, so a post of exam A also renders under `/<exam B>/blog/<slug>` (pre-existing, not changed).

## 7. Dependencies / packages added
None. No env vars, no migrations.

## 8. Tests and verification
- [x] Baseline measured on the OLD code / live (see table)
- [x] Break-it pass (§8.1): unknown exam, fuzzy segment, post under fake exam, missing post, CMS unreachable (all 500, no 404/noindex), en/hi/mr at 390 px + 1440 px (landing), other exams (CTET/HTET) unchanged
- [ ] **Not verified:** production builds (tools static export, landing, blog); real phone; Search Console; mr screenshots (mr checked by curl + overflow script only for landing); blog ISR caching in production (dev has no ISR — relies on Next not caching a thrown render); the UPTET question pages themselves (allowlist edit refused, so they were never rendered)

| Item | Before (live) | After (dev) |
|---|---|---|
| `/foobarxyz/blog` | 200, self-canonical "Foobarxyz Blog" | 404 |
| `/tet/blog` | (rendered PSTET) | 404 |
| `/uptet/blog`, `/hi/uptet/blog` | 200, indexable, "No articles yet", crumb → `/uptet` (404) | 200, `noindex, follow`, crumb Home › "UPTET Blog", no `/uptet` link |
| `/ctet/blog` | 200, indexable, en/hi hreflang | unchanged; crumb still links `/ctet` |
| `/foobarxyz/blog/<real ctet slug>` | 404 (live) | 404 |
| CMS down (`/ctet/blog`, `/uptet/blog`, post) | 404 / empty 200 (would be cached) | 500 (not cached) |
| `/teaching/uptet-v1`, `/hi/…-v1`, `/teaching/htet-v1` | 200, indexable, self-canonical, hreflang | 200, `noindex, follow`, self-canonical, no hreflang |
| `/teaching/uptet`, `/hi/…`, `/mr/…`, `/teaching/htet`, `/exam/*-preparation` | self-canonical + en/hi/mr hreflang | unchanged |
| landing `sitemap.xml` | 25 URLs; 20× lastmod 2026-05-26, 3× 2024-01-01, 2× 2026-10-19 | same 25 URLs; only the 2 HTET pages have lastmod (2026-10-19); no `-v1` |
| `/exam/uptet-preparation` (en/hi/mr) | no Tools links | "More for UPTET": resizer + age calculator, locale-prefixed, in server HTML; no horizontal overflow at 390/1440 |
| `/exam/htet-preparation` | — | no block (no config) |

| Tools `/tools/{,hi/,mr/}resizer/up-tet` | no course / age links | "More for UPTET": `clearcutoff.in/{,hi/,mr/}exam/uptet-preparation` + `/{,hi/,mr/}tools/age-eligibility-calculator/uptet` |
| Tools `/tools/{,hi/,mr/}age-eligibility-calculator/uptet` | no links | course page + `/{,hi/,mr/}tools/resizer/up-tet` |
| Tools HTET resizer (en/hi/mr), HTET age calc, UP TGT resizer | — | unchanged (HTET keeps its template age link; UPTET resizer card via RelatedExams as before) |

Commands: `tsc --noEmit` blog 27 errors before = the same 27 after (all in untouched files/.next), landing 0/0, tools 0/0; vitest blog 248→256 pass (2 skipped, unchanged), landing 67→72, tools 64→70; eslint touched files: blog 0 errors (2 pre-existing unused-import warnings), landing 3→2 errors (pre-existing `any` in coursr-marketing-page; one removed), tools has no ESLint config; `pnpm check:colors` ✓ no new hardcoded colours. Playwright (analytics hosts blocked): landing `/exam/uptet-preparation` en/hi/mr and tools resizer/age pages en/hi at 390 and 1440 px — no horizontal overflow, links fully inside the viewport.

Proposed DEVELOPMENT_RULES §10 line (not added: that file has someone else's uncommitted edits): "Blog ISR routes that 404 or noindex on 'not found / empty' must use the throwing reads (`resolveExamOrThrow`, `strict: true`); a CMS blip must fail the render, never read as empty (phase 136). Cross links between an exam's course page and its Tools pages: Tools `config/examCourseLinks.ts`, landing `lib/data/examToolLinks.ts`."

## 9. Next steps / deploy
1. User: review the diff; decide `/exam/uptet-preparation` vs `/teaching/uptet` (Tools config one line).
2. Merge to `main` → landing auto-deploys (Coolify). Check live: `/teaching/uptet-v1` robots, `sitemap.xml` lastmod, `/exam/uptet-preparation` links.
3. Blog: manual Coolify redeploy (no auto-deploy). Check `/foobarxyz/blog` 404, `/uptet/blog` noindex.
4. Tools: `pnpm --filter tools build` (clears fetch cache) + manual wrangler deploy per `TOOLS_DEPLOY.md`.
5. UPTET blog enablement (separate go-ahead): fix backend `getSubject` for `_P<level>` stages, fill the missing answers in the sheet → sync; then add `uptet` to `ALLOWED_EXAMS`, deploy backend first, then blog; submit `academy.clearcutoff.in/sitemaps/uptet.xml` and `uptet-questions.xml` in Search Console.
6. Search Console: request re-indexing of `/hi/teaching/uptet` (stale canonical report).

## 10. UPTET allowlist (2026-11-30, second run, user's direct request)

**Code (apps/blog):** `lib/exams.ts` adds `uptet` (sitemaps, sitemap index, home card, search route, revalidate, uppercase redirect and `/question/*` redirects all derive from it; robots.ts needs no change). `lib/sitemap/exam-sitemap-entries.ts`: the blog listing is listed only when the exam has posts (a listing with no posts is `noindex` since fix 3; this also removes `/htet/blog`, 1 URL). Tests: two hard-coded allowlist expectations updated, one test added.

**Verified** (production `next build` + `next start` on this PC against the production API, read only): vitest 257 pass / 2 skipped (before: 256 / 2); `tsc` 26 errors before = same 26 after; ESLint 59 problems before and after; `check:colors` clean; build exit 0. All 261 URLs in `sitemaps/uptet.xml`: 200, self-canonical, none `noindex`.

| URL (academy) | Result with the current backend |
|---|---|
| `/`, `/uptet`, `/uptet/paper-1`, `/paper-2`, `/paper-N/year` (+ `/hi`) | 200; level pages have year links only, no subjects |
| `/uptet/paper-N/subject` | 200, `noindex, follow`, empty |
| `/uptet/paper-N/subject/<subject>` and every chapter page | 404 (nothing links to them) |
| `sitemaps/uptet.xml` | 261 URLs (10 hub, 156 en + 95 hi year pages) |
| `sitemaps/uptet-questions.xml` | 200 with **0 URLs** (Search Console reports an empty sitemap as an error) |
| `/question/<id>` of a UPTET question | **301** (permanent) to the level hub; was 404 |
| `/uptet/blog` | 200, `noindex, follow`, not in the sitemap |

Year pages with at least one unanswered question: **78 of 156 en, 61 of 95 hi**; entirely unanswered: 12 en, 11 hi. By paper/year (unanswered / questions): P1 2013 180/480; P2 2013 60/240, 2016 90/240, 2017 30/240, 2018 60/240, 2019 180/240, 2022 210/240; P1 2016–2022 0. Titles still say "with Answers".

**Backend fix needed** (not edited): `app/Repositories/Blog/BlogExamRepository::getSubject`, non-CTET branch, matches only `stage_id_b LIKE '<EXAM>_L<n>%'`; UPTET uses `UPTET_P<n>`. Match `_P<n>` as well (HTET stages are only `_L1..3`, so it is unaffected). Then let the 1 h caches expire or bump the question cache version, and `POST /api/revalidate {"exams":["uptet"]}` on the blog.

**Expected after that fix (computed from live data, not rendered):** 10 subject pages (239 en + 72 hi page URLs), 109 chapter pages (214 en + 110 hi URLs); `uptet.xml` about 576 URLs, `uptet-questions.xml` about 324. Unanswered: chapter pages 81/214 en, 81/110 hi; subject pages 60/239 en, 60/72 hi. 16 listed chapters have no questions (noindex); 11 chapters (170 questions) are in no subject's navigation, so with 477 chapterless questions 647 questions are on no chapter page. `UPTET_HIN`, `UPTET_ENG`, `UPTET_SANS` have no `e_sections` row. `/uptet/paper-1/subject/english` and `/paper-2/...` would show the same 723 questions, `hindi` the same 746 (two self-canonical copies each).

**Proposed, not implemented (needs a decision):** when a card has no correct option, show "answer not available yet" and do not mark the pick wrong (`question-card.tsx`, `question-interaction.tsx`, en/hi copy). It would change any exam with such rows (CTET/HTET not measured). `noindex` for those pages was rejected: it contradicts "all pages indexed".

### Search Console checklist (after deploy only; nothing was submitted)
Baseline 2026-11-30: every academy UPTET URL inspected is "unknown to Google"; `/exam/uptet-preparation` (en/hi/mr) and Tools resizer + age pages (en/hi/mr) "Submitted and indexed"; `/teaching/uptet` and `/hi/…` "Crawled - currently not indexed" (`/hi` crawled 10-01 with the old canonical); `/teaching/htet-v1` "Google chose different canonical" (`/teaching/uppgt`); `-v1` UPTET URLs unknown.
1. Before: backend fix + answers synced, then blog redeploy; landing merge; tools manual deploy.
2. Live check: `uptet-questions.xml` has URLs; `/uptet/paper-1/subject/mathematics` is 200; `/uptet/blog` and `/teaching/uptet-v1` are noindex.
3. Property `clearcutoff.in` (domain) > Sitemaps: submit/resubmit `https://academy.clearcutoff.in/sitemaps/index.xml`; add `https://academy.clearcutoff.in/sitemaps/uptet.xml` and `.../uptet-questions.xml` for per-file reporting; resubmit `https://clearcutoff.in/sitemap.xml` and check `https://clearcutoff.in/sitemap-tools.xml`. Each must read "Success".
4. URL Inspection > Test live URL > Request indexing (about 10 a day). Day 1, academy: `/uptet`, `/hi/uptet`, `/uptet/paper-1`, `/uptet/paper-2`, `/uptet/paper-1/year`, `/uptet/paper-2/year`, `/uptet/paper-1/year/uptet-2022`, `…-2019`, `…-2018`, `/uptet/paper-1/subject`.
5. Day 2: `clearcutoff.in` `/exam/uptet-preparation`, `/hi/teaching/uptet`, `/teaching/uptet`, `/tools/resizer/up-tet`, `/tools/age-eligibility-calculator/uptet`; academy `/uptet/paper-2/subject`, `/uptet/paper-1/subject/mathematics`, `/uptet/paper-1/subject/child-development-pedagogy`. Do not request pages that still lack answers, `/uptet/blog`, or `-v1` URLs.
6. Day 3, 7, 14: Indexing > Pages filtered by each sitemap; Performance filtered by page containing `uptet`.

**Not verified:** anything on a deployed server; the backend fix and every after-fix number; browser/390 px rendering and reveal behaviour (read from code and server HTML); real phone; Search Console sitemap submission state (not readable with the tools used); CTET/HTET unanswered counts.


## 11. Release (2026-11-30, user: ship what is done, hold the backend bug)
- Merged and pushed: `872c0ad` (SEO fixes `5d2fc20`). UPTET allow list is NOT in main; it is on `phase-136-uptet-allowlist` (pushed, held for the client).
- Before merge: tests pass blog / landing / tools; typecheck landing 0, tools 0, blog 26 (pre-existing); colours ok; landing and blog builds exit 0.
- Landing: Coolify deploy `qirxyaa3bcxheu9cqz5eokps` finished 13:59 UTC. Live: pages 200, `/teaching/uptet-v1` noindex, sitemap 25 URLs / 2 lastmod / no -v1. Tool links show on fresh requests; Cloudflare still served cached en/hi `/exam/uptet-preparation` (24 h max-age, needs purge or wait).
- Blog: NOT redeployed (manual, second Coolify; page would not render in the browser).
- Tools: NOT deployed. A build from main would also ship phase 127 (OTP before every HTET download, still "In Review") plus phase 132 / 134 shared changes. Waiting for the user's decision.
- **Tools deployed 2026-11-30** (user approved, OTP rule ON): Pages `https://06ac9838.clearcut-tools.pages.dev` from main `872c0ad` (previous production for rollback: `a38dc5eb`, commit `0a8b214`). Build: 658 sitemap URLs, production backend, no local hosts. Live: tool pages 200, UPTET resizer (en/hi) and age page carry the course link; 390 px, logged out: HTET en/hi Download opens the OTP dialog with 0 downloads, TNPSC downloads directly. No phone number submitted. Not tested live: real OTP send/verify, logged-in download, mr.
- Blog (second Coolify, webhook auto-deploy): the `872c0ad` webhook deploy FAILED at the 1 h limit while downloading a 228 MB base image layer (slow server download, not a code error). Manual redeploy started 2026-11-30 about 16:10 UTC; **result not confirmed yet** (live check: `academy…/foobarxyz/blog` must return 404).
- Cloudflare: the cached en/hi course pages refreshed by themselves; no purge needed.
- **Blog LIVE** (manual redeploy finished, confirmed 2026-11-30 about 17:15 UTC): `/tet/blog` and `/foobarxyz/blog` 404, `/uptet/blog` and `/htet/blog` noindex, `/ctet`, `/htet`, `/ctet/blog`, sitemaps 200, `/uptet` 404 (allow list held).
