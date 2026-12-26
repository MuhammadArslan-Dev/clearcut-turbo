# Phase 186 — HTET PYQ PDFs: viewer, answer key behind OTP, stay-on-page login

**Tickets:** (new, from user)
**Repos:** CM (apps/landing) · BE (clearcutoff-main-backend) · CMS (clearcut-cms, read only until decided)
**Branch:** not created yet (see decision D1) — not committed, not pushed
**Created / start date:** 2026-12-26
**Status:** Blocked – Decision — investigation done, plan below, waiting for the user to review and answer section 5

---

## 1. Problem / objective
On the HTET landing pages (phase 185) the Question Paper and Sample Paper buttons should open the real PDF in an in-app viewer, and a third button, Answer Key, should ask for OTP and then open (and allow download of) the answer key PDF. Login from the landing page must keep the user on the same page instead of redirecting to the dashboard. Level 3 first; Levels 1 and 2 stay compatible. Source of truth: the `pyq_pdf` data of the `exams` table.

## 2. Scope
- **In:** read `pyq_pdf` data, Question/Sample/Answer Key buttons on the existing HTET paper pages, PDF viewer (desktop + mobile), OTP gate for the answer key through the existing auth + OTP system, protected answer key delivery, stay-on-page login, tests, go-live through the normal deploy.
- **Out:** design changes to the landing pages, other exam levels' data entry, unrelated auth refactors, changing dashboard login behaviour anywhere else.

## 3. What the investigation found (2026-12-26, read only)
| Finding | Detail |
|---|---|
| Where `pyq_pdf` lives | The local MySQL `exams` table has **no** `pyq_pdf` column. Backend keeps it in `exam_contents` (`type = pyq_pdf`, one row per exam, JSON in `metadata`), filled by `ExamRepository::syncPyqPdf` from BigQuery. The CMS (Payload) `exams` collection has a `pyq_pdf` JSON field, marked "not provided by the current backend export; reserved". The landing app reads the CMS |
| JSON shape (after the user's re-sync, 2026-12-26 20:54) | `Level → [Subject →] Year → { question_paper: {file, name}, answer_keys: { SAMPLE: {file, name}, SOLVED: {file, name} } }`. `answer_keys` was a list before, now an object keyed `SAMPLE` / `SOLVED`. Level 1: year directly. Level 2 and 3: subject then year |
| Local data | Level 1 and 2: question papers are real S3 URLs, `SAMPLE`/`SOLVED` are still placeholders (`*_PDF_URL`). Level 3: only Political Science 2026, and all three files (question paper, `SAMPLE`, `SOLVED`) are real URLs |
| URLs | Public S3 bucket (`cc-teaching-content-ind`, `PYQs/HTET/...`). Anyone with the link can download, so OTP alone cannot protect an answer key stored there |
| Existing viewer / flow | Dashboard has `downloadable-content/pages/paper-page.tsx` (reads `examContents` type `pyq_pdf`). Landing has the OTP **screen** from phase 185 (no network) |
| Landing auth | `@clearcut/auth` `createAuthFeature({ onAuthenticated })` already supports "login without redirect" (used by Tools). Landing's `AuthProvider` redirects a logged-in visitor to the dashboard on mount, which is the behaviour to suppress on these pages |

## 4. Implementation plan (nothing started)
- [ ] 1. Data: one server-side loader that reads `pyq_pdf` (source per D2), normalises Level/Subject/Year, no hardcoded URLs, ignores placeholder values (`*_PDF_URL`) so incomplete levels simply show no button.
- [ ] 2. Backend: public endpoint returns question paper + sample paper links only. New `auth:sanctum` endpoint for the answer key that returns a short-lived signed URL (or streams) after OTP login; answer key links are removed from every public payload. Feature test with a second user's token and no token.
- [ ] 3. Viewer: reuse the existing dashboard viewer approach if it is a shared component, else one shared viewer in `packages/ui` (sheet/modal on mobile, modal on desktop), download button only for the answer key.
- [ ] 4. OTP gate: replace the phase 185 "not open yet" screen with the real `@clearcut/auth` flow using `onAuthenticated` to stay on the page and resume "open answer key".
- [ ] 5. Stay-on-page: suppress the landing dashboard redirect only on the HTET paper / answer key routes; dashboard handoff afterwards unchanged.
- [ ] 6. Break-it pass: unauthenticated, invalid OTP, expired OTP, direct PDF URL, double tap, mobile 390px, en/hi, other landing pages and Tools login unchanged.
- [ ] 7. Go live (separate approval, see D5).

## 5. Decision log (questions for the user)
| # | Question | Answer |
|---|---|---|
| D1 | The phase 185 URL move (`/teaching/htet/Pyq-answer_key`) is still uncommitted on `feat/htet-teaching-url` and this work builds on the same pages. Commit and merge that first, then branch from main? | 🛑 open |
| D2 | Source of truth: backend `exam_contents` (has the data today) or the CMS `exams.pyq_pdf` (field exists but says "not provided")? Is the Level 3 data you mention in production, and in which of the two? | 🛑 open |
| D3 | Sample Paper key | Answered by the data: `answer_keys.SAMPLE` is the sample paper (name e.g. "Sample A"), `answer_keys.SOLVED` is the answer key behind OTP. Confirm that Sample is public and only Solved is gated |
| D4 | The answer key files are in a public S3 bucket. To make "no direct URL access" true they must move to a private bucket (or private prefix) and be served by signed URLs. Can the answer key PDFs be moved/re-uploaded, or should I only hide the link and accept that the S3 URL, if guessed, still works? | 🛑 open |
| D5 | Go live: pushing main auto-deploys backend, landing and dashboard (dashboard server disk not checked yet). I will ask again with the exact commits before pushing | 🛑 at the end |
| D6 | "Aesthetic exams" in the brief: I read it as HTET. Correct? | 🛑 open |

## 6. Blockers / risks
- ⚠️ Without D4 the OTP only gates the link, not the file.
- ⚠️ Landing build needs `CMS_URL`; if CMS is the source the field must be populated and synced there.
- ⚠️ Signed URL expiry vs. viewer reload, and download of a signed URL on iOS Safari need a real device check.

## 7. Dependencies / packages added
None decided yet (a PDF viewer library may be needed on landing if the dashboard one is not shareable).

## 8. Tests and verification
- [ ] Baseline measured on the OLD code
- [ ] Break-it pass (DEVELOPMENT_RULES §8.1)
- [ ] **Not verified:** all, nothing built yet

## 9. Next steps
Get answers to D1 to D4 and D6, then branch and start with step 1.

## Status 2026-12-26: built, tested locally, NOT pushed

Decided with the user: use the browser's own PDF viewer (no pdf.js); levels or years with no data show "Coming soon"; Level 3 only is switched on (`HTET_PDF_LEVELS`).
- Backend branch `feat/htet-pyq-pdf` (uncommitted): `GET /api/v2/htet/pyq` (list, no URLs), `GET /api/v2/htet/pyq/file/{question|sample}` public stream, `GET /api/v2/htet/pyq/file/key` `auth:sanctum` stream. 8 tests pass on sqlite.
- Frontend branch `feat/htet-teaching-url`: `HtetPdfActions` (3 buttons, desktop iframe, phone new tab), `HtetPdfViewer`, `lib/api/htetPyq.ts`, `lib/htetAuth.ts`, `shouldStayOnPage` gate in `@clearcut/auth`, path-aware config in `apps/landing/src/lib/auth.ts`, blocking first-paint script skips HTET Pyq paths.
- Found in testing: the login modal opens with `useAuthStore().goToLogin()`, not the modal store (fixed).
- Known limits: S3 objects are public (answer key not truly private until moved to a private bucket); Escape does not close the viewer while focus is inside the PDF; phone flow after OTP asks for one more tap on Answer key (a new tab opened without a tap is blocked).

## Update (data-driven list, native viewer)

- The list is built only from the backend `/api/v2/htet/pyq` data: all three level tabs always show, a level without files shows "Coming soon", years and subjects appear only when they have a file, and each row shows only the Paper, Solve and Sample buttons whose file exists. No hardcoded years or subjects.
- The custom iframe viewer is gone. Paper and Sample are plain links that open the PDF in a new tab with the browser's own viewer. Solve needs the OTP login on the same page, then opens a 2 minute signed backend link (`file/key-link`) in a new tab.
- `/{level}` opens on the newest year with files. A typed year for a level with no files redirects to that level.
- Known limit: the S3 bucket is public, so the real file address is only hidden, not private, until the bucket is private.
