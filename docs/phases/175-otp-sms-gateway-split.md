# Phase 175 - OTP SMS gateway split (Authkey / Fast2SMS)

**Tickets:** (new, from user / client request)
**Repos:** BE
**Branch:** `feat/otp-sms-gateway-split` (backend). Doc branch: `docs/phase-175-otp-sms-split` (this repo). Not pushed.
**Created / start date:** 2026-12-21
**Status:** In Review. Code and tests done and committed on the backend branch (not merged, not pushed). Fast2SMS Smart OTP template not set up yet, so the split stays at 100/0 until the env weights are changed.

---

## 1. Problem / objective
OTP SMS goes out through Authkey only. Fast2SMS is called only when Authkey fails. The client wants to compare which gateway is faster, so about half of the OTPs should go out through Fast2SMS and half through Authkey (50/50). Existing Authkey behaviour must not change, and the code should use dependency injection so a third gateway or another ratio is a config change, not a rewrite.

## 2. Scope
- **In:** an `OtpSmsGateway` interface, one class per gateway, a weighted router that picks the first gateway and keeps the other as backup, weights in config (env), the job using the router, the vendor name saved in `u_auth_otps.otp_vendor`, tests.
- **Also in (added 2026-12-21, user request):** a list of test numbers (first `7210708099`, `8011445680`) whose OTP SMS always goes Fast2SMS first, with an ON/OFF switch and the numbers editable in `/admin/settings`, audited like the other settings.
- **Out (not doing):**
  - WhatsApp OTP stays on Authkey, not part of the split.
  - Login link template (`sendLoginLinkTemplate`) and `WhatsAppController` keep calling `CommunicationService` directly.
  - No new delivery-time tracking in this phase (the vendor column is enough to compare, delivery reports come from each provider's dashboard).
  - No migration.

## 3. Implementation plan
- [x] Interface `App\Contracts\Sms\OtpSmsGateway` (`name()`, `sendOtp()` returning the same `sent / reason / provider_message_id` array the parser already gives)
- [x] `AuthkeySmsGateway` delegates to `CommunicationService::sendOtpSms()` (old code untouched, so the other callers keep working)
- [x] `Fast2SmsGateway` delegates to `Fast2SMSService::sendOTPWithResult()`
- [x] `OtpSmsRouter` gets the gateways and weights through the constructor, returns them in try-order (weighted pick first, the rest as backup). Random source is injectable for tests.
- [x] Config `services.otp_sms.weights`, env `OTP_SMS_AUTHKEY_WEIGHT` (default 100) and `OTP_SMS_FAST2SMS_WEIGHT` (default 0). Default is today's behaviour.
- [x] Container bindings in `AppServiceProvider`
- [x] `SendOtpNotificationJob` uses the router. Logs, retries (`tries = 3`), failure exception and `recordVendor()` keep working as before.
- [x] Tests: router weights and edge cases, job with fake gateways (first sends, first fails and backup sends, both fail), existing `GatewayResponseParserTest` still green
- [x] Admin test numbers: setting row `otp.sms.fast2sms_numbers` (migration `2026_12_21_100000_otp_sms_fast2sms_test_numbers_setting.php`, seeded OFF with the two numbers filled in, switched ON in /admin/settings), `OtpSmsTestNumbers`, `OtpSmsRouter::order($forceFirst)`, job uses it, `/admin/settings` section + `POST /admin/settings/otp-sms` (`SettingsController::updateOtpSms`, `SettingsAdminService::saveOtpSms`)
- [x] Docs: backend `CLAUDE.md` short section, env names

## 4. Progress / completed changes
- 2026-12-21: read the current flow. `SendOtpNotificationJob::handle()` calls Authkey SMS, then Authkey WhatsApp, then Fast2SMS only if the SMS failed. Fast2SMS today uses the old Quick route (message id `184179`) with `otp|otp` variables.
- 2026-12-21: backend branch `feat/otp-sms-gateway-split`: new `app/Contracts/Sms/OtpSmsGateway.php`, `app/Services/Communication/Gateways/{AuthkeySmsGateway,Fast2SmsGateway}.php`, `app/Services/Communication/OtpSmsRouter.php`; changed `app/Jobs/SendOtpNotificationJob.php`, `app/Providers/AppServiceProvider.php`, `config/services.php`, backend `CLAUDE.md`; tests `tests/Unit/OtpSmsRouterTest.php`, `tests/Feature/SendOtpNotificationJobTest.php`. `CommunicationService` and `Fast2SMSService` are untouched, so the WhatsApp controller, login link and resend code keep working.
- 2026-12-21: 19 tests pass (router, job, parser). Full suite: 78 failures, the same 78 on the branch base (BlogExam, EventTracking, SyllabusTracker, ToolSavedImages, TopicTrend and others), none touch OTP or auth.
- 2026-12-21: independent Opus review found no critical defects. Fixed from it: the final "not delivered" error keeps the backup gateway's reason (`backup_gateway`, `backup_reason`) and the old `authkey_reason` key; a gateway exception is passed to `report()` so the trace is not lost; `.env.example` has both weights; `Fast2SMSService::sendOTPWithResult()` now has a 10 s timeout like Authkey (before: Laravel's 30 s default). The timeout also applies to the old fallback path.
- 2026-12-21: test numbers feature built. Tests: `tests/Feature/AdminSettingsOtpSmsTest.php` (7, sqlite :memory:: list matching with +91 / 91 prefixes, OFF, broken setting never throws, login needed, save + audit, bad input), router and job tests extended (forced number goes Fast2SMS first, falls back to AuthKey). 75 passed, 6 skipped (old referral settings tests need MySQL), in the OTP, settings, admin panel and widget suites.
- Note: a pint run on whole folders reformatted unrelated files; those were restored with `git checkout`, only this task's files are changed.
- 2026-12-21: migration seeds the test numbers OFF; Fast2SMS message id moved from a hardcoded value to `config('services.fast2sms.otp_message_id')` (env `FAST2SMS_OTP_MESSAGE_ID`, default unchanged). 63 tests pass in the OTP, settings and admin panel files.

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-21 | Ratio | 50/50 target, set by env weights (client request, user) |
| 2026-12-21 | Resend: same gateway or random | Random on every send, so a user who did not get the first SMS can get the next one from the other gateway (proposed default, user did not object) |
| 2026-12-21 | WhatsApp OTP in the split | No, stays on Authkey (proposed default) |
| 2026-12-21 | Test numbers | `7210708099` and `8011445680` go Fast2SMS first; controlled from /admin/settings, no env, no deploy (user). Note the referral testers list has `7210708599`, a different number. |
| 2026-12-21 | Seed state of the test numbers | OFF (user): deploy changes nothing until an admin switches it ON |
| 2026-12-21 | Fast2SMS message id | Read from new env `FAST2SMS_OTP_MESSAGE_ID`, default `184179` (old hardcoded value). Not `FAST2SMS_API_MESSAGE`, which the code never read and may hold a stale value. |
| 2026-12-21 | Default weights on deploy | 100 / 0, so shipping the code changes nothing until the env is changed |

## 6. Blockers / risks
- Fast2SMS needs the DLT template (`1177179249351093805`, header `CCUTOF`, one variable `{#num#}` plus the Android auto-fill hash at the end) added to the Fast2SMS account, and a Smart OTP template created there. The current Fast2SMS call sends two variables (`otp|otp`) with the old message id. Do not raise the Fast2SMS weight until a real test SMS arrives with the exact DLT text.
- If Fast2SMS is the first pick and it fails, the backup is Authkey (and the other way round), so delivery is no worse than today. The cost is a possible second SMS if a gateway says "failed" but still delivers.
- The vendor column is written after sending. If it is not written, the comparison for that row is lost, nothing else breaks.
- Rollback: set `OTP_SMS_FAST2SMS_WEIGHT=0` (no deploy needed).

## 7. Dependencies / packages added
No packages. One migration (a row in `settings`, no schema change). One existing file changed outside the new classes: `Fast2SMSService` got `Http::timeout(10)`. New env vars: `OTP_SMS_AUTHKEY_WEIGHT`, `OTP_SMS_FAST2SMS_WEIGHT`, `FAST2SMS_OTP_MESSAGE_ID` (all optional, defaults keep today's behaviour).

## 8. Tests and verification
- [x] Baseline: the failing set on the branch base was compared with the branch (identical). The old job had no tests, so its behaviour is covered by the new job tests (first sends, backup on fail or throw, both fail throws).
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1): both weights 0, one weight 0, negative or text weights, gateway throws, both fail (job still throws and retries), resend, phone number formats, other callers of `CommunicationService` and `Fast2SMSService`
- [ ] **Not verified:** real SMS through Fast2SMS (needs the template), delivery speed comparison, queue worker on production
- [ ]

## 9. Next steps
1. Backend commit is done on the branch. Merge and push only after the user says so.
2. Add the DLT template `1177179249351093805` to Fast2SMS, put its message id in `FAST2SMS_OTP_MESSAGE_ID`, switch the test numbers ON in /admin/settings and send one real test OTP.
3. After the test passes, set both weights to 50 in the backend env and compare `otp_vendor` counts and provider delivery reports after a few days.
