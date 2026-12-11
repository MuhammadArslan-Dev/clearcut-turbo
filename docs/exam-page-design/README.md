# Exam attempt page redesign (approved by client, 2026-12-11)

Screen: `/daily-test-attempt/<id>/<attempt>/new` (the test attempt page, all test types share it).

| File | Viewport | State shown |
|---|---|---|
| `mobile-390-variant-2.png` | 390x844 | option B selected, timer 00:47 (red) |
| `desktop-1440-variant-2.png` | 1440x900 | option B selected, timer 00:47 (red) |

Both are the client-approved "variant 2" mockups, generated with ChatGPT from screenshots of the current page.

## Goal
The timer block and progress row took ~230px on mobile before the question started. The redesign folds the timer into a compact pill in the header and the progress into a thin bar, so the question and its 4 options fit without scrolling.

## Measurements from the mockups
- Mobile: header 64px, progress 8px, question area 682px, bottom bar 90px.
- Desktop: header 64px, bottom bar 72px, big Time Left card and Stay Focused banner removed.

## Notes for implementation
- Timer states: normal (blue), under 5 min (amber), under 1 min (red); hours only when above 0.
- Keep: language switch, End Test, Mark for Review, Report Question, question palette, Previous / Save and Next / Clear, Contact Support, fullscreen hint.
- Contact Support moves into the Questions drawer on mobile.
- Show the question number once (header "Q 1/10"), not twice.
- The mobile mockup shows Hindi lines under the English text. That is only ChatGPT's sample content; the app shows one language at a time. The "Q1." prefix in the mockup text is not part of the design.
- Reuse existing tokens and components (docs/DEVELOPMENT_RULES.md); no new colours.

## Status
Design approved and implemented on branch `feat/attempt-compact-header` (not merged yet), for the Daily Test, Practice Test and the full-length / sectional / chapter exam page. All of it lives in the shared `features/attempt-ui` components:

- `AttemptTopbar` `timer` / `progress` / `mobileMark` slots (phone header = brand + title | actions, then Mark for Review | timer, then the thin progress bar).
- `LiveTimeLeft variant="pill"` (30px; blue, amber < 5 min, red < 1 min), `AttemptProgress variant="thin"`.
- `QuestionMetaBar` `hideMarkBelowMd` + exported `MarkForReviewButton`; the exam page publishes its handler through `exam/store/useExamMarkActionStore`.
- `QuestionsDock` `footer` slot (Contact Support lives in the open Questions panel on phones).
- `QuestionTransition`: next question slides in from the right, back from the left (overlapping, no blank gap); on touch screens a swipe left = next, swipe right = previous.
