# Phase 179 — Admin switches for the algorithm features (no env edit, no redeploy)

**Tickets:** (new, from user)
**Repos:** BE (admin panel + the services that read the flags)
**Branch:** BE `feat/admin-feature-switches` (pushed, not merged) · this doc on `docs/phase-179-feature-switches`
**Created / start date:** 2026-12-25
**Status:** In Review. Built and tested on the BE branch (commit `a9c1546`, pushed, NOT merged to `main`, nothing deployed). The Features tab appears in the admin only after the merge and deploy, which need the user's explicit go-ahead.

---

## 1. Problem / objective
Five algorithm features can only be turned on or off by editing a Coolify env var and redeploying: Ratings (`RATINGS_ENABLED`), Today's plan (`TODAYS_PLAN_ENABLED`), Exam outcome (`EXAM_OUTCOME_ENABLED`), Next exam (`NEXT_EXAM_ENABLED`) and Question stats (`QUESTION_STATS_ENABLED`). While checking the live switches on 2026-12-25 the user could not see their state anywhere in the admin panel, and `TODAYS_PLAN_ENABLED` is not even set in Coolify (code default is OFF). Goal: control all five from `/admin/settings`, the same way Churn scoring and Personal reminders already work, with every change logged by name.

How the existing switches work (read from code on 2026-12-25): `App\Services\Signals\SignalService::enabled()` reads one row of the `settings` table (`App\Models\Setting`, key `churn.scoring_enabled`, value `'true'/'false'`) on every call, no cache. Only when the row is missing, or the table cannot be read, does it fall back to `config('churn.enabled')` (env, default off). The admin tab saves the row and writes an audit line shown under "Last changes". This phase copies that pattern.

## 2. Scope
- **In:** one new Settings tab "Features" with 5 ON/OFF switches; one small helper that every reader uses (setting row first, then config/env); the 6 services and 3 commands that read the flag today; audit lines in "Last changes"; tests.
- **Out (explicitly not doing):**
  - No new table, no new column, no migration (`settings` table already exists).
  - No change to what any feature does while it is ON or OFF.
  - `SHOW_STRENGTHS_CARD` (a dashboard env, different Coolify app) and the GrowthBook flags: not touched here.
  - No switch is turned ON or OFF by this work. Every feature keeps its current state at deploy.
  - Referral, Churn scoring, Personal reminders and OTP switches: already in Settings, unchanged.

## 3. Implementation plan
- [x] 1. Read every place the five flags are read and list them here. Known from a first search: services `RatingService`, `DecisionService`, `ReviewService`, `QuestionStatsService`, `ExamOutcomeService`, `NextExamRecommender`; commands `RatingsRun`, `PlanBuild`, `QuestionStatsRun`; the controllers and routes that answer 404 while OFF (`LearnController`, `ExamOutcomeController`, `NextExamController`, `routes/Apis/V2/data.php`); `config/ratings.php`, `plan.php`, `exam_outcome.php`, `next_exam.php`, `question_stats.php`. Confirm none is missed (also scheduled tasks in `routes/console.php`).
- [x] 2. One helper (e.g. `App\Support\FeatureSwitch::enabled('ratings')`): reads `settings.feature.<name>` each call; when the row is missing or unreadable, returns the existing `config('<name>.enabled')`. Same fallback rule as `SignalService::enabled()`.
- [x] 3. Replace the 9 direct `config(...enabled)` reads with the helper. No other behaviour change.
- [x] 4. Admin: add tab `features` to `SettingsController::TABS`, one form per switch (ON/OFF radio, "Why" field, Save) like `updateChurnScoring`. Service method in `SettingsAdminService` writes the row and the audit entry. Reuse the existing blade partial style and the "Last changes" log (no new log).
- [x] 5. Each switch shows its real current state, and a hint when the state comes from env because no row was saved yet ("Now: ON from env, never saved here").
- [x] 6. Tests (sqlite `:memory:` only, never the MySQL `clearcut`): row ON beats env OFF; row OFF beats env ON; no row uses env; unreadable table uses env; each endpoint answers 404 when OFF and 200 when ON; commands do nothing when OFF; a save writes one audit line; a non-admin cannot save.
- [~] 7. Break-it pass (DEVELOPMENT_RULES §8.1) not done in full; local check in the real admin page NOT done yet.
- [ ] 8. Deploy only on the user's explicit go-ahead (push to BE `main` auto-deploys). After deploy: open the Features tab and check that every switch shows the same state the feature had before (nothing flips by itself).

## 4. Progress / completed changes
- 2026-12-25: plan only. Read how the churn switch is built (see section 1). Production state seen the same day, read only: Churn scoring ON, Personal reminders ON (n8n `dry_run` false), `ratings-run`, `question-stats-run` and `signals-run` running daily; env keys for ratings, exam outcome, next exam and question stats exist (values not read), `TODAYS_PLAN_ENABLED` has no key.

- 2026-12-25 (BE, commit `a9c1546`, branch `feat/admin-feature-switches`): `app/Services/FeatureSwitch.php` (new: registry, `enabled($name)`, `saved($name)`), the six `enabled()` functions now call it (`RatingService`, `DecisionService`, `ReviewService`, `ExamOutcomeService`, `NextExamRecommender`, `QuestionStatsService`; every caller and the three commands already used those, so nothing else changed), `SettingsAdminService` (`features()`, `saveFeature()`, audit subject `feature.<name>`), `SettingsController` (tab `features`, `updateFeature`), `routes/admin.php` (one route `POST /admin/settings/features/{feature}`, only the 5 names are accepted), `resources/views/admin/settings/index.blade.php` (Features tab, one section per switch, "Last changes" text), `tests/Feature/AdminFeatureSwitchTest.php` (23 tests).
- Found while building: `ensureRows()` (called by the churn and reminders saves) inserts rows with value `false`. The new switches are NOT in it on purpose, otherwise saving another switch would turn these features OFF. Covered by a test.
- Step 1 finding: the only direct readers were the six `enabled()` functions; callers are the three commands, the scheduled tasks in `routes/console.php`, `LearnController`, `ExamOutcomeController`, `NextExamController`, `StudyPlanService`, `TopicGoalsService` and `QuestionQualityController`.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-25 | Control these flags from the admin Settings instead of env? | Yes (user: "env se nahi, setting se control karo") |
| 2026-12-25 | D1: which switches? | The five above (user: "karo phir", on my proposal) |
| 2026-12-25 | D2: what happens when no row is saved? | Falls back to the env/config value, so nothing changes at deploy (user: "karo phir", on my proposal) |
| 2026-12-25 | D3: should Question stats be switchable here? | Yes. OFF stops the nightly job and the answer-key flags in Content health from updating (user: "karo phir", on my proposal) |
| 2026-12-25 | One save URL per switch or one URL with a parameter? | One route rule, the switch name is in the path (`/settings/features/{feature}`), like the other switches have their own URL. Kept as built. |

## 6. Blockers / risks
- ⚠️ A wrong click in Settings is live at once for every user (same as the other switches). Mitigation: the "Why" field, the audit line, and a confirm checkbox like the other forms.
- ⚠️ Question stats and Ratings feed other screens (Content health, Learn card, study plan, next exam). Turning them OFF makes those show nothing; this is already true with env, only easier to do.
- Reading the setting on every call adds one small query per request on the 404-gated endpoints. If that matters, a 30 s cache can be added later; the churn switch reads without cache today.
- Env keys stay in Coolify. After this phase they only matter as the fallback; nobody has to delete them.

## 7. Dependencies / packages added
None. No migration, no new env var, no package.

## 8. Tests and verification
- [x] `php artisan test tests/Feature/AdminFeatureSwitchTest.php tests/Feature/AdminSettingsChurnScoringTest.php`: 32 passed (241 assertions). Related suites (ExamOutcome, NextExam, Plan, QuestionStats, Ratings, TopicGoals): 102 passed, 13 skipped, 1 failed. The failure is `PlanTest` "submit path ... 5 queries"; it also fails on `main` without this change (checked with the change stashed), so it is older. Pint clean.
- [ ] Baseline: list of current production states before deploy (so the after-deploy check has something to compare with)
- [ ] Break-it pass done (DEVELOPMENT_RULES §8.1): dead taps · retry = +1 request · double tap · network failures · en/hi/mr at 390px (admin is English only) · numbers vs DB · analytics · other callers of shared code · (backend) second user's token, duplicates, invalid input
- [ ] **Not verified:** the Features page in a real browser (local admin); one extra small settings query per call on the gated endpoints (speed not measured); the full break-it pass; production behaviour after deploy; the real values of the five env flags (the user can read them with `printenv | grep -E '^(RATINGS|TODAYS_PLAN|EXAM_OUTCOME|NEXT_EXAM|QUESTION_STATS)'` in the Coolify terminal).

## 9. Next steps
1. Open the Features tab in the real local admin and check the five sections, a save and "Last changes".
2. Merge to BE `main` and deploy only on the user's explicit go-ahead (push to `main` auto-deploys the backend).
3. After deploy: the Features tab must show for every feature the same state it had before (ratings and question stats ON, plan off, exam outcome and next exam as set in Coolify); nothing may flip by itself. Then the env keys only matter as a fallback.
