import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import HtetPapersListPage from "@/components/pages/htet/HtetPapersListPage";
import { HTET_COPY } from "@/components/pages/htet/htetPaperCopy";
import { getLevel, htetPyqPaths, pick } from "@/lib/data/htetPapers";
import { htetPaperPageMetadata } from "@/lib/seo/htet-pages";
import { toLocale } from "@/lib/i18n/config";
import { catalogYears, getHtetCatalog } from "@/lib/api/htetPyq";

export const dynamicParams = true;

// {HTET_PYQ_BASE}/{level} — one level, opened on its newest year that has papers (or "Coming soon" when it has none).
type Params = Promise<{ locale: string; level: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, level } = await params;
  const found = getLevel(level);
  if (!found) return {};
  const l = toLocale(locale);
  // With papers: the same page as its newest year, so Google gets that one URL. Without: "Coming soon", not indexed.
  const latest = catalogYears(await getHtetCatalog(), found.key)[0];
  return htetPaperPageMetadata({
    title: `${pick(HTET_COPY.list.title, l)} · ${pick(found.short, l)}`,
    description: pick(HTET_COPY.list.description, l),
    path: latest ? htetPyqPaths.list(found.key, latest) : htetPyqPaths.level(found.key),
    locale,
    keywords: [`HTET ${found.short.en} previous year paper`, "HTET previous year papers"],
    indexable: Boolean(latest),
  });
}

export default async function Page({ params }: { params: Params }) {
  const { locale, level } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const found = getLevel(level);
  if (!found) notFound();
  setRequestLocale(locale);

  const catalog = await getHtetCatalog();
  const year = catalogYears(catalog, found.key)[0] ?? null;
  return <HtetPapersListPage locale={toLocale(locale)} level={found} year={year} catalog={catalog} />;
}
