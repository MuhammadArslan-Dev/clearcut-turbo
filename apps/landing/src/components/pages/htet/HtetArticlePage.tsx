import type { Locale } from "@/lib/i18n/config";
import { htetPyqPaths, HTET_QUALIFYING_ARTICLE, HTET_UPDATED_ON, pick, type HtetArticle } from "@/lib/data/htetPapers";
import { Link } from "@/i18n/navigation";
import HtetShell from "./HtetShell";
import { FactRows, HTET_CARD_CLASS, PageIntro, SectionHeading } from "./HtetParts";
import { HTET_COPY } from "./htetPaperCopy";
import { formatHtetDate } from "./formatHtetDate";

// /htet/blog/{slug} - article (design 5). Every listed article shares the mockup template body for now.
export default function HtetArticlePage({ locale, article }: { locale: Locale; article: HtetArticle }) {
  const copy = HTET_COPY;
  const body = HTET_QUALIFYING_ARTICLE;

  return (
    <HtetShell
      locale={locale}
      sectionId="htet-article"
      crumbs={[
        { name: pick(copy.home, locale), url: "/" },
        { name: pick(copy.htet, locale), url: "/htet" },
        { name: pick(copy.blog, locale) },
      ]}
    >
      <article className="space-y-[18px]">
        <PageIntro
          h1={pick(article.title, locale)}
          lines={[`${pick(copy.article.by, locale)} · ${pick(copy.updated, locale)} ${formatHtetDate(HTET_UPDATED_ON, locale)}`]}
        />

        <p className="body-large text-text-gray-normal">
          <b>{pick(copy.article.shortAnswer, locale)}</b> {pick(body.shortAnswer, locale)}
        </p>

        <FactRows rows={body.facts.map((row) => ({ label: pick(row.label, locale), value: row.value }))} />

        {body.sections.map((section) => (
          <section key={section.heading.en} className="space-y-[18px]">
            <SectionHeading>{pick(section.heading, locale)}</SectionHeading>
            <p className="text-text-gray-normal">{pick(section.body, locale)}</p>
          </section>
        ))}

        <nav className={`flex flex-col gap-2.5 p-3.5 ${HTET_CARD_CLASS}`}>
          <Link href="/htet" className="py-2 font-semibold text-[var(--color-brand-accessible)]">
            {pick(copy.article.allDates, locale)}
          </Link>
          <Link
            href={htetPyqPaths.list("level-3-pgt", 2025)}
            className="py-2 font-semibold text-[var(--color-brand-accessible)]"
          >
            {pick(copy.article.papersLink, locale)}
          </Link>
        </nav>
      </article>
    </HtetShell>
  );
}
