# Phase 144 — Notes download stays inside the app (with the motion download animation)

**Tickets:** (new, from user — screen recording 2026-12-02 11:13)
**Repos:** CM (apps/dashboard, packages/motion) · RN (no code change needed for the fix; optional hardening described in §3)
**Branch:** `phase-144-in-app-download` (from origin/main) — not pushed
**Created / start date:** 2026-12-02
**Status:** In Review — web/JS side built and browser-tested; WebView behaviour and iOS need a real build (see §6)

---

## 1. Problem / objective
In the React Native app, tapping **Download PDF** (or **View Notes**) on a topic's Notes card throws the learner out of the app into Chrome, shows a blank "Downloading notes…" page, then a deep link drops them back at the app splash and the Learn tab. They lose their place (the topic they were reading). Wanted: the download happens inside the app, with a proper state animation, and the learner is never sent out.

### Evidence — frame by frame (`screen-20261202-111341-….mp4`, 19.9 s, 570x1280; contact sheet saved in `Downloads\in-app-download\video-contact-sheet.png`)
| Time | What is on screen |
|---|---|
| 0-1 s | App, Learn tab, HTET Level 2 card; user taps the course, Target tab opens |
| 2-4 s | Course tab, chapter "William Wordsworth", topic list; user opens "The Tables Turn" |
| 4-5 s | Topic page: video + **Notes card** ("Detailed Notes", PDF icon, `View Notes`, `Download PDF`) |
| 6 s | **Chrome (Custom Tab) opens over the app**, address bar `apptest.clearcutoff.in/api/v…` (the backend, not the app) |
| 7-8 s | Blank white page, small spinner, text "Downloading notes…" |
| 9 s | App splash (blue Nibbu logo): the app is brought back through the `clearcutoffapp://` deep link and starts again |
| 10-14 s | White screen, then "Getting your prep ready…" loader (cold re-load of the dashboard) |
| 15-19 s | Learn tab again. The topic the learner was on is gone |

## 2. Scope
- **In:** the Notes card Download / View buttons in the RN WebView; the web path (desktop, phone browser) gets the same animation; failure/retry state; en/hi/mr copy.
- **Out:** backend changes; iOS file saving (no iOS build is shipped yet); PYQ/paper PDFs (they use `note.link`/`openPdf` and never touched this code path); a native PDF viewer.

## 3. Root cause (read from code)
1. `apps/dashboard/.../RelatedContent/Content.tsx` `downloadFromBackend()` — when `window.ReactNativeWebView` exists it does `window.open(<backend>/v2/preparation/open-note/{id}?token=<login token>&filename=…, "_blank")`. `handleView` also routes to this in the app.
2. RN `components/AppWebView.tsx` uses `setSupportMultipleWindows` + `onOpenWindow` → `Linking.openURL(targetUrl)`. That hands the URL to the OS browser (Chrome) = the exit seen at 6 s.
3. Backend `PreparationController::openNote` (no `serve`) returns a small HTML page "Downloading notes…" that clicks an `<a download>` and after 2 s sets `location = clearcutoffapp://` to pull the learner back. That is the blank page at 7-8 s and the app restart at 9 s (the deep link re-launches the app).
4. Side findings: the login token travels in the URL (already the case, see phase 42); the old failure path used `react-toastify` but **no `ToastContainer` is mounted** in the dashboard, so a failed download showed nothing at all.

The RN app has no `expo-file-system` / `expo-sharing` / PDF viewer installed. `react-native-webview` 13.16.1 (Android) however already sets a `DownloadListener` that saves any normal http(s) URL answering with `Content-Disposition: attachment` through Android `DownloadManager` into Downloads, with a system "Download complete" notification, and without leaving the app. It does NOT handle `blob:` URLs. (iOS: only `onFileDownload`, which the app does not set.)

## 4. Options
| | What | Native build? | Both RN + browser? | Verdict |
|---|---|---|---|---|
| A | Dashboard fetches blob with progress, saves via `<a download>` | No | Browser yes; **RN Android no** (`blob:` unsupported by DownloadManager) | Used for browsers only (already the desktop path) |
| B | RN bridge: dashboard posts `{type:"DOWNLOAD_FILE"}`, RN downloads with `expo-file-system` (native progress) then share sheet / viewer | **Yes** (`expo-file-system`, `expo-sharing` are new native modules) | RN only | Best long-term UX and the only iOS answer; needs the user's go-ahead to build |
| C | **Picked.** Browsers: option A with the motion animation (real progress). RN Android: the dashboard starts the download in a hidden `<iframe>` pointed at the existing `open-note?…&serve=1` URL → the WebView's own DownloadManager listener saves it; the page shows the same animation (indeterminate, then "Download started — open it from your notifications"). Zero native change, works with the installed build once the dashboard is deployed | **No** | Yes | Chosen; B stays as a follow-up for in-app progress + iOS |

Why a hidden iframe and not `location.assign`: if the server answers an error page, `location.assign` would replace the whole app; inside an iframe the error stays invisible.

## 5. Animation spec (reuse `@clearcut/motion/download`, no new visuals)
States of the Download button in the Notes card, via `DownloadCard variant="button"` (morph pill, existing CSS):
- idle: the existing plain "Download PDF" link (unchanged look)
- preparing: ring/dots spinner + "Preparing your PDF…" until first byte
- downloading: fill bar with real percent (browsers); RN Android: indeterminate dots (no progress is available from DownloadManager)
- done: check draws, green; browsers "Downloaded" (tap re-downloads); RN: "Download started" with the hint line "Open it from your notifications"
- error: shake + red "Retry"; tap retries (+1 request, no auto retry; a 4xx is not retried)
- reduced motion is already handled in `download.module.css`
- the slot keeps a fixed height, so the card does not jump; double taps are ignored while busy; `done` returns to idle after 4 s
- Copy: new `DownloadCard` prop `labels` (optional, English/Hindi defaults stay for any other caller); dashboard passes en/hi/mr strings from `messages/*/relatedContent.json` (`studyTabs.notes.download.*`), sentence case.

## 6. Analytics, failure cases, risks
- Analytics: reuse `Notes Downloaded` (existing properties). Fired once per attempt, at the moment the download actually completes (browser) or is handed to the system (RN). No new event.
- Cases: offline / 4xx / 5xx / expired token → error state + Retry; hung request → Cancel (ring button) aborts the fetch; unmounting aborts; Back button: nothing is pushed on history (no modal), so Back leaves the page as before.
- Large file: browsers hold the file in memory (same as before; notes are a few MB).
- ⚠️ Token in the URL for the RN path (existing, now only inside the app's own WebView, not Chrome). Proper fix = short-lived one-time download URL from the backend (decision for the user, needs backend work).
- ⚠️ Not testable on the phone before deploy: the installed release build loads the live dashboard.
- Needs native build / user decision: option B (RN bridge + expo-file-system + expo-sharing, new native modules → new Play Store build; BUILD_GUIDELINES incremental build, user approval); iOS.

## 7. Dependencies / packages added
None.

## 8. Tests and verification
- Phone repro (Pixel-class Android 15, installed release build versionCode 15, live dashboard): tapping Download PDF made the app fire `START u0 {act=VIEW dat=https://apptest.clearcutoff.in/... cmp=android/com.android.internal.app.ResolverActivity} from uid 10307` (the app itself, via `Linking.openURL`) = the system "Open with: Chrome / Browser" chooser over the app. Evidence: `Downloads\in-app-download\logcat-start-intent.txt` (token redacted), `s4.png`.
- `pnpm --filter dashboard typecheck`: no new errors (Content.tsx line 93 `VideoConcept` error is pre-existing). eslint on Content.tsx clean. `pnpm check:colors`: no new colours.
- Playwright 390px (logged-in session, route interception for tests only): idle / preparing / done screenshots, card height unchanged; double tap = 1 request; 500 = red "Try again", Retry = exactly +1 request; hung request + Cancel returns to idle with no error; download event fires with the right file name; `Notes Downloaded` still fired once (code path unchanged, after success).
- RN WebView simulation (injected `window.ReactNativeWebView`): `window.open` calls = 0; exactly 1 request, type `document` (hidden iframe) to `open-note/{id}?...&serve=1`; page URL unchanged; green "Download started" + hint line, en and hi (screens in `Downloads\in-app-download\`), desktop 1280 ok.
- [ ] **Not verified:** real Android WebView saving the file through DownloadManager (needs the dashboard deployed, the installed release build cannot load local code); Marathi rendering in the browser (the mr locale is not routable on localhost, strings checked as JSON only); iOS; token-in-URL hardening; slow-network streaming progress (route.fulfill sends the body at once, so only the preparing and done states were seen).

## 9. Progress log
- 2026-12-02: investigation + plan (this file).
- 2026-12-02: built: `RelatedContent/Content.tsx` (hidden-iframe save in the app, real-progress fetch in browsers, motion `DownloadCard`), `packages/motion/src/download/DownloadCard.tsx` + css (`labels`, `compact`, additive), `messages/{en,hi,mr}/relatedContent.json` (`studyTabs.notes.download.*`). RN repo: no change needed.
- Optional RN hardening (needs a new build, not done): in `AppWebView.tsx` `handleOpenWindow`, never `Linking.openURL` the backend note URLs; later option B (bridge + expo-file-system/expo-sharing).

## 10. Phase 144b - animation redesign + file name (2026-12-02)
User feedback after phone test: download works, animation felt flat; saved file was `notes.pdf`.
- New `@clearcut/motion/download` `DownloadAction` (+ `action.module.css`): ONE 48px tap target. idle pill -> (press scale .97, 100ms) circle via clip-path -> ring: arrow drops into a tray on a loop + travelling arc (indeterminate, never a fake percent) or real fill when Content-Length is known -> ring closes, check draws (stroke-dashoffset), 8-dot burst, ring pulse -> circle gives way to a result row (file icon, title, hint, `Open` only where a real open exists = browser object URL) -> back to idle after ~4.8 s by cross-fade. Error: soft 380ms shake + red pill + "Try again". Only transform/opacity/clip-path; reduced motion = cross-fades only (no burst/spin/shake). Tokens only.
- Copy (en/hi/mr, `studyTabs.notes.download.*`): saved / savedHint (app), done / doneHint (browser), open, preparing (screen-reader), retry, cancel.
- File name: `toPdfFileName(topic)` strips `/ \ : * ? " < > |` and control chars, collapses spaces, max 80, keeps Devanagari, falls back to `notes`. Used for the browser `a.download` and for the `filename` query param of the app path.
- Backend finding: `openNote` ignores `filename` and builds the name from the topic with `preg_replace('/[^\x20-\x7E]/','')` (strips every non-ASCII char), so a Hindi-only topic becomes `notes.pdf` and the response has no `filename*`. RN webview's own URLUtil already parses `attachment; filename="x"; filename*=UTF-8''...` (that order). Backend patch needed (not done, other repo): see the report.
