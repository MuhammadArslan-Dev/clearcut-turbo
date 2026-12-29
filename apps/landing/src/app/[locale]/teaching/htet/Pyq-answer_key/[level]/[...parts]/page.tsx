import { notFound, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import HtetPapersListPage from "@/components/pages/htet/HtetPapersListPage";
import HtetPaperPage from "@/components/pages/htet/HtetPaperPage";
import { htetListMeta } from "@/components/pages/htet/htetPaperCopy";
import { getLevel, htetPyqPaths, isYear, pick, toSubject } from "@/lib/data/htetPapers";
import { htetPaperPageMetadata } from "@/lib/seo/htet-pages";
import { toLocale } from "@/lib/i18n/config";
import { catalogSubjects, catalogYears, getHtetCatalog } from "@/lib/api/htetPyq";

export const dynamicParams = true;

// {HTET_PYQ_BASE} = /teaching/htet/Pyq-answer_key
// {HTET_PYQ_BASE}/{level}/{year}            -> papers of that year (list)
// {HTET_PYQ_BASE}/{level}/{subject}/{year}  -> one paper
// One catch-all because Next does not allow `[year]` and `[subject]` at the same depth.
// Years and subjects are valid only when the backend has files for them; anything else is a 404. A level with no
// papers at all has no years, so a typed year there redirects to the level page ("Coming soon").
type Params = Promise<{ locale: string; level: string; parts: string[] }>;

async function resolve(level: string, parts: string[]) {
  const foundLevel = getLevel(level);
  if (!foundLevel) return null;
  const catalog = await getHtetCatalog();
  const years = catalogYears(catalog, foundLevel.key);

  if (parts.length === 1 && isYear(parts[0])) {
    const year = Number(parts[0]);
    if (years.length === 0) return { kind: "empty" as const, level: foundLevel };
    if (years.includes(year)) return { kind: "list" as const, level: foundLevel, year, catalog };
    return null;
  }
  if (parts.length === 2 && isYear(parts[1])) {
    const year = Number(parts[1]);
    const row = catalogSubjects(catalog, foundLevel.key, year).find((item) => item.slug === parts[0]);
    if (row) return { kind: "paper" as const, level: foundLevel, subject: toSubject(row.slug, row.name), year, files: row.files, years };
  }
  return null;
}

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, level, parts } = await params;
  const page = await resolve(level, parts);
  if (!page || page.kind === "empty") return {};
  const l = toLocale(locale);

  if (page.kind === "list") {
    return htetPaperPageMetadata({
      ...htetListMeta(l, page.level.short, page.year),
      path: htetPyqPaths.list(page.level.key, page.year),
      locale,
      keywords: [`HTET ${page.level.short.en} previous year paper`, "HTET previous year papers"],
      indexable: true,
    });
  }

  const name = `HTET ${pick(page.level.short, l)} ${pick(page.subject.name, l)} ${page.year}`;
  // The title drops a bracketed note from the subject name ("All subjects (one paper)"): it only made the title longer.
  const titleName = name.replace(/\s*\([^)]*\)/g, "");
  return htetPaperPageMetadata({
    title: `${titleName} ${page.files.key ? "Question Paper & Answer Key PDF" : "Question Paper PDF"}`,
    description: `${name} ${page.files.key ? "question paper with answer key" : "question paper"} as a PDF. Practise it as a timed mock test.`,
    path: htetPyqPaths.paper(page.level.key, page.subject.slug, page.year),
    locale,
    keywords: page.files.key ? [`${name} question paper`, `${name} answer key`] : [`${name} question paper`],
    indexable: true,
  });
}

export default async function Page({ params }: { params: Params }) {
  const { locale, level, parts } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const page = await resolve(level, parts);
  if (!page) notFound();
  // A level with no papers has no years: send a typed year URL to its "Coming soon" page.
  if (page.kind === "empty") redirect(htetPyqPaths.level(page.level.key));
  setRequestLocale(locale);

  if (page.kind === "list") {
    return <HtetPapersListPage locale={toLocale(locale)} level={page.level} year={page.year} catalog={page.catalog} />;
  }
  return <HtetPaperPage locale={toLocale(locale)} level={page.level} subject={page.subject} year={page.year} files={page.files} years={page.years} />;
}
