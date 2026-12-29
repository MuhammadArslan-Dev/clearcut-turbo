import { MetadataRoute } from "next";
import { courses, isCourseVariantSlug } from "@/lib/data/courses";
import { hreflangAlternates } from "@/lib/seo/metadata";
import type { Locale } from "@/lib/i18n/config";
import { CHECKED_ON, HTET_PAGE_KEYS } from "@/lib/data/htetInfo";
import { HTET_PAPER_LOCALES, htetPyqPaths } from "@/lib/data/htetPapers";
import { catalogYears, getHtetCatalog, type HtetCatalog } from "@/lib/api/htetPyq";

export const revalidate = 86400;

const BASE_URL = "https://clearcutoff.in";

// <lastmod> only where the data has a genuine timestamp for that page
// (DEVELOPMENT_RULES §10: genuine or omitted, never a guess). The pages
// below are static code with no per-page modification date, so they get
// none; the old site-wide "2026-05-26" / "2024-01-01" values were made up
// (phase 136). The HTET information pages keep CHECKED_ON — the date their
// facts were last checked against the bulletin (lib/data/htetInfo.ts), which
// the page itself shows and which changes only when their content does.

// No <changefreq> or <priority>: Google ignores both (developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap),
// and the values here were guesses.

// ─── Exam marketing page slugs (pre-rendered via generateStaticParams) ────────
// The pages live at /exam/<code>-preparation; the old /exam/<code>-2026 URLs
// listed here before 301 to them (next.config.ts), and a sitemap should only
// list the final, indexable URL.
const EXAM_MARKETING_SLUGS = [
  "htet-preparation",
  "reet-preparation",
  "uptet-preparation",
  "hptet-preparation",
];

// Pages whose main content is English on every locale (their /hi and /mr
// URLs render the same English copy), so they get no hreflang alternates.
const ENGLISH_ONLY: readonly Locale[] = ["en"];
// The FAQ comes from the CMS, which has Hindi but no Marathi copy.
const EN_HI: readonly Locale[] = ["en", "hi"];

type SitemapEntry = MetadataRoute.Sitemap[number];

function entry(
  path: string,
  lastModified?: Date,
  // Locales the page is really translated into (default: all). Same hreflang
  // set the page itself declares — see hreflangAlternates.
  languages?: readonly Locale[],
): SitemapEntry {
  const url = `${BASE_URL}${path}`;
  const hreflang = hreflangAlternates(path, languages);
  return {
    url,
    ...(lastModified ? { lastModified } : {}),
    ...(hreflang ? { alternates: { languages: hreflang } } : {}),
  };
}

/**
 * HTET previous year papers and answer key (phase 186): the answer key page, then one page per level and year that
 * has papers, and one per paper. Built from the backend list, so a level or year with no files is never listed.
 */
export function htetPyqEntries(catalog: HtetCatalog): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [entry(htetPyqPaths.answerKey, undefined, HTET_PAPER_LOCALES)];
  for (const [level, subjects] of Object.entries(catalog) as [keyof HtetCatalog, NonNullable<HtetCatalog[keyof HtetCatalog]>][]) {
    for (const year of catalogYears(catalog, level)) {
      entries.push(entry(htetPyqPaths.list(level, year), undefined, HTET_PAPER_LOCALES));
    }
    for (const subject of subjects) {
      for (const { year } of subject.years) {
        entries.push(entry(htetPyqPaths.paper(level, subject.slug, year), undefined, HTET_PAPER_LOCALES));
      }
    }
  }
  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // ── 1. Static core pages ───────────────────────────────────────────────────
  const staticEntries: MetadataRoute.Sitemap = [
    entry("/"),
    entry("/teaching"),
    entry("/faq", undefined, EN_HI),
    entry("/android-app"),
    entry("/ios-app"),
    entry("/contact-us", undefined, ENGLISH_ONLY),
    entry("/privacy-policy", undefined, ENGLISH_ONLY),
    entry("/terms-and-conditions", undefined, ENGLISH_ONLY),
    entry("/refund-policy", undefined, ENGLISH_ONLY),
  ];

  // ── 2. Teaching / course pages ────────────────────────────────────────────
  // Paid-traffic variants (`<exam>-v1`) are noindex and stay out.
  const courseEntries: MetadataRoute.Sitemap = courses
    .filter((c) => !isCourseVariantSlug(c.slug))
    .map((c) => entry(`/teaching/${c.slug}`));

  // ── 3. Exam marketing landing pages ───────────────────────────────────────
  const examEntries: MetadataRoute.Sitemap = EXAM_MARKETING_SLUGS.map((slug) =>
    entry(`/exam/${slug}`),
  );

  // ── 4. HTET information pages (translated in every locale) ───────────────
  const htetEntries: MetadataRoute.Sitemap = HTET_PAGE_KEYS.map((key) =>
    entry(`/htet/${key}`, new Date(CHECKED_ON)),
  );

  // ── 5. HTET previous year papers and answer key (from the backend list) ──
  const pyqEntries = htetPyqEntries(await getHtetCatalog());

  return [...staticEntries, ...courseEntries, ...examEntries, ...htetEntries, ...pyqEntries];
}
