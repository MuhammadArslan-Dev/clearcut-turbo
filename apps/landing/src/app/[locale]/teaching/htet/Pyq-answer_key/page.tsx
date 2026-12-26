import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import HtetAnswerKeyPage from "@/components/pages/htet/HtetAnswerKeyPage";
import { HTET_COPY } from "@/components/pages/htet/htetPaperCopy";
import { htetPyqPaths, pick } from "@/lib/data/htetPapers";
import { htetPaperPageMetadata } from "@/lib/seo/htet-pages";
import { toLocale } from "@/lib/i18n/config";
import { getHtetCatalog } from "@/lib/api/htetPyq";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const l = toLocale(locale);
  return htetPaperPageMetadata({
    title: pick(HTET_COPY.key.title, l),
    description: pick(HTET_COPY.key.description, l),
    path: htetPyqPaths.answerKey,
    locale,
    keywords: ["HTET answer key 2026", "HTET answer key level 3"],
    indexable: true,
  });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const catalog = await getHtetCatalog();
  return <HtetAnswerKeyPage locale={toLocale(locale)} catalog={catalog} />;
}
