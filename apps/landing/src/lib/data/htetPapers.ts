import type { Locale } from "@/lib/i18n/config";

// Static content for the HTET hub, previous-year-paper, answer-key and article
// pages (phase 185). Every locale falls back to English except Hindi; Marathi
// has no copy yet, so `pick()` serves English there and the pages tell search
// engines only en + hi exist.
//
// ⚠️ Facts here come from the design mockup and are NOT verified against the
// BSEH notification. Until someone checks them, HTET_PAGES_PUBLISHED stays
// false: the new pages render, but are `noindex` and left out of the sitemap.
// Placeholders from the mockup are kept in square brackets on purpose.

export const HTET_PAGES_PUBLISHED = false;

/**
 * URL root of the PYQ + answer-key pages. Client-specified spelling (capital P,
 * dash, underscore), so it is case-sensitive; every link, canonical, breadcrumb
 * and redirect target must come from these helpers, never a typed string.
 * The old /htet/answer-key and /htet/previous-year-papers/** 301 here (next.config.ts).
 */
export const HTET_PYQ_BASE = "/teaching/htet/Pyq-answer_key";

export const htetPyqPaths = {
  /** The answer-key information page (root of the family). */
  answerKey: HTET_PYQ_BASE,
  /** Papers of one level and year (list). */
  list: (level: string, year: number | string) => `${HTET_PYQ_BASE}/${level}/${year}`,
  /** One paper. */
  paper: (level: string, subject: string, year: number | string) => `${HTET_PYQ_BASE}/${level}/${subject}/${year}`,
} as const;

/** Locales these pages are really translated into (hreflang + canonical). */
export const HTET_PAPER_LOCALES: readonly Locale[] = ["en", "hi"];

export type L10n<T> = { en: T; hi: T };

/** Hindi where we have it, English for everything else (mr included). */
export function pick<A, B = A>(copy: { en: A; hi: B }, locale: Locale): A | B {
  return locale === "hi" ? copy.hi : copy.en;
}

// ─── Levels, years, subjects ───────────────────────────────────────────────

export type HtetLevelKey = "level-1-prt" | "level-2-tgt" | "level-3-pgt";

export type HtetLevel = {
  key: HtetLevelKey;
  label: L10n<string>;
  short: L10n<string>;
  classes: L10n<string>;
};

export const HTET_LEVELS: readonly HtetLevel[] = [
  {
    key: "level-1-prt",
    label: { en: "Level 1 (PRT)", hi: "लेवल 1 (PRT)" },
    short: { en: "Level 1 PRT", hi: "लेवल 1 PRT" },
    classes: { en: "Classes 1–5", hi: "कक्षा 1–5" },
  },
  {
    key: "level-2-tgt",
    label: { en: "Level 2 (TGT)", hi: "लेवल 2 (TGT)" },
    short: { en: "Level 2 TGT", hi: "लेवल 2 TGT" },
    classes: { en: "Classes 6–8", hi: "कक्षा 6–8" },
  },
  {
    key: "level-3-pgt",
    label: { en: "Level 3 (PGT)", hi: "लेवल 3 (PGT)" },
    short: { en: "Level 3 PGT", hi: "लेवल 3 PGT" },
    classes: { en: "Lecturer, subject-wise", hi: "लेक्चरर, विषय के अनुसार" },
  },
];

export const HTET_YEARS: readonly number[] = [2026, 2025, 2024, 2023, 2022];

/**
 * Levels whose PDFs (question paper, sample paper, answer key) are live from the backend (phase 186). Level 3 has
 * complete data. Add `level-1-prt` / `level-2-tgt` here once their files are filled in; nothing else changes.
 */
export const HTET_PDF_LEVELS: readonly HtetLevelKey[] = ["level-3-pgt"];

export type HtetSubject = { slug: string; name: L10n<string> };

/** Sample subject list for Level 3. Levels 1 and 2 have one combined paper. */
const LEVEL_3_SUBJECTS: readonly HtetSubject[] = [
  { slug: "english", name: { en: "English", hi: "अंग्रेज़ी" } },
  { slug: "hindi", name: { en: "Hindi", hi: "हिन्दी" } },
  { slug: "sanskrit", name: { en: "Sanskrit", hi: "संस्कृत" } },
  { slug: "mathematics", name: { en: "Mathematics", hi: "गणित" } },
  { slug: "physics", name: { en: "Physics", hi: "भौतिक विज्ञान" } },
  { slug: "chemistry", name: { en: "Chemistry", hi: "रसायन विज्ञान" } },
  { slug: "biology", name: { en: "Biology", hi: "जीव विज्ञान" } },
  { slug: "history", name: { en: "History", hi: "इतिहास" } },
  { slug: "geography", name: { en: "Geography", hi: "भूगोल" } },
  { slug: "political-science", name: { en: "Political Science", hi: "राजनीति विज्ञान" } },
];

const COMBINED_PAPER: readonly HtetSubject[] = [
  { slug: "all-subjects", name: { en: "All subjects (one paper)", hi: "सभी विषय (एक पेपर)" } },
];

export function getLevel(key: string): HtetLevel | undefined {
  return HTET_LEVELS.find((level) => level.key === key);
}

export function getSubjects(level: HtetLevelKey): readonly HtetSubject[] {
  return level === "level-3-pgt" ? LEVEL_3_SUBJECTS : COMBINED_PAPER;
}

export function getSubject(level: HtetLevelKey, slug: string): HtetSubject | undefined {
  return getSubjects(level).find((subject) => subject.slug === slug);
}

export function isYear(value: string): boolean {
  return HTET_YEARS.some((year) => String(year) === value);
}

// ─── Hub: key dates ────────────────────────────────────────────────────────

export const HTET_UPDATED_ON = "2026-12-25";

export type HtetStatusTone = "success" | "warning" | "muted";

export const HTET_KEY_DATES: readonly {
  label: L10n<string>;
  value: L10n<string>;
  tone?: HtetStatusTone;
}[] = [
  { label: { en: "Level 3 exam", hi: "लेवल 3 परीक्षा" }, value: { en: "26 Dec 2026", hi: "26 दिसंबर 2026" } },
  { label: { en: "Level 1 and 2 exam", hi: "लेवल 1 और 2 परीक्षा" }, value: { en: "27 Dec 2026", hi: "27 दिसंबर 2026" } },
  { label: { en: "Admit card", hi: "एडमिट कार्ड" }, value: { en: "Released", hi: "जारी हो गया" }, tone: "success" },
  { label: { en: "Answer key", hi: "आंसर की" }, value: { en: "After the exam", hi: "परीक्षा के बाद" }, tone: "warning" },
  { label: { en: "Result", hi: "रिज़ल्ट" }, value: { en: "Awaited", hi: "प्रतीक्षित" }, tone: "muted" },
];

export type HtetArticle = {
  slug: string;
  title: L10n<string>;
};

export const HTET_ARTICLES: readonly HtetArticle[] = [
  { slug: "exam-day-checklist", title: { en: "HTET exam day checklist: what to carry", hi: "HTET परीक्षा के दिन की चेकलिस्ट: क्या साथ ले जाएं" } },
  { slug: "how-to-check-answer-key", title: { en: "How to check the HTET answer key", hi: "HTET आंसर की कैसे चेक करें" } },
  { slug: "qualifying-marks-explained", title: { en: "HTET qualifying marks explained", hi: "HTET क्वालीफाइंग मार्क्स समझें" } },
];

export function getArticle(slug: string): HtetArticle | undefined {
  return HTET_ARTICLES.find((article) => article.slug === slug);
}

// ─── Paper page ────────────────────────────────────────────────────────────

/** Facts every HTET paper shares (150 questions, 150 marks, 2 hr 30 min). */
export const HTET_PAPER_FACTS: readonly { label: L10n<string>; value: L10n<string> }[] = [
  { label: { en: "Questions", hi: "प्रश्न" }, value: { en: "150", hi: "150" } },
  { label: { en: "Marks", hi: "अंक" }, value: { en: "150", hi: "150" } },
  { label: { en: "Duration", hi: "समय" }, value: { en: "2 hr 30 min", hi: "2 घंटे 30 मिनट" } },
  { label: { en: "Shift", hi: "शिफ्ट" }, value: { en: "[shift]", hi: "[शिफ्ट]" } },
  { label: { en: "Exam date", hi: "परीक्षा की तारीख" }, value: { en: "30 July 2025", hi: "30 जुलाई 2025" } },
];

/** The paper page says "10 sample questions" and shows the first two (design 3). */
export const HTET_SAMPLE_TOTAL = 10;

export type HtetSampleQuestion = {
  question: string;
  options: readonly string[];
  /** Index into `options`. */
  correct: number;
  explanation: string;
};

/** ⚠️ Placeholder questions from the mockup, replaced when real data arrives. */
export const HTET_SAMPLE_QUESTIONS: readonly HtetSampleQuestion[] = [
  {
    question: "[Question text from the paper]",
    options: ["[Option]", "[Correct option]", "[Option]", "[Option]"],
    correct: 1,
    explanation: "[why B is correct]",
  },
  {
    question: "[Question text from the paper]",
    options: ["[Option]", "[Correct option]", "[Option]", "[Option]"],
    correct: 1,
    explanation: "[why B is correct]",
  },
];

// ─── Article page ──────────────────────────────────────────────────────────

export const HTET_QUALIFYING_ARTICLE = {
  slug: "qualifying-marks-explained",
  shortAnswer: {
    en: "[minimum marks for your category, from the official notification].",
    hi: "[आपकी श्रेणी के न्यूनतम अंक, आधिकारिक नोटिफिकेशन से]।",
  },
  facts: [
    { label: { en: "General", hi: "सामान्य" }, value: "[marks] / 150" },
    { label: { en: "Reserved, Haryana", hi: "आरक्षित, हरियाणा" }, value: "[marks] / 150" },
    { label: { en: "Other states", hi: "अन्य राज्य" }, value: "[marks] / 150" },
  ],
  sections: [
    {
      heading: { en: "Who gets the relaxation", hi: "किसे छूट मिलती है" },
      body: { en: "[Explanation in two or three short paragraphs.]", hi: "[दो-तीन छोटे पैराग्राफ में समझाइए।]" },
    },
    {
      heading: { en: "Is qualifying the same as selection?", hi: "क्या क्वालीफाई करना और सिलेक्शन एक ही है?" },
      body: { en: "[Explanation.]", hi: "[स्पष्टीकरण।]" },
    },
  ],
} as const;

// ─── Answer key page ───────────────────────────────────────────────────────

export const HTET_ANSWER_KEY = {
  status: {
    en: "Level 3 exam is on 26 December, Level 1 and 2 on 27 December. Keys will be added here after each exam.",
    hi: "लेवल 3 की परीक्षा 26 दिसंबर को और लेवल 1 व 2 की 27 दिसंबर को है। हर परीक्षा के बाद आंसर की यहां जोड़ी जाएगी।",
  },
  byLevel: [
    { level: "level-3-pgt" as const, when: { en: "26 Dec, 3:00–5:30 PM", hi: "26 दिसंबर, दोपहर 3:00–5:30" }, state: { en: "After exam", hi: "परीक्षा के बाद" } },
    { level: "level-2-tgt" as const, when: { en: "27 Dec", hi: "27 दिसंबर" }, state: { en: "After exam", hi: "परीक्षा के बाद" } },
    { level: "level-1-prt" as const, when: { en: "27 Dec", hi: "27 दिसंबर" }, state: { en: "After exam", hi: "परीक्षा के बाद" } },
  ],
  dates: [
    { label: { en: "Exam", hi: "परीक्षा" }, value: { en: "26–27 Dec 2026", hi: "26–27 दिसंबर 2026" } },
    { label: { en: "Unofficial key", hi: "अनौपचारिक की" }, value: { en: "[date]", hi: "[तारीख]" } },
    { label: { en: "Official key", hi: "आधिकारिक की" }, value: { en: "To be announced", hi: "घोषित होना बाकी" } },
    { label: { en: "Objection window", hi: "आपत्ति की अवधि" }, value: { en: "To be announced", hi: "घोषित होना बाकी" } },
  ],
  steps: {
    en: ["Note your booklet set code.", "Download the key for your level.", "Match your answers and count 1 mark each."],
    hi: ["अपने बुकलेट का सेट कोड नोट करें।", "अपने लेवल की आंसर की डाउनलोड करें।", "अपने उत्तर मिलाएं और हर सही उत्तर का 1 अंक गिनें।"],
  },
} as const;
