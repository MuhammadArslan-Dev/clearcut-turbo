# Phase 147b - Dashboard side of the secure buy link (`?lc=` one-time code)

Branch `phase-147b-checkout-link-exchange` (from origin/main). Backend half: phase 147 (`POST /api/v2/auth/checkout-link/exchange`).

## Design

Link: `https://app.clearcutoff.in[/hi|/mr]/payment/initiated?exam_id=<group_code>&course_name=..&source=..&lc=<CODE>`. `lc` is short-lived, single-use, user-specific, NOT a token.

1. **Strip before the page exists** - `src/proxy.ts`: if `lc` is in the query, answer 307 to the same URL without `lc` and put the code in a 120 s cookie `cc_lc` (Path=/, SameSite=Lax, Secure on https, `Referrer-Policy: no-referrer`, `no-store`). The page, Amplitude, GTM, Clarity, Meta Pixel and Sentry therefore never see `lc` in `location`. A scanner/preview that only GETs follows the redirect, gets a cookie it discards, and consumes nothing.
2. **Exchange by POST from page JS** - `src/lib/checkout-link/exchange.ts`, called from `AuthProvider`'s effect: reads and deletes the cookie (fallback: reads `lc` from the URL and `history.replaceState`s it away), then `POST {NEXT_PUBLIC_LARAVEL_MAIN_BACKEND}/v2/auth/checkout-link/exchange` `{code}` (plain fetch, no Authorization, no credentials, 15 s timeout, no retry). Success body `data.token` -> `setAuthToken` (same localStorage + cookie as `?token=`), then the normal bootstrap (`/v1/auth-user`) runs.
3. **No race with protected routes** - `AuthProvider` keeps `tokenReady=false` while the step runs, so `ProtectedPage` keeps its loading state, nothing calls the API, and nothing redirects to login. (`?token=` avoids the race because setAuthToken is synchronous; this step is async.)
4. **Once only** - the step is a module-level promise (StrictMode double effects and effect re-runs share it) plus a `sessionStorage` marker `cc_lc_used` holding a hash of the code (a reload that still has the code does nothing).

## Behaviour per case

| Case | Result |
|---|---|
| No `lc` | unchanged flow (one extra render tick) |
| No session, valid code | 1 POST, token stored, payment page of `exam_id` opens logged in |
| Invalid / expired / used (400), 422, 429, 5xx, network error, timeout, bad body | 1 POST, no retry, calm screen "Link expired - This link has expired. Sign in to continue." + Sign in (to https://clearcutoff.in) in en/hi/mr (`payment.checkoutLink.*`) |
| Valid session already present (same or different user) | the code is NOT exchanged (it would be consumed and could switch accounts). `lc` is only stripped; one `GET /v1/auth-user` probe (plain fetch) confirms the session |
| Stale/rejected session (probe 401) | old token cleared, then the exchange runs as "no session" (emailed learners often hold a 10-day-old token) |
| Probe offline/5xx with a session | session kept, no exchange |
| Malformed `lc` (not `[A-Za-z0-9._~-]{6,256}`) | stripped, no request |

Limitation: the target user of a code cannot be known before consuming it, so with a valid session of ANOTHER user the link opens the current user's session (the `exam_id` may then show the page skeleton, as before). The Sign-in button has no return URL (landing has no return-target parameter), so after login the learner lands on the dashboard.

## Security notes

- The code lives in: the incoming edge request line (Traefik/Coolify access logs still see it once; single-use + short TTL covers that), a 120 s cookie, a JS variable. Never in analytics, Sentry (`lc` added to `SENSITIVE_PARAMS` in `sentry-shared.ts`, covers URLs, breadcrumbs, spans, transactions), history, localStorage or logs. The sessionStorage marker is a hash.
- The cookie is readable by page JS (it must be); XSS exposure equals the token already in localStorage and lasts 120 s.
- Hindi/Marathi wording is mine: needs native review.

## Tests

- Unit (vitest, 22 new in `src/lib/checkout-link/*.test.ts`): split/strip `lc`, shape validation, hash, cookie parse, Sentry redaction of `lc`, step: one POST even when called twice, cookie deleted, URL-fallback strip, valid session never exchanges, offline probe, 401 stale session replaced, 400/422/429/500, network error, body without token, reload with used code. `pnpm --filter dashboard test`: 176 passed.
- Browser (Playwright, own isolated contexts, route interception for the exchange only, fixture token reused for the success path, never printed), `next dev` (StrictMode): invalid en/hi/mr at 390, en at 1280, 429, network abort: 1 exchange request each, notice shown, no horizontal overflow, URL clean. Success slow (3 s: loading skeleton shown meanwhile), success 1280, success hi, already logged in (exchange NOT called), stale session (exchange called once): final URL has no `lc`, 1 exchange max, HTET payment page rendered (screenshot checked), `lc` not in any non-exchange request, no token in any URL. Only localhost requests were made (no analytics host loaded in dev).
- Edge: `curl` shows 307 + `Set-Cookie cc_lc` + clean `Location` for en/hi, malformed code stripped without cookie.
