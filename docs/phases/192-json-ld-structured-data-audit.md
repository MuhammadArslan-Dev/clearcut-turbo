# Phase 192 — Structured data (JSON-LD) audit and fixes

**Tickets:** (new, from user)
**Repos:** CM (apps/landing, apps/blog, apps/tools, packages/ui)
**Branch:** `fix/json-ld-escape-category-courselist`
**Created / start date:** 2026-12-31
**Status:** Completed in code 2026-12-31 (steps 1 to 5), merged and pushed on the user's go-ahead; Rich Results Test after deploy still open

> Audit method: read the JSON-LD code in each app and compared it with Google Search Central pages (Article, Video, Breadcrumb, Course, Organization, Software app, general rules) read on 2026-12-30/31. Nothing was run in the Rich Results Test or Search Console yet. No code changed.

---

## 1. Problem / objective
We ship JSON-LD on landing, blog and tools, but nobody checked it field by field against what Google documents. Goal: find what is wrong or useless, fix the real defects, and add only the markup Google can use. No ranking promise: valid markup only makes a page eligible, it never guarantees a rich result.

## 2. Scope
- **In:** field-level fixes to existing JSON-LD; one escaping fix in blog; a Course list check; Organization consistency across apps; Rich Results Test on the fixed pages.
- **Out (not doing):** Education Q&A, QAPage, Discussion forum, Profile page (not valid for us, see rules below); inventing ratings or reviews; Video markup (no video pages found yet); dashboard (no JSON-LD there, logged-in app).

## 3. Audit result (what is on the site today)

| # | Where | Markup | Finding | Severity |
|---|---|---|---|---|
| 1 | blog `[examName]/blog/[slug]/page.tsx` | BlogPosting + BreadcrumbList | Written with raw `JSON.stringify` inside `dangerouslySetInnerHTML`, no escaping. A CMS title with `</script>` would break the page. The shared `JsonLd` (`packages/ui/src/json-ld.tsx`) already escapes `<`. Use it. | Important |
| 2 | landing `android-app`, `ios-app` | MobileApplication | `applicationCategory: "EducationApplication"`. Google's list has `EducationalApplication`. Wrong value is ignored. Tools app uses the right one. Confirm on Google's software-app page before changing. | Important |
| 3 | landing `android-app` | MobileApplication | Has price but no `aggregateRating` or `review`. Google needs one of them for the software-app result, so the page is not eligible. Do not invent a rating. Keep as is, or add real Play Store rating later. | Info |
| 4 | landing `teaching/page.tsx` | ItemList of Course | `description` equals `name` (weak, Google shows about 60 chars of it). `provider` has `sameAs` but no `url`. English list only (Google Course list is English only). Items are nested `item: Course`. Check the shape in the Rich Results Test. | Important |
| 5 | landing `exam/[slug]`, `lib/seo/course-schema.ts` | Course | Name, description, provider present, so the minimum is met. Two different Course entities per exam (`/exam/x` and `/teaching/x`). `offers` price "99" is hard coded. `keywords` is not a Google property (harmless). | Minor |
| 6 | landing home | EducationalOrganization, WebSite, FAQPage | Organization is good (name, url, logo, address, contactPoint, sameAs). `WebSite` + `SearchAction` gives no Google benefit now. `FAQPage` gives no rich result any more. Harmless but dead weight, and FAQ text must match the page. | Minor |
| 7 | blog post | BlogPosting | Has headline, image, both dates, author. Missing `author.url` (recommended). Publisher logo points at `siteConfig.ogImage` (a share image, not a logo). Author falls back to the organization name when no author. | Minor |
| 8 | blog question pages | BreadcrumbList only | Fine. Not Q&A markup, and that is correct. | OK |
| 9 | tools `src/lib/seo.ts` | WebApplication, Breadcrumb, FAQPage, CollectionPage | Careful code, no fake rating. Organization there has no `sameAs`, so it differs from landing's. | Minor |
| 10 | all apps | Organization | Three different Organization blocks (landing full, blog minimal, tools minimal). Same entity should look the same. | Minor |

Rules these findings rely on (Google docs, read this session): Article has no required property, all recommended (`author`, `author.name`, `author.url`, `datePublished`, `dateModified`, `headline`, `image`). Video requires `name`, `thumbnailUrl`, `uploadDate`. Breadcrumb needs at least 2 `ListItem`, each with `position` and `name`, `item` required except on the last. Organization has no required property. FAQ rich results stopped showing in May 2026. Education Q&A is for flashcard pages only.

## 4. Implementation plan
- [ ] 1. Blog: replace the two raw `<script>` tags with `JsonLd` from `@clearcut/ui/json-ld` (finding 1). Check other blog pages for the same pattern first (`grep dangerouslySetInnerHTML`).
- [ ] 2. Open Google's software-app page, confirm the allowed `applicationCategory` values, then fix `EducationApplication` on android + ios (finding 2).
- [ ] 3. Course list: real description per exam (not a copy of the name), add provider `url`, run the Rich Results Test on `/teaching`, adjust the item shape if the test says so (finding 4).
- [ ] 4. One shared Organization constant (new small module in `packages/ui` or `packages/utils`, same pattern as existing packages: subpath export, no barrel). Landing, blog and tools import it. `@id` on it so pages point at one entity (finding 10).
- [ ] 5. Blog: add `author.url` where the CMS has an author page, and use a real logo for the publisher (finding 7). Only if the data exists.
- [ ] 6. Decide on FAQPage / SearchAction (finding 6): keep (no harm) or remove. Needs a user decision.
- [ ] 7. Rich Results Test (URL mode, after deploy) on: home, `/teaching`, `/exam/htet-2026`, `/android-app`, one blog post, one tools page. Save results here.

## 4b. Progress
- 2026-12-31: steps 1-3 done (blog `JsonLd` escape on post + listing page, `EducationalApplication` on android/ios, Course list descriptions + provider url). Step 4 done: `packages/ui/src/organization-schema.ts` (`@id` https://clearcutoff.in/#organization), used by landing home, blog publisher, tools. Step 5: no author page data exists, so `author.url` skipped; publisher logo is now the real logo. Step 6: kept FAQPage and SearchAction (harmless). Typecheck clean on blog/landing/tools, check:colors ok, tools build ok, landing JSON-LD checked on a local dev server.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-31 | Keep or remove FAQPage and WebSite SearchAction (no Google benefit)? | Kept (no harm, user asked for one pass) |
| 2026-12-31 | Shared Organization module: which package? | `packages/ui` |

## 6. Blockers / risks
- Changing JSON-LD touches live landing and blog pages. A wrong shape can drop an existing valid result. Test each page before merge.
- Pushing `main` auto-deploys landing and dashboard. Tools needs the manual wrangler deploy.
- Course and software-app features can need a real rating or real prices on the page. Never add markup that is not visible on the page.
- Landing `/teaching` search target (`/teaching?q=`) was not checked.
- `docs/phases/README.md` tracker line not added: that file has the user's own uncommitted edits. Add the line when the user commits theirs.

## 7. Dependencies / packages added
None planned (one new module inside an existing package).

## 8. Tests and verification
- [ ] Baseline: save current JSON-LD of each page (curl + extract) before editing
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm check:colors`
- [ ] Rich Results Test and Schema validator on each changed page (en, one hi page)
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1): title with `</script>`, missing author, missing image, hi/mr pages, pages with no exam record
- [ ] **Not verified:** Course/Organization field detail on Google's own pages for "offers"; whether blog pages other than the post page use raw script tags; whether `/teaching?q=` exists; Search Console enhancement reports (user access only); any video pages; live Rich Results Test results.

## 9. Next steps
User reviews the table and answers the two decisions. Then implement steps 1 to 3 on a code branch (separate from this doc branch).
