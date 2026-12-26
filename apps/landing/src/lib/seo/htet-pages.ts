import type { Metadata } from "next";
import { toLocale } from "@/lib/i18n/config";
import { HTET_PAGES, type HtetPageKey } from "@/lib/data/htetInfo";
import { HTET_PAGES_PUBLISHED, HTET_PAPER_LOCALES } from "@/lib/data/htetPapers";
import { generateSeoMetadata } from "./metadata";

// Metadata for the HTET information pages. Each locale's copy is a real
// translation, so every locale is self-canonical with the full hreflang set.
export function htetPageMetadata(page: HtetPageKey, locale: string): Metadata {
  const resolvedLocale = toLocale(locale);
  const copy = HTET_PAGES[page][resolvedLocale];
  return generateSeoMetadata({
    title: copy.title,
    description: copy.description,
    url: `/htet/${page}`,
    locale: resolvedLocale,
    keywords: page === "age-limit" ? ["HTET age limit", "HTET maximum age", "HTET eligibility"] : ["HTET cutoff marks", "HTET qualifying marks", "HTET passing marks"],
  });
}

/**
 * Metadata for the HTET hub / papers / answer-key / article pages (phase 185).
 * Only English and Hindi have copy, so hreflang lists just those two. While
 * HTET_PAGES_PUBLISHED is false the pages are `noindex`: their facts come from
 * a design mockup and are not verified yet (lib/data/htetPapers.ts). The PYQ and
 * answer key pages show only backend data and real dates, so they pass
 * `indexable` and are open to Google (and listed in the sitemap) on their own.
 */
export function htetPaperPageMetadata({
  title,
  description,
  path,
  locale,
  keywords = [],
  indexable = false,
}: {
  title: string;
  description: string;
  path: string;
  locale: string;
  keywords?: string[];
  /** Open to Google even while HTET_PAGES_PUBLISHED is false. */
  indexable?: boolean;
}): Metadata {
  const meta = generateSeoMetadata({
    title,
    description,
    url: path,
    locale: toLocale(locale),
    languages: HTET_PAPER_LOCALES,
    keywords,
  });
  return HTET_PAGES_PUBLISHED || indexable ? meta : { ...meta, robots: { index: false, follow: true } };
}
