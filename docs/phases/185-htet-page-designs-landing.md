# Phase 185 — HTET page designs on landing (hub, PYQ list, paper, OTP screen, answer key, article)

**Tickets:** (new, from user)
**Repos:** CM (apps/landing)
**Branch:** `feat/htet-page-designs` — not committed, not pushed
**Created / start date:** 2026-12-26
**Status:** In Review — all 7 designs built on landing (noindex until the facts are verified); waiting for the user to look at them and say commit/merge.

## 1. Problem / objective
The user has a design file with 7 mobile/desktop mockups for HTET pages (`C:\Users\Admin\Downloads\Clear Cutoff page designs.html`, unpacked to the session scratchpad: plain HTML with inline styles, 390px wide, one desktop variant). Build them as real pages on `clearcutoff.in` (apps/landing), reusing existing components. Only build a new component when a full check shows none exists.

| # | Design | URL | Notes from the mockup |
|---|---|---|---|
| 1 | Exam hub | `/htet` | Title, key dates card, answer key CTA, 4 link cards, "Choose your level" (3 rows), latest articles, mock test banner |
| 2 | PYQ list by year | `/htet/previous-year-papers/level-3-pgt/2022` | Level pills + year pills, one row per subject with Paper / Key links |
| 3 | Paper page | `/htet/previous-year-papers/level-3-pgt/english/2024` | Info grid, 2 download buttons, "10 sample questions", answer key note, prev year / all years, mock test banner |
| 3b | OTP on download | (screen on download click) | Mobile field, "Send OTP on WhatsApp", "Send by SMS instead", "5 free downloads per number", Not now |
| 3d | Paper page desktop | same as 3 | 2fr / 1fr grid, max width 1280 |
| 4 | Info page | `/htet/answer-key` | Status box, download by level, dates, "how to check your score" steps, official site link |
| 5 | Article | `/htet/blog/{slug}` | Short answer, small facts grid, 2 headings, related links |

## 2. Scope
- **In (decided by the user 2026-12-26):** app = **landing**; content = **UI + static HTET data file now** (like `lib/data/htetInfo.ts`), real PDFs/questions are filled in later; OTP = **screen only**, the real gate (limit counter, WhatsApp/SMS OTP, backend) is a later phase.
- **Out:** OTP backend and the 5-downloads counter, real question-bank data, PDF files, blog (academy) app, dashboard.
- Existing `/htet/age-limit` and `/htet/cutoff-marks` stay as they are (they use `HtetInfoPage`).

## 3. Reuse check (DEVELOPMENT_RULES §0, §3), to be confirmed while building
The design draws its own header, buttons, pills, cards and breadcrumb with inline styles. Per the rules the design is adapted to the existing system, never copied pixel by pixel.

| Design piece | Use (exists) | New? |
|---|---|---|
| Logo + language header | landing `components/layout/headers/Header` + `FooterWrap` (as `HtetInfoPage`) | No |
| Breadcrumb "Home › HTET › …" | `@clearcut/ui/breadcrumbs` / `page-breadcrumbs` + JSON-LD BreadcrumbList (as `HtetInfoPage`) | No |
| Pill CTA (answer key, Download, Start mock test, Send OTP) | `@clearcut/ui/button` (`sx` pill, `fullWidth`) | No |
| Level / year pickers | `@clearcut/ui/chip` or `Button variant outlined/solid` (decide in step 1) | Check |
| Cards, key-date table, info grid, link cards | `@clearcut/ui/card`, `Text`, `<dl>` pattern from `HtetInfoPage` | No |
| Link list rows, article list | `@clearcut/ui/links-list` / `@clearcut/ui/link` | Check |
| Mock test banner (dark card) | `Card` + `Button`; check landing `CourseCTA`-style sections first | Check |
| OTP screen mobile field | `@clearcut/ui/main-input` + the shared `@clearcut/auth` `AuthModal` look (`auth-sheet-parts`), shell `@clearcut/ui/modals-bottom-sheet` | Check: WhatsApp / SMS choice is not in AuthModal; extend via optional prop, not a fork |
| Status / steps / FAQ blocks | `HtetInfoPage` sections | Extend, not copy |
| Colours / type | tokens only (`bg-brand`, `text-surface-gray-muted`, `heading-*`); design hex (`#0062d1`, `#172538`, `#f6f8fc`) mapped to tokens, no new literals | No |

## 4. Implementation plan
- [x] 1. Reuse audit per table above (Grep/Glob landing + `@clearcut/ui`); list each gap with the reason no existing component fits (user rule: "100% existing component nahi hai, tab hi naya").
- [x] 2. Data file `lib/data/htetPapers.ts` (levels, years, subjects, dates, answer-key status, article list) in en + hi, with `CHECKED_ON`-style dates; placeholders from the mockup stay clearly marked.
- [x] 3. Routes under `app/[locale]/htet/`: `page.tsx` (hub), `previous-year-papers/[level]/[year]`, `previous-year-papers/[level]/[subject]/[year]`, `answer-key`, `blog/[slug]`; metadata via `lib/seo/*`, canonical + hreflang, sitemap entries, `notFound()` on unknown params.
- [x] 4. Page components in `components/pages/htet/` (hub, paper list, paper, answer key, article) composed from the reused pieces.
- [x] 5. OTP screen UI (design 3b) reachable from the Download buttons; no network call, clear "coming soon" behaviour decided with the user.
- [x] 6. i18n: landing routes en/hi/mr, but copy exists for en + hi only; `pick()` serves English on `/mr`, hreflang lists en + hi, `/mr` canonicalizes to English.
- [~] 7. Verify (§8 + break-it pass, 390px and 1440px, en + hi), update DEVELOPMENT_RULES §3 if a new reusable component came out of it.

## 4. Progress / completed changes
2026-12-26, branch `feat/htet-page-designs` (uncommitted):
- Data: `lib/data/htetPapers.ts` (levels, years, sample subjects, key dates, sample questions, answer-key and article copy; `HTET_PAGES_PUBLISHED = false`).
- Components `components/pages/htet/`: `HtetShell` (Header + visible breadcrumb + JSON-LD + footer), `HtetBreadcrumbs` (client wrapper: shared `PageBreadcrumbs` needs the locale-aware `Link`, which cannot cross the server/client boundary), `HtetParts` (`FactRows`, `LinkCard`, `PillLink`, `MockTestBanner`, `PageIntro`, `SectionHeading`), `HtetHubPage`, `HtetPapersListPage`, `HtetPaperPage`, `HtetAnswerKeyPage`, `HtetArticlePage`, `HtetDownloadActions` (download buttons + OTP sheet), `htetPaperCopy.ts`, `formatHtetDate.ts`.
- Routes `app/[locale]/htet/`: `page.tsx`, `answer-key`, `blog/[slug]`, `previous-year-papers/[level]/[...parts]` (one catch-all: Next refuses `[year]` and `[subject]` at the same depth).
- `lib/seo/htet-pages.ts`: `htetPaperPageMetadata` (hreflang en + hi, `noindex` while unpublished).
- Reuse result: Header, FooterWrap, Section, Text, JsonLd, Link, `Button` (+`asChild`), `PageBreadcrumbs`, `MainInput`, `CustomModal`/`CustomBottomSheet`, `useIsMobile`, `normalizeIndianMobileInput` / `getPhoneValidationError` were all existing. New only: the five small page pieces above (used by 2+ pages, built from existing primitives, same card classes as `HtetInfoPage`).

### Design-parity pass (2026-12-26)
Rebuilt the shared parts to the mockups: page background token, 14px card radius, 44/48px tap targets, plain `Home › HTET` breadcrumb, Hindi/English toggle (`HtetLocaleToggle`), hub links as in the design (Application form and Syllabus point to `#levels` like the mockup, as no such pages exist), paper facts (Shift, Exam date), "10 sample questions" with show-more link, boxed options with green correct answer, amber key box, 2-column prev/all-years buttons, dark navy banner. Colours stay on tokens (primary buttons use the shared Button, so `--color-brand`, not the mockup's #0062d1).

### Consistency pass (2026-12-26)
- **Shared option card:** `packages/ui/src/option-card.tsx` (`@clearcut/ui/option-card`) lifted from the dashboard exam-report `OptionCard`; the dashboard `OptionCard` is now a thin wrapper (markdown, maths, image) around it. Its four colours are new tokens `--color-option-correct-*` / `--color-option-wrong-*` with the exact hex the dashboard hardcoded, so nothing changes there. Verified in the dashboard Question Tester (question 1).
- **Question block** on the paper page now mirrors the dashboard: `Text body-large` question, shared `OptionsGrid` (gap-3) of `OptionCard`s, soft blue explanation box.
- **Type:** raw `text-[13.5px]`-style sizes replaced with the design-system classes (`heading-large/xlarge/small`, `body-large/medium/small`); shell body is `body-medium`.
- **Radius:** cards 10px; the option cards inside them keep `Card`'s 6px default.
- **Sizes (user view):** main actions Button `lg` 44px; repeated pickers and Paper/Key `md` 36px; language toggle `sm` 32px; status badge shared `Chip md` 24px. The extra 48/52px overrides are gone.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-26 | Which app | Landing, clearcutoff.in (user) |
| 2026-12-26 | Content source | UI + static HTET data file now (user) |
| 2026-12-26 | OTP gate | Screens only now, gate later (user) |
| 2026-12-26 | Hindi button in the mockup header | Not built: landing's `Header` has no language switch anywhere (`LanguageSwitcher` is an empty stub); `/hi` URLs work (Claude, to confirm with user) |
| 2026-12-26 | Design file | `file://` is blocked in both browser tools; the nested bundle was unpacked with node and read as source (7 pages) |

## 6. Blockers / risks
- Mockup text is placeholder (`[Question text]`, `[reviewer]`, `[date]`, shift, set A to D): real HTET facts must be verified before publishing (see phase 138 on checking dates against the official site). Mockup dates (26/27 Dec 2026) are taken as given, unverified.
- `/htet/blog/{slug}` and `/htet/previous-year-papers/...` are new URL families on landing: check `proxy.ts`, sitemap tests (`sitemap.test.ts`) and the academy app's `/htet` routes for overlap.
- Landing build needs `CMS_URL`; no CMS use planned here.

## 7. Dependencies / packages added
None planned.

## 8. Tests and verification
- [x] Existing `/htet/age-limit` and `/htet/cutoff-marks` still 200, no robots change.
- [x] `tsc` (no HTET errors), `eslint` (0), `pnpm check:colors` clean, `vitest sitemap.test.ts` 8 passed.
- [x] Playwright (landing dev on :3010): 390px screenshots of hub, list, paper; 1536px paper; OTP sheet (bad number shows error, valid number shows "not open yet", 0 network requests, Not now closes); unknown level/year/subject/slug = 404; `/hi/*` and `/mr/htet` render; no horizontal overflow at 390px on 6 pages.
- [ ] **Not verified:** Hindi screenshots by eye (only overflow measured); answer key and article page by eye; the OTP sheet as a phone bottom sheet by eye; real HTET facts (dates, levels, subjects are mockup values); double tap on Download; Lighthouse/CLS; production build (`next build` needs CMS_URL).

## 9. Next steps
User looks at the pages; then commit, merge and flip `HTET_PAGES_PUBLISHED` only after the facts are verified (and add the pages to `sitemap.ts` at that time).
