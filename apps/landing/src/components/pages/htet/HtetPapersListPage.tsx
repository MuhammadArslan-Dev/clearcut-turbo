import type { Locale } from "@/lib/i18n/config";
import { htetPyqPaths, HTET_LEVELS, pick, toSubject, type HtetLevel } from "@/lib/data/htetPapers";
import { catalogSubjects, catalogYears, type HtetCatalog } from "@/lib/api/htetPyq";
import HtetShell from "./HtetShell";
import HtetPdfButtons from "./HtetPdfButtons";
import { ComingSoon, HTET_CARD_CLASS, MockTestBanner, PageIntro, PillLink } from "./HtetParts";
import { HTET_COPY } from "./htetPaperCopy";

// {HTET_PYQ_BASE}/{level} and {HTET_PYQ_BASE}/{level}/{year} — papers by level and year (design 2).
// All three level tabs always show. What sits under them comes from the backend data only: a level with no papers
// shows "Coming soon"; otherwise only years that have files, and only subjects that have files for the chosen year,
// each with only the buttons (Paper, Solve, Sample) whose file exists. Level and year are real links (one URL each).
export default function HtetPapersListPage({
  locale,
  level,
  year,
  catalog,
}: {
  locale: Locale;
  level: HtetLevel;
  /** Already checked against the catalog by the route; null when the level has no papers. */
  year: number | null;
  catalog: HtetCatalog;
}) {
  const copy = HTET_COPY;
  const years = catalogYears(catalog, level.key);
  const rows = year === null ? [] : catalogSubjects(catalog, level.key, year);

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
        <PageIntro
          h1={`${pick(copy.list.h1, locale)} · ${pick(level.short, locale)}${year === null ? "" : ` ${year}`}`}
          lines={[pick(copy.list.intro, locale)]}
        />

        <nav aria-label={pick(copy.list.level, locale)} className="grid grid-cols-3 gap-2">
          {HTET_LEVELS.map((item) => (
            <PillLink key={item.key} href={htetPyqPaths.level(item.key)} variant={item.key === level.key ? "solid" : "outlined"} size="md">
              {pick(item.short, locale)}
            </PillLink>
          ))}
        </nav>

        {year === null ? (
          <ComingSoon title={pick(copy.pdf.comingSoon, locale)} text={pick(copy.pdf.comingSoonText, locale)} />
        ) : (
          <>
            <nav aria-label={pick(copy.list.year, locale)} className="space-y-1.5">
              <b className="body-small block !font-semibold text-text-gray-normal">{pick(copy.list.year, locale)}</b>
              <div className="grid grid-cols-4 gap-2">
                {years.map((item) => (
                  <PillLink key={item} href={htetPyqPaths.list(level.key, item)} variant={item === year ? "solid" : "outlined"} size="md">
                    {String(item)}
                  </PillLink>
                ))}
              </div>
            </nav>

            <section className={`px-3 py-1 ${HTET_CARD_CLASS}`}>
              {rows.map((row) => {
                const subject = toSubject(row.slug, row.name);
                const name = pick(subject.name, locale);
                return (
                  <div key={row.slug} className="flex items-center gap-2 border-b border-border-gray-subtle py-2 last:border-b-0">
                    <b className="body-medium min-w-0 flex-1 !font-semibold text-text-gray-normal">{name}</b>
                    <HtetPdfButtons locale={locale} level={level.key} subject={row.slug} year={year} files={row.files} label={`${name} ${year}`} />
                  </div>
                );
              })}
            </section>
            <p className="body-small text-center text-text-gray-muted">{pick(copy.pdf.solveNote, locale)}</p>
          </>
        )}

        <MockTestBanner heading={pick(copy.mockPyqHeading, locale)} cta={pick(copy.startMock, locale)} href="/teaching/htet" />
      </div>
    </HtetShell>
  );
}
