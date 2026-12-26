import { notFound, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { HTET_PYQ_BASE } from "@/lib/data/htetPapers";

// The HTET hub page is retired: /htet goes to the HTET page that is live (previous papers and answer key).
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  redirect(locale === "hi" ? `/hi${HTET_PYQ_BASE}` : HTET_PYQ_BASE);
}
