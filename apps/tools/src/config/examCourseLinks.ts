// Course page on clearcutoff.in (apps/landing) that an exam's Tools pages
// link to in their "More for {Exam}" block (phase 136). ONE place in Tools
// for these targets, so a course URL can be changed here alone.
//
// Key: the exam's resizer slug (clearcutoff.in/tools/resizer/<slug>).
// Value: the landing path, without locale prefix (landing serves
// /exam/<code>-preparation and /teaching/<slug> in en, hi and mr).
//
// An exam listed here gets the block on its resizer page in every locale
// (and its age-calculator page, when Tools has one for it) without the
// CC-159 teaching template — the template stays opt-in in
// lib/teachingTemplate.ts. For template exams the block already links the
// sheet's `teachingPageSlug`; a row here would replace that link.
//
// UPTET: /exam/uptet-preparation (indexed) vs /teaching/uptet is still an
// open decision — change the value below once it is made.
export const EXAM_COURSE_PATHS: Readonly<Record<string, string>> = {
  "up-tet": "/exam/uptet-preparation",
};
