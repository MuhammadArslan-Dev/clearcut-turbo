import type { Locale } from "@/lib/i18n/config";
import { htetPyqPaths, HTET_PAPER_FACTS, pick, type HtetLevel, type HtetSubject } from "@/lib/data/htetPapers";
import type { HtetFiles } from "@/lib/api/htetPyq";
import HtetShell from "./HtetShell";
import HtetPdfButtons from "./HtetPdfButtons";
import { FactRows, MockTestBanner, PageIntro, PillLink, SectionHeading } from "./HtetParts";
import { HTET_COPY } from "./htetPaperCopy";

// {HTET_PYQ_BASE}/{level}/{subject}/{year} — one paper (designs 3 and 3d).
// Phone: single column. From lg: questions on the left, facts + downloads on the right.
export default function HtetPaperPage({
  locale,
  level,
  subject,
  year,
  files,
  years,
}: {
  locale: Locale;
  level: HtetLevel;
  subject: HtetSubject;
  year: number;
  /** The files the backend has for this paper. */
  files: HtetFiles;
  /** Years of this level that have papers (for the previous-year link). */
  years: number[];
}) {
  const copy = HTET_COPY;
  const subjectName = pick(subject.name, locale);
  const levelName = pick(level.short, locale);
  const title = `HTET ${levelName} ${subjectName} ${year}`;
  const previousYear = years.includes(year - 1) ? year - 1 : null;

  return (
    <HtetShell
      locale={locale}
      sectionId="htet-paper"
      maxWidth="max-w-5xl"
      crumbs={[
        { name: pick(copy.home, locale), url: "/" },
        { name: pick(copy.htet, locale), url: "/htet" },
        { name: pick(copy.papers, locale), url: htetPyqPaths.list(level.key, year) },
        { name: `${subjectName} ${year}` },
      ]}
    >
      <div className="grid gap-[18px] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="lg:col-span-2">
          <PageIntro h1={`${title} Question Paper & Answer Key PDF`} lines={[]} />
        </div>

        <aside className="space-y-[18px] lg:col-start-2 lg:row-start-2 lg:self-start">
          <FactRows rows={HTET_PAPER_FACTS.map((row) => ({ label: pick(row.label, locale), value: pick(row.value, locale) }))} />
          <HtetPdfButtons locale={locale} level={level.key} subject={subject.slug} year={year} files={files} label={title} layout="stack" />
        </aside>

        <div className="space-y-[18px] lg:col-start-1 lg:row-start-2">
          <nav className="grid grid-cols-2 gap-2.5">
            {previousYear ? (
              <PillLink
                href={htetPyqPaths.paper(level.key, subject.slug, previousYear)}
                variant="outlined"
               
              >
                {pick(copy.paper.previous, locale).replace("{year}", String(previousYear))}
              </PillLink>
            ) : (
              <span />
            )}
            <PillLink href={htetPyqPaths.list(level.key, year)} variant="outlined">
              {pick(copy.paper.allYears, locale)}
            </PillLink>
          </nav>

          <MockTestBanner heading={pick(copy.mockPaperHeading, locale)} cta={pick(copy.startMock, locale)} href="/teaching/htet" />
        </div>
      </div>
    </HtetShell>
  );
}
