import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import HtetArticlePage from "@/components/pages/htet/HtetArticlePage";
import { getArticle, pick } from "@/lib/data/htetPapers";
import { htetPaperPageMetadata } from "@/lib/seo/htet-pages";
import { toLocale } from "@/lib/i18n/config";

export const dynamicParams = true;

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { locale, slug } = await params;
  const article = getArticle(slug);
  if (!article) return {};
  const title = pick(article.title, toLocale(locale));
  return htetPaperPageMetadata({ title, description: title, path: `/htet/blog/${article.slug}`, locale });
}

export default async function Page({ params }: { params: Params }) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const article = getArticle(slug);
  if (!article) notFound();
  setRequestLocale(locale);

  return <HtetArticlePage locale={toLocale(locale)} article={article} />;
}
