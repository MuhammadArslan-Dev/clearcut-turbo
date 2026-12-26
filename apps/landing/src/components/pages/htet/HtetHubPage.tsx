import type { Locale } from "@/lib/i18n/config";
import {
  HTET_ARTICLES,
  HTET_KEY_DATES,
  HTET_LEVELS,
  HTET_UPDATED_ON,
  HTET_YEARS,
  pick,
} from "@/lib/data/htetPapers";
import { Link } from "@/i18n/navigation";
import HtetShell from "./HtetShell";
import { FactRows, LinkCard, MockTestBanner, PageIntro, PillLink, SectionHeading } from "./HtetParts";
import { HTET_COPY } from "./htetPaperCopy";
import { formatHtetDate } from "./formatHtetDate";

// /htet — exam hub (design 1).
export default function HtetHubPage({ locale }: { locale: Locale }) {
  const copy = HTET_COPY;
  const latestYear = HTET_YEARS[0];

  return (
    <HtetShell
      locale={locale}
      sectionId="htet-hub"
      crumbs={[{ name: pick(copy.home, locale), url: "/" }, { name: pick(copy.htet, locale) }]}
    >
      <div className="space-y-5">
        <PageIntro
          large
          h1={pick(copy.hub.h1, locale)}
          lines={[`${pick(copy.hub.sub, locale)} · ${pick(copy.updated, locale)} ${formatHtetDate(HTET_UPDATED_ON, locale)}`]}
        />

        <FactRows
          roomy
          rows={HTET_KEY_DATES.map((row) => ({ label: pick(row.label, locale), value: pick(row.value, locale), tone: row.tone }))}
        />

        <PillLink href="/htet/answer-key">{pick(copy.hub.answerKeyCta, locale)}</PillLink>

        <nav aria-label={pick(copy.htet, locale)} className="grid grid-cols-2 gap-2.5">
          {copy.hub.links.map((link) => (
            <LinkCard
              key={link.key}
              href={link.key === "papers" ? `/htet/previous-year-papers/level-3-pgt/${latestYear}` : link.href}
              title={pick(link.label, locale)}
              chevron={false}
            />
          ))}
        </nav>

        <section id="levels" className="space-y-2.5">
          <SectionHeading>{pick(copy.hub.chooseLevel, locale)}</SectionHeading>
          <div className="space-y-2.5">
            {HTET_LEVELS.map((level) => (
              <LinkCard
                key={level.key}
                href={`/htet/previous-year-papers/${level.key}/${latestYear}`}
                title={pick(level.label, locale)}
                subtitle={pick(level.classes, locale)}
              />
            ))}
          </div>
        </section>

        <section className="space-y-1">
          <SectionHeading>{pick(copy.hub.latest, locale)}</SectionHeading>
          <ul className="divide-y divide-border-gray-subtle">
            {HTET_ARTICLES.map((article) => (
              <li key={article.slug}>
                <Link href={`/htet/blog/${article.slug}`} className="block py-3 text-text-gray-normal">
                  {pick(article.title, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <MockTestBanner heading={pick(copy.mockTestHeading, locale)} cta={pick(copy.mockTest, locale)} href="/teaching/htet" />
      </div>
    </HtetShell>
  );
}
