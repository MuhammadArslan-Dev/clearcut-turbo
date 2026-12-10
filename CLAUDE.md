# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Before Any Task

**Read `docs/DEVELOPMENT_RULES.md` first, before starting any task**, and follow it (reuse existing components/tokens, no new colours/patterns, i18n in en/hi/mr, verification workflow). Update it when you discover a new reusable pattern or convention. **Before reporting any change as done, run the break-it pass in `docs/DEVELOPMENT_RULES.md` §8.1.**

## Brand name (permanent, every repo and every piece of copy)

Write the brand as **"Clear Cutoff"** (two words, capital C and capital C) in anything a person reads: UI copy, translations (en/hi/mr), page titles, meta text, emails, notifications, docs, mock-ups, commit/PR text, replies. **Never "ClearCutoff", "Clearcutoff" or "clearcutoff"** as the visible name. This does not apply to things that are not prose and must stay as they are: domains and URLs (`clearcutoff.in`), repo/package/folder names, identifiers, env vars, file names, handles and emails. When you touch a string that has the one-word spelling, fix it in the same change.

## Git Workflow (permanent, all repos — frontend, backend, tools-backend, CMS, RN app, Astro)

- **One canonical repository per project. Never create extra copies** — no second clone, no `git worktree`, no backup/duplicate folder, no "-exp"/"-p75"-style workspace — as a shortcut. If one seems necessary, **ask the user first**.
- Work inside the existing canonical repo, **on a new dedicated branch per task**. Make and verify all changes (lint, typecheck, tests, build, and a real check for UI work) on that branch.
- Merge the finished, tested branch into the appropriate main branch; keep `main` clean and up to date with `origin/main`. **`origin/main` is the live, correct code** — pushing to `main` auto-deploys the backend, dashboard and Astro, so never push `main` without the user's explicit go-ahead.
- Delete the task branch (local and remote) after a successful merge and verification, when safe (`git branch -d`, never `-D` on unmerged work). Never delete a branch or repo holding unmerged or unverified work.
- **Ask for explicit approval before:** creating any copy/clone/workspace, merging repositories, deleting any repository, folder or data, or deploying to production. Approval in one context does not carry to the next.
- Uncommitted work must not sit only on one machine: commit it to a branch and push it before switching task.

## Repository Overview

`clearcut-master` is a **Turborepo + pnpm workspace** for ClearCutOff's web apps. It consolidates what used to be separate projects into one monorepo with a shared-package architecture — `apps/*` consume `@clearcut/*` packages instead of maintaining parallel copies of auth, API clients, state, design tokens, analytics, and UI primitives.

| Directory | Stack | Purpose |
|---|---|---|
| `apps/blog` | Next.js 16 (App Router), Tailwind v4, next-intl | Learner-facing content app — exam question banks, practice tests, blog content |
| `apps/dashboard` | Next.js 16 (App Router), Tailwind v4, next-intl, Amplitude, Sentry | Logged-in product — preparation, test series, exams, payments, onboarding, profile |
| `apps/landing` | Next.js 16 (App Router), Tailwind v4 + Radix UI + CVA, next-intl | Public marketing site — exam landing pages, pricing, onboarding, comparison pages |
| `apps/tools` | Next.js 16, static export (`output: "export"`), Tailwind v4 | Standalone browser tools (photo/signature resizer, age eligibility calculator, Syllabus Tracker — anonymous/localStorage by default, with an optional login-to-save for the Syllabus Tracker, see "Tools: Save for Future") deployed to Cloudflare Pages, fronted by a Cloudflare Worker at `clearcutoff.in/tools/*` — see "apps/tools deployment" below |
| `packages/*` | TypeScript, no build step (consumed as source via `exports` maps) | Shared code — see table below |

`apps/blog`, `apps/dashboard`, and `apps/landing` are Next.js 16 App Router with i18n via `next-intl` (`en` default unprefixed, `hi` under `/hi`, config in `packages/i18n`) and Tailwind v4. `apps/tools` is intentionally outside this — no `next-intl`, no CMS, no dashboard handoff; its only runtime backend use is the Syllabus Tracker's public syllabus reads plus the optional login-to-save (see "Tools: Save for Future").

**`apps/dashboard` is deliberately less integrated than the other two** — see "Dashboard is a partial consumer" below before assuming a shared package applies to it.

## Development Commands

```sh
pnpm install                    # install everything, from repo root
pnpm dev                        # start every app's dev server in parallel
pnpm --filter blog dev          # start just one app's dev server
pnpm --filter dashboard dev
pnpm --filter landing dev
pnpm --filter tools dev

pnpm build                      # production build, all apps (turbo run build)
pnpm lint                       # ESLint, all apps
pnpm typecheck                  # tsc --noEmit, all apps and packages
pnpm test                       # Vitest, all packages that define a test script

pnpm check:colors               # design-token guard (see below) — gate against baseline
pnpm check:colors:report        # human-readable audit of hardcoded colours
pnpm check:colors:update        # re-baseline (review the diff before committing)
```

Run a single package's tests directly: `pnpm --filter @clearcut/utils test`, or a single file with `pnpm --filter @clearcut/utils exec vitest run src/text-limit.test.ts`.

Copy `.env.example` → `.env` in each app before running anything; `.env` is gitignored. Each `.env.example` is heavily annotated with what breaks when a variable is missing — read it rather than guessing defaults.

`apps/landing`'s build fetches content from a live Payload CMS at build time (`apps/landing/src/lib/api/cms.ts`) — `CMS_URL` must point to a reachable instance or the build fails with `ECONNREFUSED`, regardless of code correctness.

**`next build` does not gate on TypeScript.** `apps/blog` and `apps/dashboard` both set `typescript.ignoreBuildErrors: true` in `next.config.ts`, so a green build says nothing about type correctness — only `pnpm typecheck` does. Don't treat a successful build as verification of a type-level change.

## Architecture — Shared Packages (`@clearcut/*`)

Every package uses a `"./subpath": "./src/file.ts"` `exports` map (no barrel files/`index.ts`) — import the specific module you need, e.g. `import { Overlay } from "@clearcut/ui/overlay"`, never a package-level default export. Packages have no build step; apps consume the TypeScript source directly.

| Package | Provides |
|---|---|
| `packages/analytics` | `AnalyticsProvider` — the single analytics entry point blog/landing mount once in their root layout. Currently wraps `LazyGTM` (GTM, loaded on first interaction per `constants.ts`). Adding GA4/Meta Pixel/Clarity means adding a component here and a var to `./env` — apps don't change. Every tracker self-gates via `isAnalyticsEnabled`; **don't wrap the provider in an app-level `{isProduction && …}` guard** — that's the drift this package exists to prevent. |
| `packages/api` | `createApiClient` (axios, client-side authenticated calls), `createFetchClient` (native `fetch`, for Server Components — Next's `fetch` cache/`revalidate` integration only works with real `fetch`, not axios), `errors` |
| `packages/assets` | `image-registry` — shared image path/asset constants |
| `packages/auth` | `createAuthFeature(config)` — a factory each app calls once (in its own `src/lib/auth.ts`) with app-specific `apiClient`/`apiBaseUrl`/`redirectBaseUrl`/`onEvent`, returning `AuthProvider`, `AuthModal`, `useAuthStore`, `useAuthModal`, `InlineAuthFlow`, `authApi`. Never import `@clearcut/auth` directly from app code — always through that app's `lib/auth.ts` (tools: `src/lib/toolsAuthFeature.ts`; it may also import the tiny pure modules `@clearcut/auth/token` and `@clearcut/auth/verification-events`). **The `Verification Sent` / `Verification Resent` events are defined once in `verification-events.ts`** — every OTP entry point (the three package screens and landing's own `StartAuthForm`) calls `trackVerificationSent` / `trackVerificationResent` instead of building the payload (`user_phone`, `verification_method`, `verification_mode: "SMS"`, `verification_purpose: "Login"`, plus the running `resend_count`). Sent fires only after the OTP-send API succeeded; a resend must never fire Sent. Tools has no Amplitude of its own beyond `src/lib/toolsAnalytics.ts` (lazy, login modal only). **`Authentication Outcome`** (`outcome: successful|failed`, `auth_method: phone_otp`, `failure_reason` only on failure) is also defined there (`trackAuthSuccess` / `trackAuthFailure`, once per verify attempt), and the optional `onIdentify` config calls each app's Amplitude `setUserId` with the backend user uuid — for a brand-new signup right after the OTP is sent, for everyone after a successful verify — so first-touch `initial_utm_*` (collected by the Amplitude web SDK, not by us) attaches to that user. **`Signed Up` is server-side only** (`AuthController::login()` → `AmplitudeService::track(AmplitudeEvent::SignedUp, …)`, backend repo; needs `AMPLITUDE_ENABLED=true` + `AMPLITUDE_API_KEY` there). Blog + landing use it with the default post-login redirect to the dashboard; tools passes `onAuthenticated` so login stays on the page. |
| `packages/design-tokens` | `tokens.css` — the single source for colors, typography scale, spacing, radius, shadows, z-index, breakpoints. All four apps `@import` it into their own `globals.css`. `tokens.css` requires each consumer to define `--font-latin` itself (and `--font-hindi` too, unless — like `apps/tools` — it has no Hindi content). |
| `packages/error-reporting` | SDK-agnostic page-error reporting: `redact` (token/OTP scrubbing for Sentry events), `not-found` (404 classification), `page-errors` (`createPageErrorReporter`), `when-idle`, `chunk-reload` (reload once on a stale-deploy chunk error, anti-loop 60 s), `legacy-polyfills` (`.at` for old phones), `noise` (Sentry `IGNORE_ERRORS` / `DENY_URLS`). Used by blog, landing, tools — see "Error tracking"; dashboard keeps its own copies |
| `packages/hooks` | Generic React hooks: `useIsMobile`, `useLockBodyScroll`, `useBackHandler`, `useScrollShadow` |
| `packages/motion` | Approved motion library (phase 79): `nibbu` (mascot), `loader` (`CCLoader`, 7 designs), `onboarding`, `enrollment`, `test/mini-test`, `test/flow`, `download`, plus `preview` (`MotionPreview` gallery). React + CSS Modules + inline SVG, no animation libs, `"use client"`. **Live in the preparation Topic Test only** (`MiniTest.tsx`: `TestIntro`, `OptionMotion`/`QuestionSlide`/`AnswerFeedback`/`StreakCombo`; `MiniTestResultMotion.tsx`: `TestResult`; flag `USE_MOTION_RESULT` in `PreparationShell.tsx`, old screen kept in `MiniTestResult.tsx`). Everything else is not wired into any flow yet; the gallery is the dev-only dashboard route `/animation-preview` (404 in production unless `NEXT_PUBLIC_ENABLE_MOTION_PREVIEW=true`). Its colours are approved artwork and excepted in `check:colors`; don't re-tone them |
| `packages/i18n` | `routing.ts` (canonical `next-intl` locale config — `en`/`hi`, `localePrefix: "as-needed"`) and `navigation.ts` (locale-aware `Link`, `useRouter`, etc.) |
| `packages/react-query` | `createQueryClient()` (SSR-tuned staleTime/gcTime/retry) and `ReactQueryProvider` (one client per component lifetime via `useState`) |
| `packages/state` | `createStore` (Zustand + devtools naming), `createPersistedStore` (+ localStorage, always `skipHydration: true`), `useHydrateStore` |
| `packages/ui` | Shared primitives (Radix + Tailwind + CVA): `button`, `card`, `chip`, `input`, `main-input`, `select`, `separator`, `skeleton`, `text`, `link`, `breadcrumbs`, `overlay`, `json-ld`, `links-list`, `page-not-found`, `site-footer`, `utils`, plus `icons/*`. `chip`/`breadcrumbs`/`select`/`skeleton`/`link` exist specifically as the replacements for the MUI Joy components that were removed. `site-footer` is the consolidated public-site footer (see below) used by blog, landing, and tools. |
| `packages/utils` | Pure functions: `text-format`, `text-limit`, `build-metadata` (shared Next.js `Metadata` builder), `highlight-text` |
| `packages/validation` | Shared Zod schemas: `common/phone`, `common/otp`, `common/pagination`, `features/auth/login`, `features/auth/otp-verify`. Used by landing only. |

### Dashboard is a partial consumer

`apps/dashboard` depends on only five shared packages — `@clearcut/ui`, `@clearcut/utils`, `@clearcut/i18n`, `@clearcut/react-query`, `@clearcut/design-tokens`. It does **not** use `@clearcut/auth`, `@clearcut/api`, `@clearcut/state`, `@clearcut/analytics`, `@clearcut/validation`, or `@clearcut/hooks`. It has its own parallel implementations:

| Concern | Blog / Landing | Dashboard |
|---|---|---|
| Auth | `@clearcut/auth` via each app's `src/lib/auth.ts` | `src/providers/AuthProvider.tsx` + `src/lib/auth-token-client.ts` — token in **both** localStorage and an `auth_token` cookie (middleware/server components need the cookie), cross-host handoff via a `?token=` query param |
| HTTP | `@clearcut/api` (`createApiClient` / `createFetchClient`) | `src/lib/api/client.ts` — `apiFetch` over native fetch with `fetchWithRetry`, a typed `ApiError`, and Sentry breadcrumbs per request |
| State | `@clearcut/state` factories | plain Zustand stores under `src/store/{course,dashboard,modal,onboarding}` |
| Analytics | `@clearcut/analytics` (GTM) | `src/lib/analytics/*` — Amplitude (`browser.ts` client, `server.ts` node), typed event names in `types.ts`, per-domain event helpers in `events/` |

When changing something cross-cutting, check whether dashboard needs the same change made separately. **Do not "fix" this by pointing dashboard at the shared packages without checking behavior** — the auth flows in particular are not equivalent (dashboard's is a token-handoff from another host, not an in-app modal login).

Two dashboard details worth knowing before you touch them:

- `src/lib/analytics/ANALYTICS_EVENT_CATALOG.ts` is **not imported anywhere**. It's a flat catalog of example `trackEvent(...)` calls documenting every event name and payload shape. Read it as the event reference; importing it would fire every event.
- `src/middleware/auth.ts` and `src/middleware/i18n.ts` are **dead code** — nothing imports them. The live edge logic is `src/proxy.ts`, and it does i18n routing only; the cookie-based auth redirect in `middleware/auth.ts` is not wired up.

### Next 16 renamed `middleware.ts` → `proxy.ts` (inconsistently applied here)

`apps/landing` and `apps/dashboard` use `src/proxy.ts`; `apps/blog` still uses `src/middleware.ts`. Both work in Next 16. When editing edge logic, check which file the app actually has rather than assuming.

### `apps/dashboard` i18n message loading

Unlike the other apps' single message file, dashboard's `src/i18n/request.ts` merges a base `messages/{locale}.json` with per-namespace files from `messages/{locale}/` (`testListContent`, `relatedContent`, `examType`, `onboarding` → namespace `Onboarding`, `modals`, `payment`). **Adding a new namespace file requires adding it to the `load()` list in `request.ts`** — dropping a JSON file into `messages/en/` does nothing on its own. Note the namespace key does not always match the filename.

### The `createPersistedStore` SSR-hydration pattern

Zustand's `persist` middleware reads `localStorage` synchronously during store initialization. On the server that's a no-op (no `window`), so SSR always renders default state — but the same module evaluation on the client *does* have `window` and runs before React's hydration pass, so the first client render can already diverge from what the server sent, which React reports as a hydration mismatch and tears down the tree to recover.

`createPersistedStore` always forces `skipHydration: true` to prevent that automatic read. The actual localStorage read then happens explicitly, once, via `useHydrateStore(useYourStore)` called from inside a mounted client component (typically the app's root theme/providers component) — by the time that `useEffect` runs, hydration has already completed, so there's no mismatch window. **Don't bypass this** by passing your own `skipHydration: false` or reading storage another way in the initializer — that reintroduces the exact bug this factory exists to prevent.

### MUI Joy has been fully removed

Historically `apps/blog` was built on `@mui/joy` + Emotion while landing was Radix + Tailwind, which blocked component sharing. **That split no longer exists** — `@mui/joy` is absent from every `package.json` and from `pnpm-lock.yaml`, and no source file imports it. All apps are Tailwind v4. Remaining `@mui/joy` mentions are historical comments (`packages/ui/src/breadcrumbs.tsx`, `chip.tsx`, `apps/blog/src/components/badge/free-badge.tsx`) plus one stale entry in `apps/blog/next.config.ts`'s `experimental.optimizePackageImports` list, which is a no-op for an uninstalled package.

`@emotion/react` and `@emotion/styled` are still direct dependencies of `apps/blog` and `apps/dashboard` — MUI's removal did not remove Emotion.

### Design-token guard (`scripts/check-hardcoded-colors.mjs`)

CI fails when a change introduces a **new** hardcoded colour instead of a token from `@clearcut/design-tokens`. It scans `apps/` and `packages/` for hex/rgb/hsl/oklch literals and Tailwind arbitrary colour classes (`bg-[…]`, `text-[…]`, …).

Because the audit found ~900 pre-existing literals, this gates against a **per-package baseline** in `scripts/hardcoded-colors-baseline.json` (currently blog 221, dashboard 525, landing 109, tools 14, packages/ui 1 — read the JSON for current numbers) rather than zero-tolerance — the count can only go down. Files matching `EXCEPTIONS` (icon assets, logos, chart palettes, third-party SDK colours) are reported separately and not counted. `packages/design-tokens/tokens.css` is the source of truth and is exempt by definition.

If your change legitimately raises a count, `pnpm check:colors:update` re-baselines — but that should be rare and deliberate; prefer adding a token.

### Tailwind v4 `@source` requirement

Any shared package whose components emit Tailwind utility classes (especially arbitrary-value classes like `text-[var(--color-brand)]`) must be added to **every** app's `globals.css` via `@source "../../../../packages/X/src/**/*.{ts,tsx}";` — Tailwind v4 only scans each app's own tree by default, and a missing `@source` line means those classes silently fail to generate (no build error, just missing styles).

Current state, which is **not uniform**: blog and landing list `packages/ui`, `packages/auth`, and `packages/utils`; dashboard and tools list only `packages/ui` (neither consumes auth). The files are `apps/blog/src/app/globals.css`, `apps/landing/src/styles/globals.css`, `apps/dashboard/src/styles/globals.css`, `apps/tools/src/app/globals.css`.

### Shared `SiteFooter` (`@clearcut/ui/site-footer`)

Blog, landing, and tools each used to maintain their own hand-rolled footer, and they'd quietly drifted (different WhatsApp icon artwork, blog missing `variant="combined"` on page links, and — the real bug — blog never passed a `LinkComponent` into `LinksList`, so its footer links silently ignored the `/hi` locale prefix). `packages/ui/src/site-footer.tsx` is the single replacement: it owns layout/behavior only, not copy — each app still supplies its own translated strings and its own locale-aware `Link` via the `LinkComponent` prop.

- Pass `LinkComponent` for any app with locale-prefixed routes (blog, landing). Omit it only for an app with no i18n routing at all (tools) — `LinksList` then falls back to plain `next/link`, which is correct there and wrong everywhere else.
- Pass `pageLinksBaseUrl` (an absolute origin) for a standalone app that doesn't host `/privacy-policy`, `/terms-and-conditions`, `/refund-policy`, `/contact-us` itself — e.g. `apps/tools` sets it to `https://clearcutoff.in` since those pages live on the main site, not in its own static export.
- `extraLinks` appends links after the standard four (landing uses this for its per-competitor "Alternatives" pages).

### `apps/tools` deployment (Cloudflare Pages + Worker)

`apps/tools` is a standalone static export (`output: "export"`, `basePath: "/tools/resizer"` in `next.config.ts`) deployed to Cloudflare Pages independently of the other apps, which stay on their own VPS deployment. A Cloudflare Worker (`apps/tools/worker/`, `wrangler.toml` routes `clearcutoff.in/tools/resizer` and `/tools/resizer/*`) sits in front of `clearcutoff.in` and proxies just that path prefix to the Pages deployment (`PAGES_ORIGIN` in `wrangler.toml`'s `[vars]`), leaving every other path on the main site untouched. Same pattern as the separate Astro repo's `/go/*` Worker (`Astro-marketing-clearcut/apps/go-marketing/worker` — see memory `reference_astro_marketing_project`).

Two things worth knowing if you touch this:
- `basePath` only prefixes the *links/assets* Next emits — it does not move the static export into a `/tools/resizer` subfolder. `out/` mirrors routes with no prefix (`/tools/resizer/htet` → file for `/htet`), so the Worker's `matchPath` strips the prefix itself before proxying upstream.
- The Worker deletes the `X-Robots-Tag: noindex` response header before returning it. Pages sets that header via `public/_headers` so the raw `*.pages.dev` URL doesn't get indexed as duplicate content — but that same header would ride along on every proxied response and de-index the real, indexable `clearcutoff.in/tools/resizer/*` pages if left in place.

**`TOOLS_DEPLOY.md` at the repo root documents the real production deploy path** (traced by hand 2026-09-19) and supersedes comments in `next.config.ts`/`syllabusTrackerUrl.ts` that describe a Pages Git-integration auto-deploy model — that model turned out to be wrong. Read it before touching deployment. `SYLLABUS_TRACKER_PLAN.md` holds the design for the Syllabus Tracker tool.

`apps/tools/worker` is its own npm project (own `package.json`/`tsconfig.json`, `wrangler dev` / `wrangler deploy`) — it is not part of the pnpm workspace's `apps/*`/`packages/*` glob and has no Turborepo task.

### Tools: Save for Future (login without leaving Tools)

The Syllabus Tracker keeps working anonymously on `localStorage` exactly as before. A visitor can additionally log in (phone → OTP, the shared `@clearcut/auth` modal) and tap **Save for Future** to store a tracker on their account (`user_syllabus_trackers`, `GET/POST/DELETE /tools/syllabus-tracker`, `auth:sanctum`). Rules that must keep holding:

- **Login never redirects.** `createAuthFeature({ onAuthenticated })` (see `packages/auth/src/screens/types.ts`) replaces the `window.location.replace(dashboard…)` in the OTP/Truecaller screens with a callback; omitting it (blog/landing) keeps the original redirect. `AuthProvider` is deliberately **never mounted in tools** — its mount effect redirects any logged-in visitor to the dashboard. `LoginCopy` (optional `AuthModal` prop) lets an app override the modal's title/subtitle/CTA/trial box without touching other apps' copy.
- **The account copy stores ids + progress only** (`user_syllabus_trackers`: `exam_id`, `root_navigation_id`, `navigation_id` — NULL means unscoped — and a `progress` JSON of done chapter ids per section). Exam/level/subject/chapter names, logo and order are derived from the *current* syllabus by `SyllabusTreeService` + `SyllabusTrackerMapper` and follow `?locale=en|hi|mr` on the tracker GET/POST, so a syllabus edit or new language needs no tracker migration. The public `/tools/syllabus/*` endpoints and the tracker mapping share that one service.
- **The login UI is lazy.** `toolsAuthFeature.ts` (axios, zustand, OTP screens) is only reachable through `ToolsAuthGate`, loaded with `next/dynamic` on the first login request, so the anonymous tracker's bundle never contains it. Tools' main bundle only imports `@clearcut/auth/token` (`toolsSession.ts`) and uses plain `fetch` (`lib/api/syllabusTrackerApi.ts`).
- **Server data never overwrites local data on its own.** Saving is explicit (button click, or a click that needed a login first and resumes after it) and never on chapter toggles. Loading a saved tracker is an explicit "Load" (with a confirm when it would replace a *different* local copy). Saving over an account copy that differs from local *and* that this browser didn't last write asks first (`cc-syllabus-tracker-synced-v1` remembers the fingerprint this browser last synced; `progressFingerprint()` compares progress independent of subject order).
- Session token = the shared `CSRF_TOKEN` localStorage key. In production tools shares the `clearcutoff.in` origin with landing, so a user who logs in from Tools is bounced to the dashboard if they later open Landing (landing's existing behaviour).
- Known dev-only cosmetic: the shared login modal's flag image uses `next/image unoptimized` with an absolute `/images/indian-flage.webp`, which ignores tools' `basePath` — it 404s under `next dev`/`*.pages.dev` but resolves in production (landing serves that path on the same origin).

### Design tokens: z-index, shadows, and app-level overrides

`packages/design-tokens/tokens.css` documents the *existing* stacking system rather than inventing a new one — every `--z-*` value is the exact number that was already in use at its call site when the token was introduced. Where two apps genuinely used different numbers for a similar-sounding role (e.g. `--z-sticky-header` vs. `--z-header-elevated`), they were kept as **separate tokens** — collapsing them would silently change one app's real stacking behavior. Don't merge z-index/shadow tokens across apps without direct evidence both sides are meant to be identical.

Each app imports the shared tokens **first** so its own later definitions win the cascade; `apps/dashboard` additionally has its own `src/styles/tokens.css`. This means the same token name can resolve differently per app — check the app's own CSS before assuming a token's value.

## Shared `tsconfig`

`tsconfig.base.json` at the repo root holds the options identical across every app/package (`target`, `module`, `moduleResolution`, `strict`, `esModuleInterop`, `skipLibCheck`, `isolatedModules`, `noEmit`). Every `apps/*/tsconfig.json` and `packages/*/tsconfig.json` does `"extends": "../../tsconfig.base.json"` and only overrides genuine per-file differences (`lib`, `allowJs`, `jsx`, `paths`, the `next` plugin, `types`). When adding a new package, extend the base rather than copying the full option list. All apps alias `@/*` → `./src/*`.

## Testing

Vitest, per-package (`vitest.config.ts` + `"test": "vitest run"` script) — not a single root test runner. `packages/utils` and `packages/state` have tests; `apps/blog` gained a minimal Vitest setup 2026-10-16 (its own `vitest.config.ts` with a `"@"` alias, since Vite doesn't read `tsconfig.json` paths) for `lib/sitemap/build-questions-sitemap-xml.test.ts` — see `docs/DEVELOPMENT_RULES.md` §10 before adding a second test file there. Every other package and the other three apps still have none. `pnpm test` (via `turbo run test`) runs whichever packages define the script and skips the rest — this is expected, not a misconfiguration.

**Verification is client-style, not happy-path:** test dead taps, retry request counts, double taps, failing networks, en/hi/mr at 390px, numbers against the DB, analytics, other callers of anything shared, and (backend) another user's token, duplicates and invalid input — see `docs/DEVELOPMENT_RULES.md` §8.1 for the checklist and the "Not verified:" reporting rule. Fix a defect class once, then add it to that list.

## CI

`.github/workflows/ci.yml` runs, on every push/PR to `main`: **lint → check:colors → typecheck → test → build**. The colour guard runs before typecheck because it's fast and gives the clearest failure message. The build step needs a `CMS_URL` repository secret pointing at a reachable Payload CMS instance for `apps/landing`.

**Pre-existing lint/typecheck backlog:** both `apps/blog` and `apps/landing` carry lint/type errors that predate CI (no `typecheck` script existed anywhere until CI was added). A red lint/typecheck check on an unrelated PR is more likely this backlog than a regression — confirm by checking whether the failing file was actually touched by that PR.

## Error tracking

**`apps/dashboard` has a real Sentry integration.** `src/lib/sentry/sentry-shared.ts` holds everything the three runtimes (browser via `src/instrumentation-client.ts`, node via `sentry.server.config.ts`, edge via `sentry.edge.config.ts`) must agree on: environment naming, `TRACES_SAMPLE_RATE` (10% prod / 100% local), and the ignore-list of non-actionable noise. Init is `enabled: Boolean(DSN)`, so an empty `NEXT_PUBLIC_SENTRY_DSN` is a clean no-op. `src/lib/sentry/sentry-api-client.ts` and `sentry-logger.ts` add per-request breadcrumbs and user context. **Change shared behavior in `sentry-shared.ts`, not in the three init files** — keeping them from drifting is the entire point of that module.

`SENTRY_AUTH_TOKEN` is only needed for production/CI builds; without it, production stack traces stay minified.

**Page-level 404/500 reporting is shared across dashboard, blog, landing and tools** (`packages/error-reporting`, no Sentry dependency — each app passes its own SDK). Rules: a 404 becomes a Sentry event only when it points at a defect (in-app navigation / same-site referrer → warning, external referrer → info; typed URLs, bookmarks and scanner paths like `/wp-login.php` are ignored; one issue per route shape); every event is scrubbed of `token`/`otp`/`code`/`password`… query values (`redact.ts`, applied in `beforeSend` and to `contexts.nextjs.request_path`); `error.tsx`/`global-error.tsx` report the ORIGINAL error. Dashboard keeps its own copy (`src/lib/sentry/report-not-found.ts`, `sentry-shared.ts`) — it is a deliberate partial consumer.

Blog/landing/tools are **inert until `NEXT_PUBLIC_SENTRY_DSN` is set** (blog/landing: server env; tools: a static export, so it must be set at BUILD time in the Pages build env; add `NEXT_PUBLIC_SENTRY_ENVIRONMENT=production` too). Once set, every public app loads the browser SDK only **after the page has loaded and the browser is idle** (`instrumentation-client.ts` → `whenIdleAfterLoad` from `@clearcut/error-reporting/when-idle` → the app's `lib/page-errors.ts` `loadSentry()`, the ONE init, with page-load tracing at `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, default 0.1). Web Vitals still arrive (Sentry's buffered PerformanceObserver); a 404/crash before idle loads it at once through the same loader. Dashboard keeps core Sentry eager (statically imported app-wide) but adds Session Replay after load + idle from its own chunk (`lib/sentry/sentry-replay.ts`). See docs/phases/17. **`instrumentation.ts` must live in `src/`** when the app dir is `src/app` — Next ignores a project-root copy (landing's sat at the root, so its server errors were never reported; fixed). `global-error.tsx` must be `src/app/global-error.tsx` (blog's copy under `[locale]/` was never picked up).

Note: `@sentry/nextjs` declares peer support for Next 13–15, not Next 16 (which blog, dashboard, and landing all run). It builds and typechecks clean regardless — re-verify after any Sentry version bump.

## Deployment (`nixpacks.toml`)

Only `apps/dashboard` has a Nixpacks deployment config (`nixpacks.toml` at repo root) — blog and landing have none, and `apps/tools` uses a completely different deployment path (Cloudflare Pages + Worker — see "apps/tools deployment" above). Three things about the Nixpacks config are easy to get wrong by copying a generic Nixpacks setup instead of reading it:

- The build context **must be the repo root** (where `nixpacks.toml`, `pnpm-workspace.yaml`, and `turbo.json` live), not `apps/dashboard` — the `workspace:*` `@clearcut/*` deps and the lockfile aren't reachable from inside the app subtree.
- It builds with `pnpm turbo run build --filter=dashboard`, deliberately not a bare `pnpm build` — building all apps would also build `apps/landing`, which fails with `ECONNREFUSED` in an environment without a reachable `CMS_URL`, for reasons unrelated to dashboard.
- Node and pnpm versions are pinned to match the rest of the repo on purpose: `nodejs_22` mirrors CI's Node 22, and install is a bare `corepack enable` (no `pnpm@latest` override) so it picks up the exact `packageManager` pin in the root `package.json` — bumping the pnpm version belongs there, not in this file.

## Key Backend / External Paths (not in this repo)

- **Laravel backend** (exam content, auth, payments): `NEXT_PUBLIC_API_URL`/`BACKEND_URL`/`API_URL` in blog/landing; `NEXT_PUBLIC_LARAVEL_MAIN_BACKEND` in dashboard — a single canonical var covering both client code (`lib/api/client.ts`, `lib/api/apiClient.ts`) and server code (route handlers, `lib/server-fetch.ts`), since Next.js exposes `NEXT_PUBLIC_` vars in both contexts. (Previously split across five differently-named vars holding the same value — consolidated August 2026.) **These base URLs must include the trailing `/api`** — dashboard's clients concatenate paths directly (`${BASE}/v1/auth-user`), and `app/api/auth/login/route.ts` reads the var with a non-null assertion and no fallback, so an unset value silently fetches `undefined/auth/login`.
- **Payload CMS** (landing's marketing content): `CMS_URL` in `apps/landing`.
- **Amplitude** (dashboard product analytics): gated on `NEXT_PUBLIC_AMPLITUDE_ENABLED === "true"`, so local runs don't pollute product analytics.

## Known open issues (flagged, not fixed)

- `--color-brand-dark` conflict: `#0053a2` in `packages/design-tokens/tokens.css` (canonical; landing + dashboard resolve to this) vs. `#006bd1`, which `apps/blog` shadows the same token name with. Preserved as `--color-brand-dark-legacy`. The same token name therefore renders two different blues depending on the app — unifying needs a design decision, not a patch. Don't confuse either with `--color-brand-hover` (`#006fdb`), a third distinct blue.
- `apps/blog/src/components/feature/language-modal.tsx`: the "Select App Language" section's selected-state styling checks `locale` (the route locale) instead of `appLanguage` (the store value) — a pre-existing bug, still present.
- `apps/blog` and `apps/dashboard` ship `typescript.ignoreBuildErrors: true`; removing it requires clearing the typecheck backlog first.
- Stray work-in-progress files exist under `apps/dashboard/src/app/[locale]` (e.g. `page copy.tsx`, `test/`, `sentry-example-page/`) — not part of the product surface.
