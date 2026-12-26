import OptionCard from "@clearcut/ui/option-card";
import { OptionsGrid } from "@clearcut/ui/options-grid";
import Text from "@clearcut/ui/text";
import type { Locale } from "@/lib/i18n/config";
import { htetPyqPaths, HTET_PAPER_FACTS, HTET_SAMPLE_QUESTIONS, HTET_SAMPLE_TOTAL, HTET_YEARS, pick, type HtetLevel, type HtetSubject } from "@/lib/data/htetPapers";
import type { HtetPdfAvailability } from "@/lib/api/htetPyq";
import HtetShell from "./HtetShell";
import HtetDownloadActions from "./HtetDownloadActions";
import { FactRows, HTET_CARD_CLASS, MockTestBanner, PageIntro, PillLink, SectionHeading } from "./HtetParts";
import { HTET_COPY } from "./htetPaperCopy";

const OPTION_LETTERS = ["A", "B", "C", "D"];

// {HTET_PYQ_BASE}/{level}/{subject}/{year} — one paper (designs 3 and 3d).
// Phone: single column. From lg: questions on the left, facts + downloads on the right.
export default function HtetPaperPage({
  locale,
  level,
  subject,
  year,
  pdf,
}: {
  locale: Locale;
  level: HtetLevel;
  subject: HtetSubject;
  year: number;
  /** What the backend has for this paper (Level 3 only for now); null keeps the phase 185 screen. */
  pdf?: HtetPdfAvailability | null;
}) {
  const copy = HTET_COPY;
  const subjectName = pick(subject.name, locale);
  const levelName = pick(level.short, locale);
  const title = `HTET ${levelName} ${subjectName} ${year}`;
  const previousYear = HTET_YEARS.includes(year - 1) ? year - 1 : null;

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
          <PageIntro h1={`${title} Question Paper & Answer Key PDF`} lines={[pick(copy.paper.sets, locale)]} />
        </div>

        <aside className="space-y-[18px] lg:col-start-2 lg:row-start-2 lg:self-start">
          <FactRows rows={HTET_PAPER_FACTS.map((row) => ({ label: pick(row.label, locale), value: pick(row.value, locale) }))} />
          <HtetDownloadActions
            locale={locale}
            pdf={pdf ? { level: level.key, subject: subject.slug, year, title: title, available: pdf } : undefined}
          />
        </aside>

        <div className="space-y-[18px] lg:col-start-1 lg:row-start-2">
          <section className="space-y-[18px]">
            <SectionHeading>{`${HTET_SAMPLE_TOTAL} ${pick(copy.paper.sample, locale)}`}</SectionHeading>
            {HTET_SAMPLE_QUESTIONS.map((item, index) => (
              <article key={index} className={`flex flex-col gap-4 p-3.5 ${HTET_CARD_CLASS}`}>
                <Text as="div" variant="body-large" weight="normal" color="gray-normal">
                  {`Q${index + 1}. ${item.question}`}
                </Text>
                <OptionsGrid options={item.options} breakpoint="md" className="gap-3">
                  {item.options.map((option, optionIndex) => (
                    <OptionCard
                      key={optionIndex}
                      label={OPTION_LETTERS[optionIndex]}
                      state={optionIndex === item.correct ? "correct" : "neutral"}
                    >
                      <Text as="div" variant="body-large" weight="normal" color="gray-normal">
                        {option}
                      </Text>
                    </OptionCard>
                  ))}
                </OptionsGrid>
                <div className="flex flex-col gap-2 rounded-lg bg-[var(--color-brand)]/[0.03] p-3">
                  <Text as="p" variant="heading-small" weight="semibold" color="gray-normal">
                    {pick(copy.paper.explanation, locale)}
                  </Text>
                  <Text as="p" variant="body-large" weight="normal" color="gray-normal">
                    {item.explanation}
                  </Text>
                </div>
              </article>
            ))}
            <a href="#answer-key" className="block py-2 font-semibold text-[var(--color-brand-accessible)]">
              {pick(copy.paper.showMore, locale).replace("{n}", String(HTET_SAMPLE_TOTAL - HTET_SAMPLE_QUESTIONS.length))}
            </a>
          </section>

          <section
            id="answer-key"
            className="flex flex-col gap-1 rounded-[10px] border border-[var(--color-warning-strong)]/30 bg-[var(--color-warning-bg-soft)] p-3.5 text-[var(--color-warning-strong)]"
          >
            <h2 className="body-large font-bold">{pick(copy.paper.keyStatus, locale)}</h2>
            <span className="body-small">{pick(copy.paper.keyChecked, locale)}</span>
          </section>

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
