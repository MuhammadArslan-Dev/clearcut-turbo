# Phase 151 — Official exam website links + "not a government app" disclaimer (Google Play)

**Tickets:** (new, from user — Google Play rejection, policy "Misleading Claims")
**Repos:** CM (apps/dashboard) · BE
**Branch:** CM `phase-151-exam-official-links` (committed, not pushed) · BE `phase-151-exam-official-links` commit `7537d8e` (not pushed / not deployed)
**Created / start date:** 2026-12-03
**Status:** In Review — built and verified locally on both repos; needs BE deploy + exam sync, then dashboard merge/deploy and a new app review submission.

---

## 1. Problem / objective
Google Play rejected the ClearCutoff app (a WebView around the dashboard): it shows government exam information without (1) a clear, easy-to-see disclaimer that it is not a government app, and (2) links to the official source. Client's request: disclaimer on the **Profile** page; on the **Exams** tab a per-exam button that opens the exam's official website.

## 2. Scope
- **In:** BE field `exams.official_domain_link` (from BigQuery) in the exam APIs; dashboard "Official website" link on every Exams-tab card (My exams + Explore tickets); disclaimer card on Profile; one-line disclaimer at the end of the Exams tab; en/hi/mr.
- **Out:** BuySigleCourseModal / other screens; Learn tab cards; RN app code (the WebView already hands `_blank` to the OS browser via `onOpenWindow` → `Linking.openURL`); analytics (no existing event fits, and DEVELOPMENT_RULES forbids inventing one).

## 3. Implementation plan
- [x] BE: migration `2026_12_03_100000_add_official_domain_link_to_exams_table.php`; BigQuery exam sync stores a valid absolute http(s) URL else null; returned by `GET /api/blog/exam?status=active` (`data[].official_domain_link`), `GET /api/v2/get-my-active-courses` (`courses[].exam`, `active_course.exam`), `GET /api/v2/get-mycourses` (`data[].exam`).
- [x] CM: `Exam.official_domain_link?: string | null` (`src/types/Exam.ts`, also covers `ExamEnrollmentWithExam.exam`).
- [x] CM: `lib/dashboard/officialLink.ts` — accepts only absolute http(s) URLs (null/blank/relative/`javascript:` → null) + vitest.
- [x] CM: `exams-tab/OfficialSiteLink.tsx` — secondary text link "Official website ↗" (`target="_blank" rel="noopener noreferrer"`, aria label "… (opens outside the app)"); renders nothing without a valid link. Placed under the name line in `MyExamCard` (Continue button stays at the bottom via `mt-auto`) and `ExamTicket`.
- [x] CM: `profile/GovtDisclaimerCard.tsx` inside `SettingNav` right under the menu — the first screen of Profile on a phone and the always-visible left column on desktop. `SettingsSidebarWrapper` lost `md:overflow-hidden` so the column scrolls instead of clipping on short desktop windows.
- [x] CM: one-line disclaimer at the end of the Exams tab (`examType.disclaimerShort`).
- [x] i18n: `examType.officialWebsite|officialWebsiteAria|disclaimerShort` (messages/{en,hi,mr}/examType.json), `profileMenu.disclaimer.title|body` (messages/{en,hi,mr}.json). Existing namespaces, no `request.ts` change.

## 4. Progress / completed changes
- 2026-12-03 BE built on branch (commit 7537d8e).
- 2026-12-03 CM: `src/types/Exam.ts`, `src/lib/dashboard/officialLink.ts` (+ `.test.ts`), `src/components/features/exams-tab/{OfficialSiteLink,MyExamCard,ExamTicket,ExamsTab}.tsx`, `src/components/features/profile/GovtDisclaimerCard.tsx`, `src/components/features/navigation/setting-sidebar/{SettingNav,SettingsSidebarWrapper}.tsx`, messages en/hi/mr.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-03 | Where on Profile? | In the Profile menu card (SettingNav), so it is seen on the first Profile screen on phones without opening a sub-tab (agent, per client "on the Profile page") |
| 2026-12-03 | Analytics for the link tap? | None — no existing event fits (agent, DEVELOPMENT_RULES §2.5) |

## 6. Blockers / risks
- Production has no `official_domain_link` yet: until the BE is deployed **and** the exam sync is run, the dashboard shows the disclaimers but no links (renders nothing extra, verified).
- Google's reviewer decides; the disclaimer wording follows the policy text but approval is not guaranteed.

## 7. Dependencies / packages added
None in CM. BE: one migration (above).

## 8. Tests and verification
- `pnpm check:colors` ✓ (no new colours) · dashboard `tsc --noEmit` 92 errors = baseline, none in touched files · eslint on touched files: only 2 pre-existing `any` in `types/Exam.ts` (lines not touched) · vitest `officialLink.test.ts` 3/3.
- Playwright (Chromium, local dev server 3020 → local BE on the phase branch, real local user with 2 trial enrolments, temporary `pw-phase151` token deleted afterwards):
  - Exams tab en/hi/mr × 390/1280: 11 cards, 11 links, each `href` = the API value, `target=_blank`, `rel=noopener noreferrer`, no text overflow, no horizontal scroll, no page errors.
  - Click on CTET's link opens a new page at `https://ctet.nic.in/`; the Exams tab stays in place.
  - Null / invalid case (client response stubbed in the browser, no DB edit): REET `null` and HTET `javascript:alert(1)` → no link on either card, the rest unchanged.
  - Profile disclaimer fully inside the first viewport at 390×844 (y 588–708, above the bottom nav) and 1280×800 (y 390–538), en/hi/mr.
  - Screenshots: `.playwright-mcp/phase151-*.png`.
- [ ] Baseline: n/a (new UI; the old screens are the null case above)
- [x] Break-it pass: invalid schemes, null, overflow in hi/mr at 390, new-tab behaviour, other callers of `SettingsSidebarWrapper` (only SettingNav)
- [ ] **Not verified:** real RN app WebView handing the link to the phone browser; production data (field not deployed / synced yet); Google Play re-review outcome.

## 9. Next steps
1. Deploy BE branch (migration), then run `GET /api/v1/bigquery/syncExam` in production; spot-check `/api/blog/exam?status=active`.
2. Merge + deploy the dashboard branch (user go-ahead).
3. Check on a real Android phone in the app, then resubmit to Google Play.
