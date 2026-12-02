# Phase 146 — Dashboard build cache (pnpm store)

**Tickets:** (new, from user)
**Repos:** CM (`nixpacks.toml`)
**Branch:** `fix-dashboard-build-cache` — not pushed
**Created / start date:** 2026-12-02
**Status:** In Review — one-line change, not deployed

## 1. Problem / objective
Dashboard builds on Coolify #2 (Oracle, app `clearcut-dashboard`) take ~6 min of real work. Evidence: Coolify build log of deployment `18a73ea` (read 2026-12-02): Nixpacks mounts `--mount=type=cache,id=<uuid>-/root/local/share/pnpm/store/v3` for `pnpm install`, but pnpm is 10.33.0 and its store is `/root/.local/share/pnpm/store/v10`. So every deploy shows `reused 0, downloaded 1224` and ~85 s install. Nixpacks source (`src/providers/node/mod.rs`) hard-codes `PNPM_CACHE_DIR = /root/.local/share/pnpm/store/v3`.

## 2. Scope
- **In:** root `nixpacks.toml` `[phases.install] cacheDirectories` pointing at the v10 store.
- **Out:** app code, turbo/Next config, Coolify settings, other apps.

## 3. Implementation plan
- [x] Add `cacheDirectories = ["/root/.local/share/pnpm/store/v10"]` to `[phases.install]` (absolute path = mounted as is; replaces the provider's useless v3 entry).
- [x] Not added on purpose: `.next/cache` — Nixpacks' node provider already adds `<dir>/.next/cache` for every package.json with a `next` dependency (`find_next_packages` globs `**/package.json`, so `apps/dashboard/.next/cache` is already mounted; dashboard builds with `next build --webpack`, so the webpack cache there is reused). `.turbo` — turbo's key includes all dashboard source + env, so every dashboard commit is a miss; no gain.

## 4. Progress / completed changes
- 2026-12-02: `nixpacks.toml` edited. nixpacks CLI and Docker are not installed on this machine, so the Dockerfile was NOT generated locally.

## 5. Decision log
| Date | Question | Answer |
|---|---|---|
| 2026-12-02 | env `npm_config_store_dir` vs `cacheDirectories` | cacheDirectories: no hack (pnpm appends `/v10` to a store-dir, so pointing at the v3 mount would also work but is obscure) |

## 6. Blockers / risks
- A `nixpacks.toml` change matches the dashboard AND landing `watch_paths`, so one dashboard deploy and one landing deploy trigger when this reaches `main`. Landing's pnpm install is unchanged in behaviour only if it uses this same file (it does: root file); landing then also gets the v10 store mount (benefit, same safe semantics).
- Cache mount is a different filesystem from `/app`, so pnpm copies instead of hard-links files: install should still drop well below 85 s but not to the minimum.
- If the cache is ever corrupted: Coolify "Force rebuild without cache" / `docker builder prune`.
- First deploy after the change is cold (fills the cache).

## 7. Dependencies / packages added
None.

## 8. Tests and verification
- [ ] Generated Dockerfile checked: not possible locally (no nixpacks/Docker). Expected line: `RUN --mount=type=cache,id=<uuid>-/root/.local/share/pnpm/store/v10,target=/root/.local/share/pnpm/store/v10 pnpm install --frozen-lockfile`.
- Verification recipe: deploy 1 (cold) then deploy 2 with a trivial dashboard change. In the deploy-2 log `pnpm install` should say `Progress: resolved 1224, reused ~1224, downloaded 0` and `Done in` ~15-30 s (was 1m25s). Compare Coolify duration.
- [ ] **Not verified:** real Nixpacks output; real savings; that the Next webpack cache mount is active on the server (look for `--mount=type=cache,...apps/dashboard/.next/cache` in the build step); whether Coolify "disable build cache" is on.

## 9. Next steps / rollback
Rollback: `git revert <commit>`. Remaining options (not done): Coolify concurrency/queue settings and "skip deploy if newer commit queued"; Railpack (Nixpacks is deprecated); build the image in GitHub Actions and deploy the image; more CPU (server has ~2 cores).
