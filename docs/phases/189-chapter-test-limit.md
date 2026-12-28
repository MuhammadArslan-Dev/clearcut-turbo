# Phase 189 — Chapter tests: admin-set limit per chapter

**Tickets:** (new, from user)
**Repos:** BE (admin panel + `SectionalTestService`)
**Branch:** backend `feat/chapter-test-limit` (not created yet)
**Created / start date:** 2026-12-28
**Status:** Built and tested 2026-12-28 on backend branch `feat/chapter-test-limit` (not committed, not deployed)

> Plan approved by the user 2026-12-28 with the proposed answers (one global limit, empty = no limit, 1 to 500, existing tests kept).

## 1. Problem / objective
`POST /api/v2/sectional-tests/generate/chapters` (`SectionalTestController::generateChapters` → `SectionalTestService::generateForChapters`) makes one test of 10 questions for every 10 questions in a chapter: `needed = floor(questions / 10)`. A chapter with 800 questions gets 80 tests. The admin must be able to set a maximum number of tests per chapter. A chapter with more questions than the limit allows stops at the limit; a chapter with fewer still gets only as many tests as it has questions for.

## 2. Facts found in the code
- `CHAPTER_QUESTIONS_PER_TEST = 10`, tests are rows in `mapping_sectional_tests` (`type = 'chapter'`, `entity_id`, `test_number`); the loop only ever adds tests above the highest existing `test_number`.
- `/admin/settings` (Laravel admin, `SettingsController` + `SettingsAdminService`) already holds app switches with tabs, a mandatory note per change and an audit history (`WidgetAudit`), stored in `app_settings` (`key`, JSON `value`). Existing numeric example: referral hold minutes.
- The `generate/chapters` route sits outside `auth:sanctum` today (the group is commented out). Not changed by this phase.

## 3. Decisions needed from the user
| Question | Proposed answer |
|---|---|
| One limit for all chapters, or per chapter? | One global number ("max tests per chapter") |
| When no limit is set | No limit, exactly today's behaviour (so nothing changes until the admin sets a number) |
| Chapters that already have more tests than the new limit | Left alone. Nothing is deleted or hidden; the generator only stops adding |
| Allowed range | 1 to 500 (blank or 0 means no limit) |

## 4. Implementation plan
- [ ] `app_settings` key `chapter_test_limit` (no migration needed, rows are created on first save; read with a safe default of "no limit").
- [ ] `SettingsAdminService`: `chapterTestLimit(): ?int` and `saveChapterTestLimit(?int, note, admin)` with validation and `WidgetAudit` history, same pattern as `saveHold`.
- [ ] `SettingsController` + route `POST /admin/settings/chapter-test-limit` (throttle `admin-widgets`) + a small card on a new or existing tab (tab "Tests"), reusing the existing form components, note and confirm box.
- [ ] `SectionalTestService::generateForChapters`: `needed = min(floor(questions / 10), limit)` when a limit is set; the loop and `existing` logic stay as they are. Response `details[]` gets `tests_limit` and `capped` so the admin can see which chapters hit the limit.
- [ ] Tests: no limit = old counts; limit 5 with 800 questions = 5; limit 5 with 30 questions = 3; existing 8 tests with limit 5 = no new, none deleted; rerun adds nothing; admin form validation (0, negative, text, missing note); history row written.
- [ ] Update `docs/DEVELOPMENT_RULES.md` if a new pattern appears.

## 5. Risks
- Raising the limit later and rerunning the endpoint adds the missing tests (intended). Lowering it never removes tests.
- Test numbers `1..N` stay contiguous, so "first 4 are mandatory" still holds.
- The endpoint is unauthenticated today; anyone who finds it can trigger generation. Separate fix, flagged only.

## 6. Verification
Pest tests on sqlite/MySQL as the existing admin-settings tests; one real run of the generator against the local `clearcut` DB inside a transaction; Playwright check of the admin card (390px and desktop, validation messages, history entry).
- Done: `ChapterTestLimit` (setting `tests.chapter_limit`), `SettingsAdminService::saveChapterTestLimit`, tab **Tests** in `/admin/settings` (route `POST /admin/settings/chapter-test-limit`, note + confirm + audit history), `generateForChapters` caps at the limit and reports `tests_limit` / `capped` per chapter.
- Tests: `tests/Feature/ChapterTestLimitTest.php` 11 pass (sqlite memory); the 5 existing admin settings test files still pass.
- **Not verified:** the admin card in a real browser (admin login needs the local admin password), a run against the real `clearcut` DB, production.
