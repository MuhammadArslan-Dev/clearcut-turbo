import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import HtetHubPage from "@/components/pages/htet/HtetHubPage";
import { HTET_COPY } from "@/components/pages/htet/htetPaperCopy";
import { pick } from "@/lib/data/htetPapers";
import { htetPaperPageMetadata } from "@/lib/seo/htet-pages";
import { toLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const l = toLocale(locale);
  return htetPaperPageMetadata({
    title: pick(HTET_COPY.hub.title, l),
    description: pick(HTET_COPY.hub.description, l),
    path: "/htet",
    locale,
    keywords: ["HTET 2026", "HTET exam date", "HTET answer key", "HTET previous year papers"],
  });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return <HtetHubPage locale={toLocale(locale)} />;
}
