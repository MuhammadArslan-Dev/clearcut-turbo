import type { Locale } from "@/lib/i18n/config";
import { HTET_LEVELS, HTET_YEARS, getSubjects, pick, type HtetLevel } from "@/lib/data/htetPapers";
import HtetShell from "./HtetShell";
import { HTET_CARD_CLASS, MockTestBanner, PageIntro, PillLink } from "./HtetParts";
import { HTET_COPY } from "./htetPaperCopy";

// /htet/previous-year-papers/{level}/{year} — papers by level and year (design 2).
// The level and year pickers are real links (one URL each), not client state.
export default function HtetPapersListPage({ locale, level, year }: { locale: Locale; level: HtetLevel; year: number }) {
  const copy = HTET_COPY;
  const base = "/htet/previous-year-papers";

  return (
    <HtetShell
      locale={locale}
      sectionId="htet-papers"
      crumbs={[
        { name: pick(copy.home, locale), url: "/" },
        { name: pick(copy.htet, locale), url: "/htet" },
        { name: pick(copy.papers, locale) },
      ]}
    >
      <div className="space-y-4">
        <PageIntro h1={`${pick(copy.list.h1, locale)} · ${pick(level.short, locale)} ${year}`} lines={[pick(copy.list.intro, locale)]} />

        <nav aria-label={pick(copy.list.level, locale)} className="grid grid-cols-3 gap-2">
          {HTET_LEVELS.map((item) => (
            <PillLink
              key={item.key}
              href={`${base}/${item.key}/${year}`}
              variant={item.key === level.key ? "solid" : "outlined"}
              size="md"
            >
              {pick(item.short, locale)}
            </PillLink>
          ))}
        </nav>

        <nav aria-label={pick(copy.list.year, locale)} className="space-y-1.5">
          <b className="body-small block !font-semibold text-text-gray-normal">{pick(copy.list.year, locale)}</b>
          <div className="grid grid-cols-4 gap-2">
            {HTET_YEARS.map((item) => (
              <PillLink
                key={item}
                href={`${base}/${level.key}/${item}`}
                variant={item === year ? "solid" : "outlined"}
                size="md"
              >
                {String(item)}
              </PillLink>
            ))}
          </div>
        </nav>

        <section className={`px-3 py-1 ${HTET_CARD_CLASS}`}>
          {getSubjects(level.key).map((subject) => {
            const name = pick(subject.name, locale);
            const paperHref = `${base}/${level.key}/${subject.slug}/${year}`;
            return (
              <div key={subject.slug} className="flex items-center gap-2 border-b border-border-gray-subtle py-2 last:border-b-0">
                <b className="body-medium flex-1 !font-semibold text-text-gray-normal">{name}</b>
                <div className="flex shrink-0 gap-2">
                  <PillLink href={paperHref} variant="outlined" size="md" fullWidth={false} className="min-w-[58px]" ariaLabel={`${name} ${year} ${pick(copy.list.paper, locale)}`}>
                    {pick(copy.list.paper, locale)}
                  </PillLink>
                  <PillLink href={`${paperHref}#answer-key`} variant="outlined" size="md" fullWidth={false} className="min-w-[58px]" ariaLabel={`${name} ${year} ${pick(copy.list.key, locale)}`}>
                    {pick(copy.list.key, locale)}
                  </PillLink>
                </div>
              </div>
            );
          })}
        </section>

        <MockTestBanner heading={pick(copy.mockPyqHeading, locale)} cta={pick(copy.startMock, locale)} href="/teaching/htet" />
      </div>
    </HtetShell>
  );
}
