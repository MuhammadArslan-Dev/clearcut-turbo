# Phase 163 — Referral system (link-only, ₹50 off for the friend, 1 free month for the referrer)

**Tickets:** CC-200 (referral feature; phase 162 "referral moments" builds on it)
**Repos:** BE · CM (apps/dashboard, apps/landing) · admin panel
**Branch:** `referral-system` in BE (from `main` @ 5347060) and CM (from `docs/algorithm-phases` @ cb5e55a) — not committed, not pushed
**Created / start date:** 2026-12-05
**Status:** In Progress — plan approved 2026-12-05; R1 + R2 committed + pushed (branch only); R1–R10 built and pushed (branch only, flag OFF); next: launch prep; Razorpay test-mode check for R4 still open

> Reference design: `clearcutoff-referral (1).html` (user's Downloads; 25 screens 1A–7A). The full approved design (audit, architecture, schema, API, abuse cases) is **Appendix A** below — it is the source of truth; §3 is the work list.

---

## 1. Problem / objective
The backend has a half-built, points-based referral system (50 % off + points → 15 days) that nobody can reach (the dashboard page is mock data, the nav item is commented out) and that carries live security bugs (IDOR in redeem, mass assignment in `/register`). The client wants the design in the reference file: an invite **link** only, the friend gets **₹50 off the first payment on any plan** (autopay first month ₹49), the referrer gets **30 free days** 48 h after the friend pays, max 3 per calendar month (extra saved), split across exams. Build it secure, idempotent and extensible.

## 2. Scope
- **In:** BE security fixes; schema rebuild (ledger + JSON meta); link attribution via landing `/r/<code>`; friend discount on one-time and autopay; reward with 48 h hold, cap, reversal; redeem API; dashboard referral page / progress / redeem / rules sheet; checkout strip; share (WhatsApp, Web Share, copy, OG poster); asks (Learn banner, payment success, meter zone); admin view.
- **Out:** points system (deleted); "referral moments" scoring (phase 162); new prices; RN native share bridge (only checked, fallback used).

## 3. Implementation plan
- [x] **R1 Security fixes (BE)** — S1 old `POST /v2/referral/redeem` retired (410, IDOR), S2 `/register` builds the user from phone + name only, `referral_code`/`referred_by` out of `$fillable`, `/register` on `throttle:otp` (it sends an SMS). S8 (raw `/points-log`, `/redemptions`) moves to R2, where the points endpoints are deleted
- [x] **R2 Schema + core (BE)** — points system dropped; `u_referrals` rebuilt; `referral_rewards`, `referral_redemptions`; settings program (JSON in `metadata`); `ReferralService` rewrite (codes, signup linking, ledger read model); `RewardScheduler` (lazy hold + IST monthly cap + expiry)
- [x] **R3 Attribution (BE + landing)** — `/r/[code]` page, `GET /v2/referral/public/{code}`, code persisted first-touch and sent with login + Truecaller initiate, new-user-only linking (OTP and Truecaller)
- [x] **R4 Friend discount (BE + dashboard)** — one-time price − ₹50; autopay = ₹(plan − 50) upfront addon + `start_at` +1 period (D2), first-period access from the existing mandate step; `GET /v2/referral/checkout-offer`; checkout strip + `PlanCard` `discountTag`. ⚠️ Razorpay **test-mode UPI** proof still required before merge
- [x] **R5 Reward engine (BE)** — reward on the friend's first captured payment (one-time activation, autopay upfront, autopay first charge; idempotent), same-payer hash check, reversal on refund / dispute / autopay cancel inside the hold, flag after the hold, repeat-offender pause
- [x] **R6 Referrer APIs (BE)** — `summary`, `friends`, `redeem-options`, `redeem` (idempotency key, reward row locks, `EnrollmentAccessService::extendRows`)
- [x] **R7 Dashboard UI** — referral page (2A, 7A), rules sheet (2D), progress (3A/3B/6A/6B), redeem (4A–4D), Profile menu entry; en/hi/mr
- [x] **R8 Share** — OG poster image on `/r/<code>`, Web Share with the poster file, WhatsApp, copy; RN WebView checked (no change needed). Hindi poster line waits for a Devanagari font file (approval)
- [x] **R9 Asks** — Learn banner (1A, × = 7-day snooze), payment success (1B), meter zone-up (1C); Learn asks max one day per week; no summary fetch while the program is off (24 h)
- [x] **R10 Admin** — `/admin/referrals` (filters, search, detail), manual reverse of an unused reward, mark review flags reviewed, referral facts on the user page; every write audited in `u_events`

## 4. Progress / completed changes
- 2026-12-05: audit + proposal; decisions D1–D9 taken (§5); Razorpay dashboard checked read-only (Appendix A §11a D2); branches created; this file written.
- 2026-12-05 R1 (BE, branch `referral-system`, uncommitted):
  - `app/Models/User.php` — `referral_code`, `referred_by` removed from `$fillable`
  - `app/Services/ReferralService.php` — sets both with `forceFill()->save()`
  - `app/Http/Controllers/API/V1/Auth/AuthController.php` `register()` — `User::create(['phone', 'full_name'])` instead of `request()->all()` (status, is_verified, metadata, source, password, referral fields were all settable by any caller); name trimmed to 100 chars, default `User`
  - `routes/Apis/V1/authapi.php` — `/register` gets `throttle:otp` (3/min per phone, 15/min per IP), same as `/login`
  - `app/Http/Controllers/API/V2/ReferralController.php` `redeem()` — 410 `referral_redeem_retired`, old body removed (Pint also normalised the file's style)
  - `tests/Feature/ReferralSecurityR1Test.php` — 6 tests
- 2026-12-05 prod check (user ran the read-only SQL): u_referrals 0, user_point_logs 0, user_points 0, point_redemptions 0, users.referral_code 0, users.referred_by 0, referral enrollments 0 → nothing to migrate or keep.
- 2026-12-05 R2 (BE, uncommitted):
  - migrations `2026_12_05_120000_drop_points_system` (down recreates the 3 tables empty), `..120100_rebuild_u_referrals_table` (refuses to run if the table has rows; clears users.referral_code / referred_by), `..120200_create_referral_rewards_and_redemptions_tables`, `..120300_referral_program_settings` (deletes old points settings; `referral.is_active` = **false**; offer JSON in the `metadata` column of `referral.program.default`, because `settings.value` is varchar(255))
  - `app/Enums/ReferralStatus.php` (joined/paid/credited/cancelled/rejected), `app/Enums/ReferralRewardStatus.php` (stored: pending/used/reversed/expired)
  - models: `UReferral` (rewritten, HasUuid, enum + meta casts), new `ReferralReward`, `ReferralRedemption`; deleted `UserPoint`, `UserPointLog`, `PointRedemption`, `PointsService`, `database/seeders/ReferralSettingsSeeder.php`
  - `app/Services/Referral/ReferralProgram.php` (settings reader, defaults = approved design), `ReferralCodeGenerator.php` (6 chars, no 0/O/1/I/L, `normalize()`), `RewardScheduler.php` (pure: in_hold / available / saved / used / reversed / expired; used rewards keep their month)
  - `app/Services/ReferralService.php` rewritten: `ensureReferralCode` (unique key + retry, fills only an empty code), `handleRegistration` (flag-gated, normalized code, self ignored, first link wins via unique `referred_id`), `rewardsWithState`, `statsFor`, `maskedName`; `pendingDiscountFor` = 0 and `completeReferral` = no-op until R4 / R5 (signatures kept for PaymentController / PaymentService)
  - `ReferralController`: `/info` + `/history` via ApiResponse, masked names, uuids; `/points-log` + `/redemptions` routes removed
  - tests: `tests/Unit/ReferralLedgerRulesTest.php` (9), `tests/Feature/ReferralLedgerR2Test.php` (10); `AttributionRuleV2Test` updated to the new columns
- 2026-12-05 R1+R2 committed and pushed on both `referral-system` branches (BE `d8cb844`).
- 2026-12-05 R3:
  - BE `ReferralController::publicLookup` + `routes/Apis/V2/referral-public.php` (`GET /api/v2/referral/public/{code}`, `[A-Za-z0-9]{1,20}`, limiter `referral-lookup` 60/min per IP in `RouteServiceProvider`): `{valid:false}` for unknown code / program OFF; else `{valid, code, referrer_first_name (first word only, null for "User"), friend_discount_rupees}` — no id, surname or phone
  - BE Truecaller: `truecallerInitiate` caches the normalized `referral_code` with the nonce; `truecallerLogin` and `truecallerIosVerify` pass it to `UserService::loginByPhone(..., $referralCode)`, which links ONLY a user it just created, before `AttributionService::record` (so the signup is classified `referral`); failures logged, never block login. OTP `login()` already linked new users.
  - CM `packages/auth/src/referral.ts` (new export `@clearcut/auth/referral`): `normalizeReferralCode`, `rememberReferralCode` (first touch; localStorage `cc_ref_code` + 30-day cookie `cc_ref` on `.clearcutoff.in`), `getReferralCode`, `withReferral`; `api.ts` spreads `withReferral()` into `loginUser`, `loginUser2`, `truecallerInitiate` (additive: no stored code = byte-identical body)
  - CM landing `src/app/[locale]/r/[code]/page.tsx` (`dynamicParams = true` — the root layout sets false), `src/lib/api/referral.ts` (server lookup, `revalidate: 600` per code; backend down → page still stores the code without a name), `src/components/pages/referral/RememberReferralCode.tsx`; invalid / junk code or program OFF → 307 to home; `noindex, nofollow`; CTA → `/start` (locale-aware `Link`)
  - CM landing messages: namespace `referralInvite` appended to en/hi/mr (existing keys byte-identical); `messages/en.d.json.ts` regenerated by next dev
  - Design deviation (5A): no phone field on the invite page — the CTA opens the existing `/start` login (one login form to maintain); no price row (prices differ per exam/plan, so only "₹50 off any plan" is shown)
  - Local `clearcut`: the 4 R2 migrations were run (tables were empty); referral codes created for users 1 and 2 for the browser test; `referral.is_active` set back to `false` after the test
- 2026-12-05 R3 committed + pushed (BE `bae09bb`, CM `69ab781`).
- 2026-12-05 R4 (uncommitted at time of writing):
  - BE `ReferralService`: `friendOfferFor(User)` (program ON, referral `joined`, never paid = no success transaction and no subscription ever charged), `discountedPrice()` (flat, result must stay ≥ ₹1 — the ₹1 test plans keep their price), `hasEverPaid()`
  - BE `V2/PaymentController::createPayment`: offer → amount = config list price − discount (server sets it; the browser's amount is only compared); `priceMismatch(..., $expectedOverride)` compares against the referral price; `transactions.metadata.referral = {referral_uuid, discount_rupees, list_price}` (replaces the unused `referral_discount_pct`)
  - BE `SubscriptionController::create` + `SubscriptionService::createSubscription(..., $referralOffer)`: Razorpay payload gets `addons` [₹(plan − discount)] and `start_at` = now + plan period, `notes.referral_uuid`; local `subscriptions.metadata.referral = {referral_uuid, discount_rupees, upfront_paise, start_at}`; an open `created` mandate whose offer differs is cancelled and replaced (same rule as a plan switch). No offer = payload byte-identical to before
  - BE `SubscriptionService::recordReferralUpfront()` from `RazorpayWebhookController` `payment.captured` with a `subscription_id` (was always skipped): only for a subscription created with the offer and exactly the upfront amount; idempotent on the payment id (same guard as `handleRenewalSuccess`, whichever webhook comes first records it); no access change (the mandate step already gives the first period) and `paid_count` untouched, so the first plan charge starts its period from now. Payment Completed analytics sent there; `SubscriptionWebhookService::onCharged` reports the first plan charge as a renewal when the upfront was recorded. `MetaPurchaseService::forSubscription` uses the upfront amount
  - BE `GET /v2/referral/checkout-offer` → `{applied, referrer_first_name, discount_rupees}` (display only)
  - CM dashboard: `lib/api/referral.ts`, `hooks/payment/useReferralCheckoutOffer.ts` (react-query, 5 min stale; the global post-payment invalidation refreshes it), `lib/payment/referralPrice.ts` (`applyReferralDiscount`, same rule as the backend), `components/features/payment/ReferralInviteStrip.tsx`, `PlanCard` optional `discountTag` (omitted = unchanged); `payment/initiated/page.tsx`: the page-local `getPriceForVariant` wraps the shared list price with the discount (one place for display, the one-time amount sent, button text and analytics prices), struck list price + "−₹50" on each card, autopay line "First month ₹49, then ₹99/month · Autopay", strip above the plans; `PaymentDesignNew` (phase 140 arm) gets an optional `referral` prop with the same behaviour; copy `payment.referral.*` appended to `messages/{en,hi,mr}/payment.json`
  - Not changed: MainPaywall / PreparationPaywall / other price displays still show list prices (the server still charges the referral price if the user pays from there); `getPlanAnalytics` plan ids keep the list price
- 2026-12-05 R4 committed + pushed (BE `6bd4b49`, CM `e7a5989`).
- 2026-12-05 R5 (BE):
  - `ReferralService::recordFriendPayment(friendId, paymentId, paidAt)`: only a referral in `joined` (row lock) → `paid` + `qualifying_payment_id` (unique) + reward `pending`, `hold_until = paid_at + hold_hours`, `expires_at = hold_until + saved_expiry_months`; program OFF → `rejected:program_off`; referrer paused → `rejected:referrer_paused`; never throws (logged + reported), so a payment is never broken by it
  - called from `PaymentService::activateEnrollment` (replaces the old points `completeReferral`), `SubscriptionService::recordReferralUpfront` and `handleRenewalSuccess` on the first charge (no-op when the upfront already qualified)
  - `checkPayer(paymentId, entity)`: HMAC-SHA256 (app key) of UPI id / payer phone (last 10) / email (Razorpay `void@` placeholder ignored) / card id, stored in `u_referrals.meta.payer_hashes`; rejected `same_payer` (reward reversed) when it matches the referrer's phone, a payer hash in the referrer's last 50 successful payments, or another paid/credited friend of the same referrer. Runs from the webhooks (one-time `payment.captured` + QR keep working; the one-time activation also stores `payer_hashes` in the transaction metadata), the upfront and the first charge
  - `reverseForPayment(paymentId, reason)`: inside the hold → reward `reversed` + referral `cancelled`; after the hold → reward kept, `meta.review[]` flag (no clawback, D4). Hooked into `RefundService::refund` and new webhook branch for `refund.processed`, `payment.dispute.created`, `payment.dispute.lost` (`refund.failed`, dispute won/closed ignored)
  - `onSubscriptionCancelled(subscription)`: from `SubscriptionWebhookService::onCancelled` (not the silent fallback cancel); reverses only inside the hold and only when the qualifying payment belongs to that subscription
  - `referrerPaused()`: ≥ `pause_after_reversals` (2) rewards reversed for refund / dispute / same payer within `pause_window_days` (90), derived from the ledger
  - `/v2/referral/history`: status `credited` derived once the hold passed (no cron); adds `reward_state`, `reward_hold_until`, `reward_available_from`
  - test `tests/Feature/ReferralRewardR5Test.php` (14)
  - ⚠️ Razorpay dashboard → Webhooks must have `refund.processed`, `payment.dispute.created`, `payment.dispute.lost` enabled (not checked; refunds made through our own RefundService work without it)
- 2026-12-05 R5 committed + pushed (BE `c07253f`).
- 2026-12-05 R6 (BE):
  - `GET /v2/referral/summary`: `is_active`, `referral_code`, `link` (`config('services.referral.link_base')`, env `REFERRAL_LINK_BASE`, default `https://clearcutoff.in/r/`), `user_type` (`sub` live autopay / `one` paid access / `free`), `offer` (discount, reward days, hold, cap, expiry), `stats` (joined, paid, earned, ready, in hold, saved, used), `in_hold[]` (masked friend name + hold end, for the countdown), `saved[]` (available_from), `cap` (this IST month: used / limit)
  - `GET /v2/referral/friends?page=&per_page=` (5–50, default 20): masked names, derived `credited`, reward state / hold end / available_from; `/history` kept (first 200)
  - `GET /v2/referral/redeem-options`: `available_months`, `days_per_month`, `courses[]` (`course_id` = enrollment uuid of the course's first row, exam name / short name / logo, status, valid_till, `mode` `extend` (paid access running → from its end date) or `activate` (trial / ended → from now)), `hidden[]` (live autopay, reason `autopay` — design "you already pay for it"); never exposes group_code
  - `POST /v2/referral/redeem` `{allocations: [{course_id, months}], idempotency_key}` (throttle 20/min): same key → the same redemption (`replayed: true`), a simultaneous same-key insert caught on the unique key; locks the user's pending rewards, recomputes the ready ones (hold + monthly cap) inside the lock, uses the ones that expire first; errors `invalid_input` / `nothing_chosen` / `not_enough_months` (+ `available_months`) / `autopay_course` (422) / `course_not_found` (404, also for another user's course); writes access with `EnrollmentAccessService::extendRows` (every level row of the course, status `active`, never shortens a date), months back to back; rewards → `used` with `available_from`, `redemption_id`, `meta.course_id`; redemption `applied` with per-course from / till
  - `app/Services/Referral/ReferralRedeemService.php`, `RedeemException.php`; the R1 "retired" 410 is replaced by this endpoint (the old numeric-id body now gets 422 `invalid_input`)
  - Design deviation (4A "use on any exam"): months go only on exams already in the user's course list (trial / ended / one-time). A new exam is added first through the existing add-exam flow (it needs the level picker); then its months can be redeemed. Autopay courses are hidden, as in the design
  - Note: a course activated by referral months is `status=active` with no payment; `AccessReconciler` reports such rows as "active with no payment evidence" (report only)
- 2026-12-05 R6 committed + pushed (BE `32642f4`).
- 2026-12-05 R7 (CM dashboard):
  - routes `dashboard/referral` (rewritten), `dashboard/referral/progress`, `dashboard/referral/redeem`; the old mock `ReferralWrap` / `ReferralTable` deleted
  - `features/referral/`: `ReferralHome` (hero with you get / friend gets by user type, link card, 3 steps, progress mini with "Use", rules button; desktop 2 columns with a sticky invite card), `ReferralProgress` (4 stats, ready card → redeem, in-hold card with live countdown + "Why 48 hours?", cap card when this month's limit is reached and months are saved, paginated friends list with masked names, status pill / countdown / WhatsApp "Remind" for joined-not-paid, empty state 3B), `ReferralRedeem` (have N months with slots, per-course stepper with live "till" date, hidden autopay note, unlock → confirm sheet with dates / left after / "your autopay plan not changed" for subscribers → success list with Start (preparation link) + saved line; no months / no courses states; error messages per error_code; one idempotency key per confirm, kept for a network retry), `ReferralLayout`, `InvitePanel`, `RulesSheet`, `HoldCountdown`, `ReferralStates` (skeleton; error with cancel-then-refetch Retry), `hooks/useReferral.ts`
  - `lib/api/referral.ts` (summary, friends, redeem options, redeem + the R4 checkout offer), `lib/referral/share.ts`
  - Profile menu: "Refer & earn" (`action: "link"`), Profile stays highlighted on `/dashboard/referral*` (`activePrefixes`)
  - analytics: `Referral Link Shared` (`share_method` whatsapp / share_sheet / copy / remind, `place`, `user_type`), `Referral Months Redeemed` (`months`, `courses`, `months_left`) — new, because no existing event covers sharing an invite or using its reward
  - copy: new namespace file `messages/{en,hi,mr}/referral.json` (`Referral`, registered in `src/i18n/request.ts`), `profileMenu.referEarn` in the base files
  - D9: no new colours — hero `--color-brand-dark`, cards / pills from brand, success, warning, danger, highlight-yellow, whatsapp tokens
  - Not built (design): poster image in the share sheet (R8), phone dock on the progress page is the same share bar as the main page
- 2026-12-05 R7 committed + pushed (CM `0d255f9`).
- 2026-12-05 R8:
  - CM landing `src/app/[locale]/r/[code]/opengraph-image.tsx` (1200×630, `revalidate` 1 day): brand gradient, "Clear Cutoff", "<Name> invited you", "₹50 OFF" (amount from the program), "on your first payment · any plan", exam chips, footer "Invited by <Name>" + link; unknown code → generic poster with just `clearcutoff.in`. Next adds it as `og:image` of `/r/<code>` automatically. English only: next/og bundles Geist (Latin + ₹ — checked with fontTools) and no Devanagari font
  - CM landing `next.config.ts`: `Access-Control-Allow-Origin: *` on `/:locale(hi|mr)?/r/:code/opengraph-image` (public image; the dashboard fetches it cross-origin)
  - CM dashboard `lib/referral/share.ts`: `loadInvitePoster(link)` (fetch `<link>/opengraph-image` with CORS → File), `shareInvite(text, url, poster)` shares `{files:[poster], text}` when `navigator.canShare({files})`, else `{text, url}`, else copy; `InvitePanel` pre-loads the poster once (only where `navigator.canShare` exists) so `share()` still runs inside the tap; desktop invite card shows a poster preview with a one-line note (hidden if the image fails to load); copy `posterNote` en/hi/mr
  - RN app (read only): `AppWebView` hands `target=_blank` links to `Linking.openURL` (`onOpenWindow`), so "Invite on WhatsApp" opens WhatsApp from inside the app; Android WebView has no Web Share API, so Share copies the message there. No RN change
  - Found while testing (not referral code): local `ENROLLMENT_SOURCE` / `ENROLLMENT_WRITE_SOURCE` = `new`, so the R7 restore of the fixture user (legacy table only) had left `u_enrollments` with the redeemed month; fixed with `EnrollmentSyncService::syncKey` (legacy wins) — both stores now trial / no date, user type `free`. The redeem itself wrote both stores correctly
  - Pre-existing, flagged: `app/[locale]/faq/opengraph-image.tsx` renders Hindi text on `/hi/faq` with the same Latin-only font, so its Hindi OG title is very likely empty boxes
- 2026-12-05 R8 committed + pushed (CM `e161d11`).
- 2026-12-05 R9 (CM dashboard):
  - `components/features/referral/ReferralAsk.tsx` (`place="learn" | "payment"`): brand-soft card (D9), gift / people icon, title by user type (payment: the "another exam" line), sub line with discount + days, "How it works" → `/dashboard/referral`, compact WhatsApp + Share (poster only loaded on `pointerdown` — no image download on every Learn visit); × only on Learn
  - `lib/referral/askState.ts` (per user, localStorage `cc-referral-ask-v1:<uuid>`): Learn ask shows on a day, stays for 24 h, then rests until 7 days pass; × hides 7 days; payment success always shows and counts as the week's ask; program off → no summary fetch for 24 h; `noteZoneUp()` / `recentZoneUp()` (3 days) switch the Learn ask to "Study with a friend" (1C)
  - `lib/analytics/cutoffMeter.ts`: the existing zone-change tracking calls `noteZoneUp()` when the zone goes up (no new event)
  - placed in `LearnPage.tsx` under Today's Free Test in both layouts (Option 12: own `order-2` wrapper, `empty:hidden`; design #11: right column) and in `payment/success/page.tsx` under the unlocked card (only when not activation-pending)
  - `useReferralSummary({ enabled })`; `Referral Link Shared.place` gains `learn_banner` / `payment_success` / `meter_zone` (same event); copy `Referral.ask.*` en/hi/mr
  - Note: with the program OFF a user's first Learn visit of the day still calls `/summary` once, which creates that user's invite code (one UPDATE per user, ever); codes are needed at launch anyway
- 2026-12-05 R9 committed + pushed (CM `b620f5c`).
- 2026-12-05 R10 (BE admin panel):
  - `app/Services/Admin/ReferralAdminService.php`: `list(filter, q)` (all / joined / in hold / credited — derived / cancelled / rejected / needs review; search by name, phone, invite code, Razorpay payment id; LIKE wildcards escaped), `summary()` (counts per filter, months used, program ON/OFF), `reverse()` (row locks; only a reward that is not used / not already reversed; reward `reversed` with `meta.reversed_reason=admin`, admin id + note; referral `cancelled`, `reject_reason=admin`; `u_events` `admin_referral_reversed` with before / after, admin, ip, on the referrer), `markReviewed()` (only an open review flag; `u_events` `admin_referral_reviewed`), `forUser()` (invited by, friends, paid, months in hold / ready or saved / used / reversed)
  - `app/Http/Controllers/Admin/ReferralController.php` + `routes/admin.php` (`admin.referrals.index|show|reverse|reviewed`, writes on `throttle:admin-widgets`); note required (3–300), reverse needs the confirm box; refusals redirect to the referral page with the message
  - views `resources/views/admin/referrals/{index,show}.blade.php` (same cards / table / stack-on-phone markup as Users), "Referrals" in the admin nav, "Invited by" + "Referrals" rows on `admin/users/show`
  - admin layout: on phones the section nav is now its own horizontally scrollable row (adding the 6th link pushed every admin page 86 px wider than a 375 px screen); desktop sidebar unchanged
  - `public/admin-assets/admin.css` rebuilt (`npm run build:admin`)
  - `tests/Feature/AdminPanelTest.php`: its hand-built sqlite schema gains `u_referrals` + `referral_rewards` (the user page now reads them)
  - A used month is NOT reversed here: the page says to end that course's access on the user page (existing CourseAccess flow)

### Analytics (approved 2026-12-06)

Names and properties approved by the user; implemented on branches `referral-analytics` (FE + BE). Existing events get properties; only two new (server) events.

**A. New properties on EXISTING events**
1. `Signed Up` (backend, `AuthController::login` new-user branch + Truecaller `UserService::loginByPhone`): `referred` (bool: true only when this signup got linked to a valid invite code; false otherwise), `referral_code` (string, inviter's code, only when referred), `referrer_id` (string, inviter uuid, only when referred). User property `referred_by` = inviter uuid (only when referred; Signed Up is sent once per user). Sent after `handleRegistration`, from its result: a self-invite / invalid code / existing user = `referred: false` (an existing user gets no Signed Up at all).
2. `Payment Initiated`, `Checkout Opened`, `Payment Outcome` (dashboard): `is_referred` (bool: this user is getting the friend discount on this checkout), `referral_discount` (number, ₹ off, e.g. 50 or 137 for testers; 0 when none). In `PayContext`; set on `payment/initiated` (one-time through `useRazorpayPayment`, autopay through `payFunnelProps`, the one-time fallback through `useAutopayFallback`) and on every other `useRazorpayPayment` caller (paywalls / modals): those work it out from their list price and the invite offer already in the query cache (no request added) — false / 0 without a cached offer. Also kept with the saved payment attempt, so the return-check Payment Outcome carries them. `payFunnelProps` is shared, so `Continue Free Clicked` on that page carries them too.
3. `Payment Completed` (backend): `is_referred` (bool: this payment is the invited friend's first paid referral payment that counted for the referral, i.e. it created the reward), `referral_discount` (number ₹ off on that payment, 0 if none), `referrer_id` (inviter uuid, only when is_referred). Renewals: `is_referred: false`.
4. `[Amplitude] Page Viewed` (no code event): links into Refer & earn carry `?from=`: Learn banner → `/dashboard/referral?from=learn_banner`; Profile Refer & earn row → `?from=profile`; payment-success referral card link → `?from=payment_success`. The referral pages ignore the param.
5. `Referral Link Shared`: unchanged.
6. `Referral Months Redeemed`: + `new_exam_names` (string[] of exam short names started with free months, [] when none). Existing props kept.

**B. Two new backend events (sent to the REFERRER's uuid, after the DB transaction commits)**
7. `Referral Reward Earned` — the invited friend's first payment created the referrer's reward (`recordFriendPayment`), once per reward (only a `joined` referral reaches it under the row lock; insert id `referral_reward_earned:<reward uuid>`): `friend_id` (friend uuid), `reward_days` (e.g. 30), `hold_minutes` (the hold used for this reward), `available_at` (ISO 8601), `saved_for_next_month` (bool: monthly cap reached so it is saved), `billing_type` (`auto_renew` | `one_time`, the friend's plan).
8. `Referral Reward Reversed` — a reward was cancelled: `friend_id`, `reason` (`refund` | `dispute` | `autopay_cancelled` | `admin`), `reward_days`, `after_hold` (bool: the reversal came after the hold ended, so the month was NOT removed and the case was only flagged for admin review). From the webhook refund / dispute, autopay cancel and admin reverse. Once per reward: the in-hold reversal changes the status once; the after-hold flag sends only for the first flag; an admin reverse (`after_hold: false`, the admin removes the month) can still follow a flagged one. A same-payer reversal sends nothing (`same_payer` is not an approved reason).

**C. Referrer user properties** (on events 7 and 8, computed at send time): `referral_friends_joined` (friends who joined with the code), `referral_friends_paid` (status paid / credited), `referral_months_earned` (rewards not reversed).

## 5. Decision log
| Date | Question | Answer (who) |
|---|---|---|
| 2026-12-05 | D1 Who can refer? | Every user, free or paying (user) |
| 2026-12-05 | D2 Autopay ₹49 first month | Upfront addon (plan − ₹50) + `start_at` +1 month; fallback Razorpay "Offers on Subscriptions" (UPI + Card offers). Test-mode proof required (user approved plan) |
| 2026-12-05 | D3 Does ₹50 stack on running price tests? | Yes, on every live price (user) |
| 2026-12-05 | D4 Abuse policy | Real payment only · 48 h hold · same-payer hash block · 3/month cap, saved months expire after 12 months · pause after 2 reversals in 90 days · no clawback after the hold, admin flag (proposed by Claude, user asked for the best solution, approved with the plan) |
| 2026-12-05 | D5 Link format | Opaque code `/r/K7M2QX` (user) |
| 2026-12-05 | D6 Where `/r/` lives | apps/landing (user) |
| 2026-12-05 | D7 Friend names in list | "Pooja S." (user) |
| 2026-12-05 | D8 Old referral / points data | Delete all; tables reusable + scalable with JSON `meta` (user) |
| 2026-12-05 | D9 Referral colour | Existing tokens only (user) |

## 6. Blockers / risks
- ⚠️ **Payments**: R4/R5 touch order creation, subscription creation and webhooks. Everything behind `referral.is_active` (+ frontend flag); OFF = byte-identical behaviour. Query-count parity on payment create + webhook vs `main`.
- ⚠️ Razorpay FAQ calls `addons` "deprecated" (API page still lists it) → R4 cannot merge without a test-mode UPI subscription showing ₹(plan − 50) then the full amount.
- ⚠️ Prod data: run the read-only SQL (Appendix A §12) before deploying R2.
- ⚠️ Enrollment writes must go through the phase-64 sync path (`u_enrollments` ↔ `u_exam_enrollments`).
- Laravel scheduler does not run in production → hold and cap are evaluated lazily, no cron needed.

## 7. Dependencies / packages added
None planned. New migrations (R2). New settings row `referral.program.default` (JSON). No new env vars expected.

## 8. Tests and verification
- [x] R1 baseline: the same 6 tests on the OLD code → 5 fail (privileged fields stored, referral_code mass-assigned → unique-key 500 on register, no throttle, redeem 200 path reachable), 1 pass (auth required) — the tests catch the bugs
- [x] R1 new code: `DB_CONNECTION=mysql DB_DATABASE=clearcut_p132_test php artisan test --filter=ReferralSecurityR1Test` → 6 passed (22 assertions)
- [x] R1 regression: AttributionRuleV2Test 10 passed, AttributionTest 21 passed, UserStateTest 26 passed (MySQL) · AdminPanelTest 33 passed (sqlite) · `pint --dirty` clean
- [ ] R1 not run: EnrollmentWritePathTest (skipped in both MySQL and sqlite — needs its own setup; R1 does not touch enrollments)
- [x] R2 migrations on `clearcut_p132_test`: up → down (points tables back, old u_referrals back) → up again, all DONE
- [x] R2 tests: Unit ReferralLedgerRulesTest 9 passed (229 assertions); MySQL scratch: ReferralLedgerR2Test + ReferralSecurityR1Test + AttributionRuleV2Test + AttributionTest + UserStateTest → 73 passed, 3 skipped; AdminPanelTest (sqlite) 33 passed; payment suites (PaymentSafety, PaymentRecovery, PaymentReconcile, PaymentAnalyticsExam, MetaPurchaseContent, StuckAuthenticatedSubscription) 57 passed on scratch; EnrollmentPaymentFlowTest 8 passed on `clearcut` (DatabaseTransactions; users/transactions/enrollments counts identical before/after: 21865/2197/16512); `pint --dirty` clean; `route:list` shows only info / history / redeem
- [x] R2 migrations also run on local `clearcut` (2026-12-05, R3 browser test; all 4 DONE)
- [ ] Not verified (R2): production deploy
- [x] R3 BE: `ReferralAttributionR3Test` 9 passed (lookup shape + no surname/id/phone, OFF/unknown → valid:false, junk path 404, 61st lookup in a minute 429, OTP login links only a NEW phone, Truecaller loginByPhone links new / ignores existing, bad code still logs in, signup classified `source=referral`); full referral + attribution + UserState + PaymentSafety + PaymentRecovery run: 123 passed, 4 skipped; Pint clean (its reformat of `routes/api.php` reverted, only the one include line added)
- [x] R3 CM: landing `tsc` 0 errors, `packages/auth` `tsc` clean, eslint clean on landing files, `check:colors` no new literals (landing 108)
- [x] R3 browser (Playwright, sonnet agent, landing `next dev --webpack` against the local backend; Turbopack's CSS worker crashed with 0xc0000142 — local memory, see DEVELOPMENT_RULES §9): valid page texts + noindex + `cc_ref_code` / `cc_ref` stored; second link does not replace the first; hi/mr texts + `/hi/start`, `/mr/start`; 1280px centred; invalid and junk codes → home; CTA → /start, login body carries `"referral_code":"29KXC2"` once, double tap = 1 request; fresh browser on /start sends no referral_code; only the CTA is clickable; 0 console errors; no horizontal overflow; screenshots en/hi/mr 390 + en 1280 checked by eye
- [ ] Not verified (R3): real login end to end (login requests were intercepted, no SMS sent), Truecaller on a real Android phone, FB/IG in-app browser, the `.clearcutoff.in` cookie across subdomains (localhost has no domain cookie)
- [x] R4 BE: `ReferralDiscountR4Test` 14 passed (one-time 139→89 even when the browser sends 139, 649 for a year, enforced check accepts the referral price, program OFF / already paid / no link → full price and a lowered amount still refused; autopay payload addons = plan − 5000 paise + start_at = now + period; no offer = no addons/start_at/notes and null metadata; open mandate without the offer replaced; upfront recorded once, wrong amount / normal subscription / unknown id ignored; first plan charge after the upfront recorded normally (paid_count 1, 2 transactions); Meta value = upfront; checkout-offer endpoint; ₹1 floor). Regression: payment + subscription + webhook + purchase + refund + referral + attribution + access suites 156 passed, 8 skipped (they run only on `clearcut`); `EnrollmentPaymentFlowTest` on `clearcut` 8 passed; Pint clean
- [x] R4 CM: dashboard `tsc` no errors in the touched files; eslint on the checkout page = the same 10 problems / 4 errors as the committed file (pre-existing, none in new lines); `check:colors` no new literals
- [x] R4 browser (Playwright, fixture user 22283 temporarily linked as a friend, payment/subscription create intercepted so nothing reached Razorpay): new design (the fixture user's phase 140 arm) at 390 px en + hi — strip "Admin's invite applied", cards ₹89 ~~₹139~~ −₹50, ₹49 ~~₹99~~ −₹50 with "First month ₹49, then ₹99/month · Autopay", ₹649 ~~₹699~~ −₹50, button "Unlock Full Access for ₹89" / "₹49"; one-time POST body `amount: 89`; autopay POST body `{course_id, plan_id}` (server applies the upfront); no horizontal overflow. After removing the link: original page (₹139 ~~₹499~~, ₹99 ~~₹499~~ "₹99 charged every month", ₹699 ~~₹1999~~), POST `amount: 139`. Link removed, test token deleted, local flag back OFF
- [ ] Not verified (R4): **Razorpay test mode** (upfront + `start_at` sequence on UPI / card, which webhooks arrive for the upfront); the CURRENT design (control arm) in a browser (tsc only — the fixture user is in the new-design arm); Marathi screen (copy present, not opened); MainPaywall / PreparationPaywall still show list prices
- Env note (R4): the user's dashboard dev server on :3020 died during the hi check ("Jest worker encountered 2 child process exceptions", every route then 404). Restarted it with `NODE_OPTIONS=--max-old-space-size=4096` and a cleared `.next/dev` (DEVELOPMENT_RULES §9); it is left running
- [x] R5: `ReferralRewardR5Test` 14 passed — reward once (+48 h, +12 months), second call no-op, no referral / program OFF, one-time activation twice = 1 reward, same payer as referrer (phone) and two friends on one UPI id rejected while a different payer keeps the reward (positive control), refund inside vs after hold, autopay cancel inside vs after hold, pause after 2 reversals, upfront then first charge = 1 reward with payer hash, first charge without offer = 1 reward, after 48 h `months_ready` 1 + history `credited`, hashes never contain raw values, signed webhook `refund.processed` / dispute reverse and `refund.failed` does not. Regression: 195 feature passed / 11 skipped (scratch DB), unit 52 passed, `EnrollmentPaymentFlowTest` on `clearcut` 8 passed, AdminPanelTest 33 passed; Pint clean
- [ ] Not verified (R5): real Razorpay webhook payloads (the field names `vpa`, `contact`, `email`, `card_id` of the payment entity and `payment_id` on refund / dispute entities are from Razorpay docs); whether those webhook events are enabled on the account
- [x] R6: `ReferralRedeemR6Test` 11 passed — options (activate / extend / hidden, no group_code leak), split 2 + 1 (both level rows of a trial course active ≈ now + 60 d, paid course end + 30 d, 3 rewards used), same key twice = 1 redemption, over-redeem 422 with nothing changed, in-hold / reversed months unusable, autopay course 422, another user's course and unknown uuid 404 (foreign course untouched), invalid input 422, soonest-expiring used first, summary shape (link, `sub`, offer, counts, `Pooja S.` in hold, cap), user type `one` / `free`, friends pagination + another user sees 0. `ReferralSecurityR1Test` updated (old body → 422). Regression: 207 feature passed / 11 skipped, unit 52, `EnrollmentPaymentFlowTest` on `clearcut` 8; Pint clean
- [ ] Not verified (R6): two redeems with DIFFERENT keys at the same instant (relies on the reward row lock + recompute inside the transaction; a single-connection test cannot race it)
- [x] R7: dashboard `tsc` — no errors in the new / touched files (SettingsSidebarNav keeps its 8 pre-existing errors, same as the committed file); eslint clean (one pre-existing unused `ReferralIcon` import warning in `config/navigation.ts`); `check:colors` no new literals
- [x] R7 browser (Playwright on the user's dev server, fixture user 22283 made a referrer for the test with 3 temporary friends — credited / in hold 17 h / joined — then fully restored): 390 px en main page (hero, link + Copy, steps, progress "3 joined · 2 paid · 2 months earned", "1 month ready" + Use, share bar), rules sheet with the user's case marked YOU, progress (stats 3/2/2/1, ready card, "Amit K. paid · arrives in 31h 0m", friends with Remind / countdown / +1 month), redeem: empty choice tap shows "Choose months", + stops at the available count, confirm sheet, success "1 free month unlocked · till 4 Jan"; DB after: 1 redemption, 1 reward used, the trial course active till 4 Jan; second redeem on the now-paid course extends from its end (4 Jan → 3 Feb). hi + mr main / progress at 390 px with no overflow; 1280 px desktop 2 columns + breadcrumb; Profile → "Refer & earn" opens the page; summary failing with 500 → "Try again" sends exactly +1 request (3 → 4)
- [x] R7 bug found and fixed in the browser pass: a double tap on "Yes, unlock" sent 2 POSTs (same key, so the server applied it once); a synchronous ref guard now sends 1 (re-tested: 1 POST)
- [ ] Not verified (R7): RN app WebView (Web Share API and the wa.me link inside the app), real phones, the "cap reached" and "saved" cards with real data (logic covered by backend tests, card rendered only in code review)
- [x] R8: landing `tsc` 0 errors; eslint on the new route clean (`next.config.ts` keeps its pre-existing `require()` error, same as the committed file); dashboard new / touched files `tsc` + eslint clean; `check:colors` no new literals (`opengraph-image` files are a listed exception: Satori has no var())
- [x] R8 run (landing `next dev --webpack` + dashboard dev, local backend with `REFERRAL_LINK_BASE=http://localhost:3000/r/` set temporarily and removed after): poster 200 `image/png` with `Access-Control-Allow-Origin: *`, valid code shows the name, unknown code shows the generic poster (both PNGs checked by eye); `/r/<code>` HTML has `og:image` (Next emits it under `/en/…`, which 307s to the clean URL — same as the existing FAQ image); dashboard fetched the poster cross-origin (200, 77 KB); with `navigator.share` stubbed, a tap on Share sent `{files:[clear-cutoff-invite.png 77 471 B], text: "...₹50 off...: <link>"}`; desktop card shows the poster preview; Profile highlighted on `/dashboard/referral`
- [ ] Not verified (R8): WhatsApp / Telegram link previews on real phones (needs the deployed landing), the real share sheet on Android / iOS, the `/en/` redirect followed by WhatsApp's crawler, Hindi poster (font not added)
- [x] R9: dashboard `tsc` no errors in new / touched files; eslint: no warnings in new files (LearnPage and payment success keep their pre-existing hook-dependency warnings); `check:colors` no new literals
- [x] R9 browser (fixture user, local flag ON then OFF, localStorage reset between runs): Learn 390 px en shows "Bring a friend, get 1 month free" under Today's Free Test (1 summary request); × hides it and a reload shows nothing with 0 summary requests; zone-up flag → "Study with a friend"; Hindi Learn "दोस्त को लाओ, 1 महीना फ्री"; no poster request on Learn; payment success shows "Bring a friend, get another exam free for 1 month" without ×; flag OFF → no ask, 1 summary request, next load 0 requests (`offUntil` stored)
- [ ] Not verified (R9): a real Cutoff Meter zone-up (the signal is set by the existing zone-change code path; tested by setting the flag directly), the 7-day rest across real days, whether the share file is ready on a real phone when Share is tapped from an ask (on-demand load may lose the race → text + link only)
- [x] R10: `ReferralAdminR10Test` 7 passed on the scratch DB (real admin login + cookie, like AdminPanelTest) — student session / no session redirected to login; list + every filter + search by name / code + junk filter / 200 `%`; reverse refused without the confirm box, then reversed with note + `u_events` row (admin id, before) and refused a second time with no extra log; a used month is refused; review flag listed, marked reviewed (logged), then gone from the filter and refused again; unknown uuid 404 for show and reverse; user page shows "1 joined · 1 paid" and "Invited by". AdminPanelTest 33 passed (sqlite); R5 / R6 / R10 suites 32 passed; Pint clean
- [x] R10 browser (local `.test` backend, temporary admin + 3 temporary referrals, all deleted after): list at 1280 (cards, table, Credited + Needs review), detail with review box and reverse form, empty-note error shown once; status on the detail page now derived like the list ("Credited"); 390 px: every admin page (users, referrals, dashboard) has 0 horizontal overflow after the nav fix
- [ ] Not verified (R10): reverse / review submitted from the real browser (covered by the feature tests); the admin nav fix on a real phone
- [ ] Baseline: payment create + webhook query count / SQL hash on `main` (before R4/R5)
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1): second user's token → 404 · duplicates / double webhook · two redeems at once · invalid input · migration up AND down · en/hi/mr at 390 px · numbers vs DB · analytics · other callers of `PlanCard` / payment endpoints
- [ ] **Not verified:** (filled per step)

## 9. Next steps
Before merging R4: Razorpay test-mode run (user decision pending: test-key path for subscriptions vs a live ₹49 test). All build phases done. Launch prep, in order:
1. User decisions still open: Razorpay check method for R4 (test-key path for subscriptions vs live ₹49 test); Noto Sans Devanagari font for the Hindi poster.
2. Razorpay: prove upfront (plan − ₹50) + `start_at` on UPI / card; webhooks: DONE 2026-12-05 — `refund.processed`, `payment.dispute.created`, `payment.dispute.lost` added to the live webhook `apptest.clearcutoff.in/api/webhooks/razorpay` (now 19 events; was 16). Safe before the backend deploy: the live controller answers 200 to events it does not handle.
3. Merge order (user's go-ahead; pushing main deploys): backend first (4 migrations run on deploy; flag stays OFF), then CM (landing `/r/<code>`, dashboard). Tools / blog pick up the `@clearcut/auth` change on their next deploy.
3b. Testers-only rollout (2026-12-05): setting `referral.testers` (migration `2026_12_05_120400`, metadata `{"phones": ["9988776655","7210708599","8011445680"]}`). While the list has numbers, `ReferralProgram::isOpenFor()` is true only for those users; a friend's link, discount and reward follow the REFERRER, so testers can invite any new number. Everyone else: no Profile menu item (dashboard hides it unless `/summary` says `is_active`), no Learn / payment asks, their links show `valid:false` on `/r/<code>`, a typed `/dashboard/referral` URL shows "not open yet". To open for everyone: set metadata to `{"phones": []}` (no deploy). Tests: `ReferralTestersTest` 5 + all referral suites 86 passed; browser at 390 px: tester sees the item, non-tester does not.
3c. Control lives ONLY in the admin panel (user decision 2026-12-05, not env): `/admin/settings` (nav "Settings"): Program ON / OFF, "Only these tester numbers" (textarea, one per line, +91 / spaces ok, max 50, each shown with its account) or "Everyone"; note + confirm required; "Nothing changed." on a repeat save; each save audited in `widget_audit_log` (`subject_type=app_setting`, before / after, admin, note) and listed under "Last changes"; excluded from the widgets history / undo. Files: `app/Services/Admin/SettingsAdminService.php`, `app/Http/Controllers/Admin/SettingsController.php`, `resources/views/admin/settings/index.blade.php`. Tests: `AdminSettingsReferralTest` 6 (+ referral suites, 92 total) and AdminPanel / AdminWidgets 45 passed; browser 1280 + 390 px (0 overflow), real save, repeat save refused.
4. Smoke test in production with the flag OFF (pages show "not open yet", checkout unchanged), then switch the program ON in `/admin/settings` (testers only), test one real invite end to end with a team phone, watch Sentry / Amplitude. Waiting on the user: Razorpay check method for R4, and approval to add a Noto Sans Devanagari font file (OFL) for the Hindi poster line.

---

# Appendix A — approved design (2026-12-05)



## A1. What the reference design asks for (the offer)

| Rule | Design |
|---|---|
| Friend gets | **₹50 off the first payment, any plan**, only through the invite **link** (no code box anywhere). Prices: 1-month one-time ₹139→₹89, monthly autopay ₹99→₹49 first month, 12 months ₹699→₹649 |
| Referrer gets | **1 month (30 days) free**, credited **48 h after the friend pays**, only if the friend does not cancel |
| What "1 month" means | Subscriber (autopay) → a **new exam** free for 30 days, own plan untouched · One-time buyer → **+30 days on that exam** · Free / expired → **any exam** |
| Cap | Max **3 months credited per calendar month**; extra ones are **saved** and usable from the 1st of next month |
| Redeem | Many months can be **split across exams** (+/− per exam), confirm sheet, success list; exams the user already pays for are hidden |
| Not rewarded | Sign-up alone; own link; a friend who already paid before; one reward per new phone number; cancel/refund within 48 h |
| Friend side | `/r/<code>` landing ("X invited you · Offer applied"), checkout shows green "X's invite applied" strip, no Remove, no code field. Own link → "This is your own invite link". Invalid/expired link → normal checkout, no error. Not a first payment → normal price + one grey line |
| Sharing | WhatsApp button + generic Share (Web Share API) + Copy link; a **poster image** goes with every share |
| Asks | Learn banner (closable, back after 7 days), payment success, Cutoff Meter zone change |
| Progress | 4 stats (joined / paid / months earned / months ready), ready card, pending card with countdown, friends list with status + Remind |

---

## A2. Audit — what exists today

### 2.1 Backend (Laravel)
| Piece | Where | State |
|---|---|---|
| `users.referral_code` (unique, nullable), `users.referred_by` | `0001_01_01_000000_create_users_table.php` | Exists. Code is 8 random chars, created lazily by `ensureReferralCode()` |
| `u_referrals` | `2026_06_12_142151_create_u_referrals_table.php`, `Models/UReferral.php` | `referrer_id`, `referred_id` **unique** (one referrer per user — good), `referral_code`, `status` enum `pending/completed/expired`, `discount_pct`, `referrer_pts`, `referred_pts`, `enrollment_id`, `rewarded_at`, `uuid` |
| Points system | `user_point_logs`, `UserPoint` wallet, `PointRedemption`, `PointsService` | Points-based: referrer **and** friend get 100 points, 100 points = 15 days |
| Settings | `ReferralSettingsSeeder` (`settings` group `referral`) | `is_active`, `discount_percent=50`, points, `reward_days=15` |
| Service | `app/Services/ReferralService.php` | `canShare` (paying users only), `handleRegistration`, `pendingDiscountFor`, `completeReferral`, `redeemPoints`, `statsFor` |
| API | `routes/Apis/V2/data.php` → `ReferralController` | `GET /v2/referral/info`, `/history`, `/points-log`, `/redemptions`, `POST /v2/referral/redeem` |
| Signup hook | `AuthController::login()` (new user branch) and `register()` | Calls `handleRegistration` when `referral_code` is in the request |
| Discount | `V2/PaymentController` one-time create | `pendingDiscountFor` → **50 % off** applied to the amount |
| Completion | `PaymentService::activateEnrollment` | `completeReferral` → awards points **immediately** |
| Attribution | `AttributionService` | Already knows `SOURCE_REFERRAL` / channel `referral` from `u_referrals` — reuse |
| Deep link | `DeepLinkTarget` | `/dashboard/referral` already allowed |
| Admin | `Admin/UserController` search includes `referral_code` | Reuse in admin panel |

### 2.2 Frontend
| Piece | Where | State |
|---|---|---|
| Page route | `apps/dashboard/src/app/[locale]/(protected)/(dashboard)/dashboard/referral/page.tsx` | Exists |
| UI | `features/referral/ReferralWrap.tsx`, `ReferralTable.tsx` | **Mock data**, hard-coded code `CLEAR2026`, "₹200" copy, English only, raw Tailwind greys/yellow — not wired to the API |
| Nav | `config/navigation.ts` | Referral item **commented out**; `ReferralIcon` exists |
| Types | `types/User.ts` | `referral_code`, `referred_by` present |
| i18n | `messages/{en,hi,mr}.json` | Some referral keys exist (to be checked/reused) |
| Landing / checkout / Learn | — | Nothing referral-related yet |

### 2.3 Gap: existing system vs design
| Topic | Today | Design |
|---|---|---|
| Entry | Code typed at signup (nothing sends it) | **Link only**, code captured silently |
| Friend reward | 50 % off + 100 points | **₹50 flat** off first payment, no points |
| Referrer reward | 100 points → redeem 15 days | **30 days** credit, no points |
| Timing | Instant at payment | **48 h hold**, cancel/refund → no reward |
| Autopay | Never completes a referral, never discounted | Must work (₹49 first month) |
| Cap | None | 3 / calendar month + saved |
| Redeem | One reward per call, new or extend | Split N months across exams in one confirm |
| Who can share | Paying users only | All users (design shows Free view) — **decision D1** |

Conclusion: keep the **tables, the link-to-user model (`u_referrals`, `referred_id` unique), the settings group, the controller/route group and the attribution integration**; replace the **points economy** with a **month-credit ledger**; fix the security issues below.

---

## A3. Security / correctness findings in the existing code (must fix regardless)

| # | Severity | Finding | Where | Fix |
|---|---|---|---|---|
| S1 | **Critical** | **IDOR: redeem `extend_course` extends ANY user's enrollment.** `UEnrollment::find($enrollment_id)` with a client-sent numeric id, no `user_id` check | `ReferralService::applyFreedays` | Resolve by enrollment **uuid + user_id**, 404 on mismatch (dev rule §6) |
| S2 | **High** | **Mass assignment at public `/register`**: `User::create(request()->all())` and `referral_code` / `referred_by` are `$fillable` → caller can set their own `referred_by` or pick any `referral_code` | `AuthController::register`, `User::$fillable` | Whitelist input in `register`; remove `referral_code`/`referred_by` from `$fillable` (set them only via service with `forceFill`) — check other callers first |
| S3 | High | Autopay first payments never call `completeReferral` → referral stays `pending` forever → the **50 % discount keeps applying to every later one-time order** | `PaymentController` + `SubscriptionWebhookService` | Discount only when the user has **no successful payment ever** (checked server-side at order time), consumed once |
| S4 | High | Discount is applied **after** `priceMismatch` on a client-sent amount; percentage on any amount | `PaymentController::create` | Server computes the referral price from the plan config; the client may only *display* it |
| S5 | Medium | `completeReferral` reads `pending` without a row lock → webhook + verify racing can double-award | `ReferralService` | `lockForUpdate` on the referral row + **unique key on the reward row** (one reward per referral, DB-enforced) |
| S6 | Medium | Rewards are never reversed on refund / chargeback | — | Reverse in the refund path (`RefundService`) and on autopay cancel inside the hold |
| S7 | Medium | `new_course` redeem: any `exam_id`, no check exam is live, user already enrolled, or language; hard-codes `language => 'english'` | `applyFreedays` | Validate exam (uuid, active, not already paid), use user's language, go through the enrollment write path (see §5.6) |
| S8 | Low | Endpoints return raw models / numeric ids / morph class names (`/redemptions`, `/points-log`) | `ReferralController` | Resources with whitelisted fields, uuids only |
| S9 | Low | Code generation `Str::random(8)` mixes `0/O/1/I/l`, check-then-insert race on uniqueness | `generateUniqueCode` | Unambiguous alphabet, insert + retry on unique violation |
| S10 | Info | `referred_pts` gives the friend points too — not in the design | — | Stop awarding (friend gets only the discount) |

---

## A4. Proposed architecture

### 4.1 Principles
- **Server decides everything**: eligibility, price, discount, reward, maturity, cap. The browser only carries the code and displays results.
- **Ledger, not counters**: every month earned is one row; balances are derived. Duplicates are prevented by **unique keys**, not by `exists()` checks.
- **No scheduler dependency**: the Laravel scheduler does not run in production (dev rule §6, phase 156). Maturity (48 h) and the monthly cap are **evaluated lazily** from timestamps at read/redeem time; a scheduled command is optional (for notifications only).
- **Feature flag / kill switch**: existing `referral.is_active` setting + a frontend flag; OFF = today's behaviour byte-for-byte.
- Reuse: `u_referrals`, `users.referral_code`, `settings` group, `ReferralController` routes group, `AttributionService`, `PurchaseOverlapGuard`, enrollment write path, `PlanCard`, `TicketTear`-free cards (design says referral widgets are **not** tickets), `CustomBottomSheet`/`BottomSheet`, `StatusChip`, Amplitude helpers.

### 4.2 Data flow
```
Referrer (dashboard)                Friend                                  Backend
GET /v2/referral/summary  ──►  link clearcutoff.in/r/K7M2QX
                                     │ landing /r/[code] → GET /public/referral/K7M2QX (valid? first name)
                                     │ code stored first-touch (cookie + localStorage, 30 days)
                                     │ phone → OTP (shared AuthModal) → login payload carries referral_code
                                     ▼
                               verify OTP ─────────────────────────────► NEW user only: u_referrals row
                                                                           status=joined (self / existing user → ignored)
                               dashboard checkout ─► GET pricing ───────► referral price if: joined referral,
                                                                           no successful payment ever, flag ON
                               pay (one-time order / autopay sub) ──────► amount computed server-side
                               Razorpay webhook (captured / charged) ───► u_referrals: status=paid, qualifying_txn,
                                                                           paid_at; referral_rewards row
                                                                           (unique referral_id), hold_until=paid_at+48h
                               refund / autopay cancel < 48h ───────────► reward status=reversed, referral=cancelled
Referrer reads summary  ◄─── lazy: hold passed → "available"; cap → available_from = 1st of a later month
Referrer redeems {exam_uuid: months} ───────────────────────────────────► lock rewards, grant enrollments, mark used
```

### 4.3 Link & code
- Keep `users.referral_code` as the link token; **existing codes stay valid**.
- New codes: 6–8 chars from an unambiguous alphabet (no 0/O/1/I/L), uppercase, case-insensitive lookup.
- Recommend **opaque code, not the name** (`/r/rohit` in the mock): names collide, can be guessed/enumerated, and put PII in a URL. The landing page still shows "Rohit invited you" from the API. → **decision D5**.
- `/r/<code>` lives in **apps/landing** (it owns `clearcutoff.in` and the login modal) → **decision D6**. Invalid code → page renders the normal landing (no error, design 6). Rate-limited public lookup returns only `{ valid, referrer_first_name, offer }`.
- WhatsApp shows the "photo" through the page's **Open Graph image** (`next/og` per code: mascot, "first month only ₹49", exams, "Invited by <first name>"). The Share button uses `navigator.share({ files: [poster], text, url })` where supported, else text + link. RN WebView: check bridge support (the app wraps the dashboard) — fallback to WhatsApp intent + copy.

### 4.4 Attribution rules (who gets credit)
1. **First valid link before signup wins**; a later link does not overwrite it.
2. Only a **newly created user** (the `$created` branch in `login()`) can be linked. Existing users opening a link: friend sees normal prices (6D).
3. Self-referral: same user id → ignored; landing shows "This is your own invite link" (6C) if logged in.
4. `u_referrals.referred_id` stays **unique** → one referrer per friend, DB-enforced.
5. Code arrives only via the auth payload field already accepted (`referral_code`), validated by format; unknown code → silently ignored (never an error that blocks login).

### 4.5 Friend discount (₹50 flat)
- Eligibility at order time (server): flag ON · referral row `joined` · **no successful transaction or charged subscription for this user ever** · referrer account not blocked.
- One-time: `amount = plan_price − 50` computed from `config('payment.one_time')`; `priceMismatch` compares against the **referral price**; `transactions.metadata.referral = { referral_uuid, discount: 50 }`.
- Autopay first month ₹49: Razorpay subscriptions bill the plan amount. Options (→ **decision D2**, needs Razorpay check on our account):
  a) Razorpay **Offer** (`offer_id` on subscription create, flat ₹50 on first cycle) — cleanest, no second plan;
  b) separate "first month ₹49" plan + plan change after cycle 1 — fragile;
  c) `start_at` = +30 days with an upfront ₹49 addon — changes the first-charge flow and analytics.
  Recommendation: (a), verify in Razorpay test mode first.
- Stacking with other price experiments (phase 66 ₹99 offer, phase 140 payment design test, CC-196 credits): referral discount applies on top of the **live** plan price; if an experiment already lowers the price, the client decides whether ₹50 still stacks → **decision D3**.
- Checkout UI (5B): green strip "X's invite applied" above the plans in the existing payment page, `PlanCard` gets struck price + "−₹50" badge through an optional prop (default = today, other callers unchanged). 6D: grey info line.

### 4.6 Referrer reward
- Created **once** per referral at the friend's first successful payment (webhook path, idempotent): `referral_rewards` row, `days=30`, `hold_until = paid_at + 48h`.
- Reversed if within the hold: refund (any amount) of the qualifying payment, autopay cancelled, payment disputed. After the hold a later refund → flag for admin review, not auto-clawback of a month already used (→ **D4**).
- Monthly cap (lazy): rewards are ordered by `hold_until`; each calendar month at most 3 become available; the rest get `available_from` = 1st of the next month with room. Computed in one service method so UI and redeem agree. Saved months expiry → **D4**.

### 4.7 Redeem
- `POST /v2/referral/redeem { allocations: [{ exam_uuid, months }], idempotency_key }`.
- Transaction: lock user's available rewards `FOR UPDATE`, check `sum(months) ≤ available`, validate each exam (exists, active, user can enroll, not an exam with a live autopay/paid plan → hidden list), grant, mark rewards `used` with `enrollment_id`, store redemption. Same `idempotency_key` → same result (double tap safe).
- Granting goes through the **existing enrollment write path** that keeps `u_enrollments` and `u_exam_enrollments` in sync (`EnrollmentSyncService` / `LegacyShadowService`, phase 64) — never a raw `UEnrollment::create` as today.
- Per user type (server-side, never client-supplied): one-time buyer → extend that exam (`max(valid_till, now) + 30·n`); autopay exam → never touched; free/expired → new 30·n-day grant (`enrollment_type = referral_reward`, price 0). Months on one exam run back-to-back.
- `AccessReconciler` already treats referral grants as "no payment evidence" → tag them so it reports them as `referral_reward`, not as a review item.

---

## A5. Database changes (all new migrations, reversible; none edit old files)

D8 decided: **old referral + points data is deleted**, tables are made generic and future-proof, with JSON for anything that may grow.
Local audit 2026-12-05: `u_referrals`, `user_point_logs`, `user_points`, `point_redemptions` = 0 rows; 0 users with `referral_code` / `referred_by`; 0 `referral` settings rows. The points tables/models/`PointsService` are used **only** by the referral code → safe to remove. Production counts must be checked before deploy (SQL in §12).

Design rule for every table: **fixed columns only for what we filter, join, lock or make unique; everything descriptive goes into a `meta` JSON column.** New reward kinds, offers or campaigns then need no migration. Status/type columns are `string` (validated by PHP enums), not MySQL `ENUM`, so a new value is a code change, not an `ALTER TABLE`.

1. **Remove the points system** (one migration, `down()` recreates the tables empty): drop `user_point_logs`, `user_points`, `point_redemptions`; delete models `UserPoint`, `UserPointLog`, `PointRedemption`, `PointsService`; delete old `referral.*` settings rows.
2. **Rebuild `u_referrals`** (truncate, then alter; it keeps its name, model and FKs):
   `id, uuid, program (string, default 'default'), referrer_id, referred_id UNIQUE, code_used, status (string: joined|paid|credited|cancelled|rejected), reject_reason (string null), qualifying_transaction_id (null, UNIQUE), paid_at, credited_at, meta JSON (discount given, plan, payment fingerprint hash, landing/app source, anything later), timestamps`; index `(referrer_id, status)`. Drops `discount_pct`, `referrer_pts`, `referred_pts`, `enrollment_id`, `rewarded_at`.
3. New **`referral_rewards`** (the ledger — one row = one earned reward):
   `id, uuid, user_id (who receives), referral_id (null for future non-referral grants), reward_type (string: 'free_days' now; later e.g. 'credit', 'cash'), reward_value (int: 30), status (pending|available|used|reversed|expired), hold_until, available_from, expires_at, used_at, redemption_id, meta JSON (reverse reason, admin note, …), timestamps`; **UNIQUE (referral_id, user_id, reward_type)** → a referral can never pay the same person twice, but a future "friend also gets X" row still fits; index `(user_id, status, available_from)`.
4. New **`referral_redemptions`**: `id, uuid, user_id, idempotency_key, status, allocations JSON ([{exam_id, months, enrollment_id, from, till}]), meta JSON, timestamps`; UNIQUE `(user_id, idempotency_key)`.
5. **Config** in the existing `settings` table, group `referral`, one JSON value per program so a new campaign = a new settings row:
   `referral.program.default = {"active":true,"friend_discount_rupees":50,"reward_type":"free_days","reward_value":30,"hold_hours":48,"monthly_cap":3,"saved_expiry_months":12,"share_requires_payment":false}` + `referral.is_active` kill switch.
6. `users`: keep `referral_code` (unique) and `referred_by`; clear all existing values (new opaque codes are generated lazily, D5). Remove both from `$fillable` (S2).

Locally: run/rollback only our own files (`--path=`, dev rule §6). Tests on a throwaway DB, never the shared `clearcut` (RefreshDatabase wiped it on 2026-11-02).

---

## A6. API changes

| Method | Path | Notes |
|---|---|---|
| GET | `/v2/referral/summary` | link, code, user type (sub/one/free), stats (joined, paid, earned, ready), pending rewards with `hold_until`, cap usage this month, saved months, offer copy values from settings |
| GET | `/v2/referral/friends?page=` | uuid, masked name (first name + initial, **D7**), status, dates; paginated |
| GET | `/v2/referral/redeem-options` | exams the user can put months on (uuid, name, logo, current end date, mode extend/new), hidden list with reason |
| POST | `/v2/referral/redeem` | §4.7; 422 with a stable error code; 404 on any foreign uuid |
| GET | `/public/referral/{code}` | unauthenticated, throttled; `{ valid, referrer_first_name }` only |
| — | login / verify-otp | existing `referral_code` field; format-validated; new-user only |
| — | one-time `payment/create`, subscription create, pricing read | server applies the referral price; response includes `referral: { applied, referrer_first_name, discount }` |
| Deprecate | `/info`, `/history`, `/points-log`, `/redemptions`, old `/redeem` | keep responding (read-only) until the RN app / any caller is confirmed unused; old `/redeem` disabled immediately because of S1 |

All responses through `ApiResponse`, Resources with whitelisted fields, uuids only. Routes under `auth:sanctum` + `throttle`.

---

## A7. Abuse, race and edge cases

| Scenario | Prevention |
|---|---|
| Self-referral (own link) | same user id → ignored; logged-in owner sees 6C |
| Second account by the same person to farm months | reward only after a **real payment** + 48 h hold; same payment fingerprint (UPI VPA / card) as the referrer → `rejected:self_payment`; cap 3/month; admin view of top referrers. Note: ₹49 paid → ₹99 value earned is profitable for a determined abuser — **D4** (e.g. require 2nd autopay charge for autopay friends) |
| Existing user uses a link | not a new user → no link, normal price |
| Friend already paid before (or paid on another plan) | "first successful payment ever" check at order time and at webhook time |
| Two links before signup | first-touch wins, never overwritten |
| Code typed/guessed | no code field; public lookup throttled; opaque codes |
| Double webhook / verify race | `lockForUpdate` + unique `referral_rewards.referral_id` + unique `qualifying_transaction_id` |
| Double tap on Redeem / two tabs | rewards locked `FOR UPDATE`, idempotency key, sum check inside the lock |
| Redeem on someone else's enrollment | uuid + ownership, 404 (fixes S1) |
| Client sends a lower amount | server price; `priceMismatch` vs referral price |
| Discount reused after first payment | consumed by the first success; later orders full price |
| Refund / autopay cancel inside 48 h | reward reversed, friend row `cancelled`, UI "No reward" |
| Refund after reward used | admin review flag (D4) |
| Webhook arrives late (> 48 h) | `hold_until` counts from `paid_at`, not from processing time |
| Payment fails / checkout closed | nothing created; discount stays available |
| Plan switch mid-checkout (CC-71 reuse) | referral price recomputed per attempt; reused order must match amount |
| Referrer account deleted | FK cascade already on `u_referrals`; rewards cascade |
| Friend deletes account | referral row removed by cascade; reward kept if already credited |
| Flag turned OFF mid-flow | new orders full price; already-created rewards stay valid |
| Feature flag ON, old app build | old builds send no code → simply no referral |
| Clock/timezone | DB +05:30; cap months by IST calendar month; all comparisons server-side |
| Hindi/Marathi copy overflow | 390 px screenshots en/hi/mr |

---

## A8. Frontend plan (reuse first)

- **Dashboard** `features/referral/` (rewrite the mock in place, same route `/dashboard/referral`): hero, link card, 3 steps, progress mini, rules sheet (`BottomSheet`/`CustomBottomSheet`), progress page (stats, ready card, pending countdown in an isolated leaf component, friends list), redeem (stepper list, confirm sheet, success), empty state. Desktop 2-column per 7A. Re-enable nav item.
- **Design-system adaptation** (dev rule §0.4): the mock's hex colours (violet `#6D28D9`, greens, ambers) map to existing tokens; violet does not exist as a token → **D9** (add one `--color-referral-*` token pair, or use brand blue). No pixel copy.
- **Widgets**: Learn banner (closable, 7-day snooze, server or localStorage), payment-success widget, meter-zone widget — shown max once a week per user (phase 162 rule).
- **Checkout**: referral strip + `PlanCard` optional discount prop.
- **Landing** `/r/[code]` + OG image + code persistence into the auth payload.
- i18n en/hi/mr (dashboard), en/hi (landing). Analytics: reuse existing event names, add `referral_*` properties; check catalog for "Referral Link Shared" before adding anything (memory rule).

---

## A9. Phases (each ends with tests + break-it pass)

| Phase | Content | Repo |
|---|---|---|
| R0 | Decisions D1–D9 signed off; phase doc in `docs/phases/` | docs |
| R1 | **Security fixes S1, S2, S8** (disable old redeem, whitelist register) — small, can ship first | BE |
| R2 | Schema (migrations §5), models, settings, `ReferralLedgerService` (lazy hold + cap), code generation | BE |
| R3 | Attribution: landing `/r/[code]`, public lookup, code persistence, new-user linking | BE + landing |
| R4 | Friend discount: one-time + autopay (D2), pricing response, checkout strip | BE + dashboard |
| R5 | Reward creation in webhooks, reversal on refund/cancel | BE |
| R6 | Summary / friends / redeem-options / redeem APIs + enrollment write path | BE |
| R7 | Dashboard referral page, progress, redeem, rules sheet, empty state, nav | dashboard |
| R8 | Share: poster/OG image, Web Share, WhatsApp, RN WebView check | landing + dashboard |
| R9 | Asks: Learn banner, payment success, meter zone; frequency cap; analytics | dashboard |
| R10 | Admin panel: referrals per user, rejected/reversed list, manual reverse | BE admin |

Rollout: flag OFF in prod → internal numbers → ON.

---

## A10. Testing strategy
- **Backend feature tests** on a throwaway DB: link new user / existing user / self / unknown code; discount only first payment (one-time + autopay); price tamper rejected; webhook twice → one reward; concurrent `completeReferral` (two connections); refund inside/outside hold; cap 3 → 4th saved with right `available_from` (incl. December→January); redeem split, over-redeem, double submit with same key, foreign exam/enrollment uuid → 404; autopay exam hidden; enrollment sync with both `ENROLLMENT_SOURCE` values.
- **Query count / no regression** on payment create + webhook (same SQL count as `main` when the user has no referral).
- **Playwright** (sonnet subagent): friend journey landing → OTP → checkout ₹49 → (test mode) pay; referrer page, redeem flow; en/hi/mr at 390 and 1280; request counts on Retry/redeem; double taps.
- **Manual on Razorpay test**: offer on subscription, refund reversal.
- Report with a "Not verified:" list (dev rule §8.1).

---

## A11a. Decisions taken (2026-12-05)
| # | Decision |
|---|---|
| D1 | **Every user can share and earn** — free or paying. `canShare` gate removed; reward still needs a paying friend |
| D2 | Autopay ₹49 = **upfront addon ₹49 + `start_at` = +1 month** on subscription create (option c). Dashboard check was blocked (403 on the automated tab); decided from Razorpay docs: plan switch (b) is impossible on UPI Autopay ("cannot update a Subscription authorised via UPI"); Offers (a) are dashboard-only, one method per offer (UPI or Card), Standard Checkout only, first-cycle behaviour undocumented. (c): authorisation charges only the ₹49, first ₹99 on `start_at`, same on UPI / card / eMandate. Backend grants month 1 on the ₹49 authorisation payment. Risks: FAQ calls addons "deprecated" (API page still lists them) → one Razorpay **test-mode** subscription paid by UPI must prove the sequence before R4 ships; mandate screen must show ₹99 clearly. Fallback if test fails: (a) with two offers (UPI + Card). No existing code uses `start_at`/`addons`/`offer_id` today (new path, behind the flag). **Dashboard check 2026-12-05 (Live mode, read-only):** "Offers on Subscriptions" is available on the account (form steps: Description → Discount type → Applicable On → Offer Validity → Overview), **0 offers created**. Live plans: Monthly Plan ₹99/month (`plan_SolY…`, **100 linked subscriptions**), HPTET Monthly ₹149, 249 Monthly ₹249, HTET 6-month ₹499 / 6 months, two ₹1 test plans (monthly, 7-day). → the referral price must be "plan amount − ₹50" per plan (₹49 / ₹99 / ₹199 / ₹449), read from the plan the friend actually gets, never hard-coded ₹49 |
| D3 | **₹50 off applies on top of every live price / experiment** (always on the price the friend actually sees) |
| D4 | Abuse policy as in §11b (my recommendation, user asked me to choose) |
| D5 | **Opaque code** `/r/K7M2QX` |
| D6 | **apps/landing** (`clearcutoff.in/r/<code>`) |
| D7 | Friend list shows **"Pooja S."** (first name + initial) |
| D8 | **Delete all old referral/points data and the points system**; generic tables with JSON `meta` (§5) |
| D9 | **Existing colours/tokens only** — no new violet token; referral widgets use existing brand tokens |

## A11b. D4 — abuse policy (recommended)
Threat: one person makes a second account, pays ₹49, gets 30 days there + 30 free days on the main account (₹99 value for ₹49).
Layers, cheapest first, all server-side:
1. **Real money only**: a reward exists only after a captured payment of the friend's **first** order (sign-up gives nothing).
2. **48 h hold** from `paid_at`: refund, dispute or autopay cancel inside the hold → reward `reversed`, friend row `cancelled` ("No reward" in UI).
3. **Same-payer block**: from the Razorpay payment we store a **hash** (not the raw value) of UPI VPA / card fingerprint / checkout contact. If the friend's hash matches any of the referrer's own payments → `rejected:same_payer`. Also reject when the friend's checkout contact phone = referrer's phone.
4. **Caps**: 3 rewards credited per calendar month (design), extra are saved; saved months **expire 12 months** after they were earned (`expires_at`).
5. **Repeat-offender pause**: if 2 of a referrer's rewards get reversed for refund/dispute in 90 days → that user's earning is paused (`meta.paused`) and shown in the admin panel; existing months stay.
6. **After the hold**: a later refund does not take back a month already used; the reward is marked `meta.refunded_after_credit` for admin review.
7. **Visibility**: admin panel list of top referrers, rejected/reversed rows with reasons; Amplitude properties on the existing payment events for the referral share of revenue.
This keeps honest users frictionless (no extra steps) while the remaining abuse is capped at 3 months/month and costs the abuser a real payment each time.

## A11. Decisions needed from you / client (original list)
| # | Question | My recommendation |
|---|---|---|
| D1 | Can free users share and earn, or only paying users (today's `canShare`)? | All users (design shows the Free view); reward still needs a paying friend |
| D2 | Autopay ₹49 first month: Razorpay Offer vs separate plan vs upfront addon | Razorpay Offer, test-mode proof first |
| D3 | Does ₹50 stack with running price experiments (phase 140 / ₹99 offer / CC-196)? | Stack on the live price; exclude while an A/B arm already discounts |
| D4 | Abuse policy: only 48 h hold, or wait for the 2nd autopay charge? Refund after the month is used? Do saved months expire? | 48 h + same-payment-fingerprint block; admin review after; saved months expire after 12 months |
| D5 | Link format: name (`/r/rohit`) or opaque code (`/r/K7M2QX`)? | Opaque code |
| D6 | Where `/r/` lives: landing (`clearcutoff.in`) or Astro `/go`? | apps/landing |
| D7 | Friend names in the referrer's list: full name or "Pooja S."? | First name + initial |
| D8 | Existing `u_referrals` / points rows in production: convert or keep as history? | Check counts on prod first (I'll give you the SQL to run) |
| D9 | Violet referral colour: add a token or use existing brand colours? | Add one token pair (design asks for its own colour) |

## A12. Production check before deploy (user runs it, read-only)
```sql
SELECT 'u_referrals' t, COUNT(*) FROM u_referrals
UNION ALL SELECT 'user_point_logs', COUNT(*) FROM user_point_logs
UNION ALL SELECT 'user_points', COUNT(*) FROM user_points
UNION ALL SELECT 'point_redemptions', COUNT(*) FROM point_redemptions
UNION ALL SELECT 'users.referral_code', COUNT(*) FROM users WHERE referral_code IS NOT NULL
UNION ALL SELECT 'users.referred_by', COUNT(*) FROM users WHERE referred_by IS NOT NULL
UNION ALL SELECT 'referral enrollments', COUNT(*) FROM u_enrollments WHERE enrollment_type = 'referral_reward';
```
If `referral enrollments` > 0, those are live free-access grants — they are **not** deleted (only referral/points bookkeeping is).

---

## A13. Follow-up (2026-12-06): admin-controlled friend discount + poster

Branches `referral-discount-control` in both repos (not merged). Why: the user and another developer test the full flow with REAL payments, so a tester's invited friend must pay **₹2 on every plan** (autopay: first payment ₹2, later months normal), set in the admin panel (not env); when the program opens to everyone the admin sets flat ₹50.

**Model (backend `App\Services\Referral\FriendDiscount`).** Two rows in `settings` (metadata JSON), created on first admin save, no migration:
- `referral.discount.testers` — used while `referral.testers` lists numbers;
- `referral.discount.everyone` — used when the list is empty.
The live one is derived from the tester list (`FriendDiscount::liveConfig()`), so choosing "Everyone" switches to the Everyone price at once: a ₹2 test price can never reach the public by a forgotten field. No row: testers → Everyone price; Everyone → flat `friend_discount_rupees` of the program (₹50) = today's behaviour.
Shape: `{mode: flat|per_plan, flat_rupees, plans: {onetime_1month|onetime_1year|autopay_<plan id>: {type: off|pay, rupees}}}`. "pay ₹Y" is a fixed first payment converted to a discount on the server. A plan missing in per-plan mode gets no discount. ₹1 floor unchanged (`ReferralService::discountedPrice`). Plan list = the two one-time plans (prices from `config/payment.php`, the values `payment/create` charges; `1month-onetime`/`1month` → `onetime_1month`, `1year`/`12months` → `onetime_1year`) + every active `subscription_plans` row.

**Who gets which price.** Decided server-side per friend in `friendOfferFor()`: the friend's referrer must be open (testers mode: a tester) — else no offer, as before; the price is the live config. Payment create (one-time order amount) and subscription create (autopay upfront addon) price THIS plan with `priceFor()`; the browser amount is only compared (enforced check refuses an amount below the server price). Transaction / subscription metadata `referral` gets `discount_config` (testers / everyone) and the real per-plan `discount_rupees`.

**API (additive).**
- `GET /v2/referral/checkout-offer`: + `same_for_all`, `max_discount_rupees`, `plans{key: {list_rupees, pay_rupees, discount_rupees}}` (only plans the offer applies to). `discount_rupees` stays = the SMALLEST discount (an old page never sends less than the server price).
- `GET /v2/referral/summary` (`offer`) and `GET /v2/referral/public/{code}`: + `friend_offer {applies, same_for_all, discount_rupees, max_discount_rupees, same_pay_rupees}`; `friend_discount_rupees` = smallest discount (legacy).

**Admin (`/admin/settings`, Refer & earn card → "Friend discount").** One form per config: "Live now" badge (or which list state uses it), mode (same amount off every plan / per plan), flat amount, per-plan table (plan, list price, "₹ off" or "Pay ₹" + amount, first payment preview, live JS preview), "Set every plan to pay ₹N" box (+ "Fill the table"; saving with a number there sets every plan to pay N even without JS), Why + confirm box, audited in `widget_audit_log` (subject `app_setting`, ref `referral_discount.<config>`, before/after, shown in Last changes), "Nothing changed." on an identical save. Validation: whole rupees 0–10 000; pay ₹1…list price; off ≤ list − 1. Phones: table stacks (admin `stack` pattern).

**Admin steps.** ₹2 for testers: Settings → Friend discount → Testers price → "Per plan" → type 2 in "Set every plan to pay ₹" → (Fill the table to preview: every row ₹2) → Why → tick → Save testers price. Later, everyone ₹50: Everyone price → "Same amount off every plan" → 50 → Why → tick → Save (already the default if never saved), then in the program form above choose "Everyone" and save.

**Apps.** Dashboard: checkout prices per plan from `plans` (`lib/payment/referralPrice.ts` `referralPriceFor` / `referralPlanKey`), each card's −₹X is its own discount, strip says "Special invite price on every plan" when not the same on all; referrer screens (home hero, link label, steps, share text, remind text, rules r2, asks) use `useFriendOfferCopy` / `friendOfferAmount` → "₹50 off" or the new `Referral.special.*` keys (en/hi/mr), `payment.referralSpecial` (en/hi/mr). Landing `/r/<code>`: `FriendOffer` = flat ("₹50 off any plan") / pay ("Pay just ₹2 on any plan", stub "₹2 ONLY") / special ("Special price on every plan"), new namespace `referralInviteOffer` (en/hi).

**Poster (`r/[code]/opengraph-image.tsx`).** Real `MainAppLogo` (white), Noto Sans latin 400/700/800 + Noto Sans Devanagari (₹ glyph) from `apps/landing/src/assets/fonts/og/*.woff` (fontsource 5.1.1, OFL, `OFL.txt` beside them; Satori cannot read woff2; read from disk once per process, never fetched), headline ₹X OFF / Pay just ₹Y / Special price, exam chips from `getActiveExams()` (5 + "+N more"). **English on every locale:** Satori does no Devanagari shaping — tried: "किसी" rendered "कसिी", "दोस्त" broke its conjunct; the hi `poster*` strings are kept for later.

### A13 verification
- BE Pest (scratch DB `clearcut_p132_test`): new `ReferralFriendDiscountTest` 13 passed (default flat ₹50; testers pay ₹2 → one-time orders 200 paise for 1 month and 1 year with the browser sending 139; amount 1 refused 422; autopay addon 200 paise, plan id unchanged; checkout-offer / public / summary say varies, `same_pay_rupees` 2; per-plan mix ₹39 off + pay ₹499 + nothing; everyone flat ₹50 and testers → everyone switch changes the price; non-tester referrer's friend gets nothing; ₹1 floor and a flat bigger than a plan; admin page; audit + "Nothing changed."; 9 bad inputs change nothing; admin login needed). Positive control: breaking the "pay" conversion failed 6 of them. Referral + admin settings + payment suites: before 159 passed / 9 skipped, after 172 / 9 (two exact-shape assertions in R3 / R4 updated to the additive fields). Pint clean.
- Browser (Playwright; payment/subscription create aborted, Razorpay `checkout.js` replaced by a no-op stub, every other Razorpay URL aborted — no order, no charge): admin block at 1280 + 390 (no overflow), missing confirm → "Tick the box to confirm." with the form kept and the other form untouched, save → audit row "flat ₹50 off → per plan … pay ₹2"; temporary friend of 22283 at checkout 390 en: strip "Special invite price on every plan", ₹2 ~~₹139~~ −₹137 / ₹2 ~~₹99~~ −₹97 "First month ₹2, then ₹99/month" / ₹2 ~~₹699~~ −₹697, button "Unlock Full Access for ₹2"; POST bodies `amount: 2` (1 month, 1 year) and `{course_id, plan_id: 1}` for autopay (each tap shows 2 aborted POSTs = apiFetch's existing retry on a network error); hi + mr 390 and en 1440 no overflow; landing invite en/hi 390 + 1280 "Pay just ₹2 on any plan", meta description; mixed config → referrer page + WhatsApp text "special price on every plan" (en, hi) and poster "Special price"; posters checked by eye (flat ₹50, pay ₹2, special).
- `pnpm check:colors` no new literals (landing 108); landing tsc 0 errors; dashboard tsc no errors in touched files (SettingsSidebarNav pre-existing); eslint: touched files clean apart from pre-existing errors on untouched lines of `payment/initiated/page.tsx`.
- Local data: temporary admin, friend (+ its enrollment, referral, journey events), `pw-discount-*` tokens, both `referral.discount.*` rows and their audit rows deleted; the 4 demo friends and `pw-design-review` untouched.
- **Not verified:** a real Razorpay payment of ₹2 (one-time and the autopay upfront addon of 200 paise — Razorpay's minimum addon amount on the live account); the new payment design arm in a browser (the temp friend got the current design; code path same props); Marathi invite page (landing has no mr); MainPaywall / PreparationPaywall still show list prices (unchanged from R4); WhatsApp's own preview cache of an already-shared link.

**Production steps.** Backend + dashboard + landing deploy together (additive API; old pages keep working with `discount_rupees`). No migration. Then the admin steps above. The poster font files ship in the landing repo tree (`src/assets/fonts/og`), read from `process.cwd()` + `src/assets/fonts/og` (or `apps/landing/...` when started from the repo root); if they cannot be read the poster still renders with the bundled font (not verified on the production server).
