import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import HtetPapersListPage from "@/components/pages/htet/HtetPapersListPage";
import HtetPaperPage from "@/components/pages/htet/HtetPaperPage";
import { HTET_COPY } from "@/components/pages/htet/htetPaperCopy";
import { getLevel, htetPyqPaths, getSubject, isYear, pick } from "@/lib/data/htetPapers";
import { htetPaperPageMetadata } from "@/lib/seo/htet-pages";
import { toLocale } from "@/lib/i18n/config";
import { getHtetPdfAvailability } from "@/lib/api/htetPyq";

export const dynamicParams = true;

// {HTET_PYQ_BASE} = /teaching/htet/Pyq-answer_key
// {HTET_PYQ_BASE}/{level}/{year}            -> papers of that year (list)
// {HTET_PYQ_BASE}/{level}/{subject}/{year}  -> one paper
// One catch-all because Next does not allow `[year]` and `[subject]` at the same depth.
type Params = Promise<{ locale: string; level: string; parts: string[] }>;

function resolve(level: string, parts: string[]) {
  const foundLevel = getLevel(level);
  if (!foundLevel) return null;
  if (parts.length === 1 && isYear(parts[0])) {
    return { kind: "list" as const, level: foundLevel, year: Number(parts[0]) };
  }
  if (parts.length === 2 && isYear(parts[1])) {
    const subject = getSubject(foundLevel.key, parts[0]);
    if (subject) return { kind: "paper" as const, level: foundLevel, subject, year: Number(parts[1]) };
  }
  return null;
}

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, level, parts } = await params;
  const page = resolve(level, parts);
  if (!page) return {};
  const l = toLocale(locale);

  if (page.kind === "list") {
    return htetPaperPageMetadata({
      title: `${pick(HTET_COPY.list.title, l)} · ${pick(page.level.short, l)} ${page.year}`,
      description: pick(HTET_COPY.list.description, l),
      path: htetPyqPaths.list(page.level.key, page.year),
      locale,
      keywords: [`HTET ${page.level.short.en} previous year paper ${page.year}`, "HTET previous year papers"],
    });
  }

  const name = `HTET ${pick(page.level.short, l)} ${pick(page.subject.name, l)} ${page.year}`;
  return htetPaperPageMetadata({
    title: `${name} Question Paper & Answer Key PDF`,
    description: `${name} question paper with answer key and sample questions. Practise it as a timed mock test.`,
    path: htetPyqPaths.paper(page.level.key, page.subject.slug, page.year),
    locale,
    keywords: [`${name} question paper`, `${name} answer key`],
  });
}

export default async function Page({ params }: { params: Params }) {
  const { locale, level, parts } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const page = resolve(level, parts);
  if (!page) notFound();
  setRequestLocale(locale);

  if (page.kind === "list") {
    return <HtetPapersListPage locale={toLocale(locale)} level={page.level} year={page.year} />;
  }
  const pdf = await getHtetPdfAvailability(page.level.key, page.subject.slug, page.year);
  return <HtetPaperPage locale={toLocale(locale)} level={page.level} subject={page.subject} year={page.year} pdf={pdf} />;
}
