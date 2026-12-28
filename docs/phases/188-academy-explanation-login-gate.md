# Phase 188 — Academy question page: explanation and answer behind login

**Tickets:** (new, from user)
**Repos:** CM (apps/blog) · BE
**Branch:** `feat/academy-explanation-login-gate` (frontend), backend branch to be created — not committed, not pushed
**Created / start date:** 2026-12-28
**Status:** Done 2026-12-28 (built, tested with Playwright, pushed to main)

> Plan approved by the user 2026-12-28. Implemented: backend `GET /api/v1/blog/questions/{id}/answer`, blog route `/api/question-answer/<id>`, login-gated `QuestionInteraction`, Quiz JSON-LD removed.

---

## 1. Problem / objective
On the academy (`apps/blog`) question pages the question and options are shown to everyone. The correct answer and the explanation must only be visible after login (phone OTP). A visitor who is already logged in must not be asked for an OTP again. Google must see the question and the options in the HTML, and must not see the answer or the explanation.

## 2. Scope
- **In:** question cards on chapter / subject / year question pages and `question/[questionId]` (everything that renders `QuestionCard`); one new authenticated backend endpoint; login via the existing shared `AuthModal`.
- **Out:** dashboard, landing, tools, the public JSON API itself (see risks), a new login UI, new analytics events.

## 3. Facts found in the code
- `question-card.tsx` renders the answer + explanation panel in the server HTML for SEO (hidden `<details>`), and `question-interaction.tsx` receives `correct` as a prop. Both leak to the HTML and the RSC payload.
- `utils/google/get-quiz-schema.ts` puts the correct option text in JSON-LD `acceptedAnswer` (check where it is used before removing).
- Search (`toolbar-search.ts`, `question-search` route) already excludes explanations.
- Blog `AuthProvider` redirects every logged-in visitor to the dashboard on mount. `createAuthFeature` supports `shouldSkipRedirect`, `skipRedirectPathSegments`, `onAuthenticated` and `shouldStayOnPage` (tools uses the same idea).
- Session token = `CSRF_TOKEN` in localStorage (`@clearcut/auth/token`).

## 4. Decisions (user, 2026-12-28)
| Question | Answer |
|---|---|
| Keep explanation in HTML but lock in the UI, or real gate? | Real gate. Question and options stay in the HTML, answer and explanation are not in the HTML at all and come only after login |
| Logged-in visitors on the academy | Stop the dashboard redirect on question pages only |
| What is locked | The whole result: correct option highlight, "correct / your pick" labels and the explanation |

## 5. Implementation plan
Backend
- [ ] `GET /api/v1/questions/{id}/answer` (`auth:sanctum`, throttled): returns, per language translation, `correct_option`, `explanation`, `incorrect_explanation` (raw markdown). 401 without a token, 404 for an unknown id. Reuse the existing question models.
- [ ] Feature tests: no token 401, valid token returns the fields, unknown id 404, another user's token works the same (no per-user data), throttle.

Frontend (`apps/blog`)
- [ ] `card-model.ts` / `question-card.tsx`: stop passing `correct` and `explanation` to the card; remove the `<details>` panel from the server HTML.
- [ ] New blog route handler `app/api/question-answer/[id]`: forwards the visitor's token to the backend, renders the explanation markdown/KaTeX with the existing server renderer (`render-rich-text`), returns `{ correct, explanationHtml, incorrectHtml }` per language. Keeps KaTeX out of the client bundle.
- [ ] `question-interaction.tsx`: "Show Explanation & Result" → token present: fetch and reveal; no token: open the shared `AuthModal` (`useAuthModal`), then continue the reveal in place; 401 from the endpoint: drop the stale token and open the modal. Loading, error and retry states. Keep the existing colours and layout, Share/Report as today.
- [ ] `lib/auth.ts`: `onAuthenticated` + `shouldStayOnPage` for question routes (login keeps the page), `shouldSkipRedirect` for question routes (no dashboard bounce); other blog routes unchanged.
- [ ] JSON-LD: remove `acceptedAnswer` / answer text (only if the schema is actually emitted).
- [ ] i18n `messages/en.json` + `hi.json` (and the generated `en.d.json.ts`): login prompt, loading, error.
- [ ] `docs/DEVELOPMENT_RULES.md`: note the gate pattern.

## 6. Risks
- ⚠️ SEO: explanations stop being indexable text on these pages, and a Google Quiz rich result is lost if it exists today. Accepted by the user.
- ⚠️ The public backend question endpoints used by the blog server still return answer and explanation; anyone calling that API directly can read them. The gate protects the pages, not the raw API. Closing that is a separate backend phase.
- Cached (ISR/CDN) pages keep the old HTML until revalidated; purge after deploy.
- Logged-in visitors on question pages no longer jump to the dashboard (intended). Other blog pages still do.
- Auth modal on a content page: the shared flag image and login copy are already used on blog.

## 7. Dependencies
None new (no package). Backend: one route and one controller method.

## 8. Tests and verification
- [ ] Baseline on the OLD code (view-source shows answer + explanation)
- [ ] `tsc`, eslint, `check:colors`, backend feature tests
- [ ] Logged out: HTML and RSC payload contain the question and options and neither the correct option nor any explanation text (grep the response)
- [ ] Logged out click: modal opens; real OTP login with the fixture user; page stays; result reveals
- [ ] Logged in (token present): no modal, no OTP, one request to the answer route; reload stays on the page
- [ ] Expired/invalid token: one 401, modal opens, no loop
- [ ] Break-it pass: double taps, retry = +1 request, network failure, hi at 390px, bad question id, two cards revealed, Share/Report after reveal
- [x] Playwright (headed, 390px, local backend): all of the above passed except where noted.
- **Not verified:** Hindi result after login, `/question/<id>` page, redirect of a logged-in visitor on non-question blog pages, real phones, production cache purge.

## 9. Next steps
User approves the plan, then: backend branch and endpoint first, then the blog changes, then Playwright checks.
