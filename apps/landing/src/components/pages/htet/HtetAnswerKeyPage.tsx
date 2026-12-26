import Button from "@clearcut/ui/button";
import Chip from "@clearcut/ui/chip";
import type { Locale } from "@/lib/i18n/config";
import { htetPyqPaths, HTET_ANSWER_KEY, HTET_LEVELS, pick, toSubject } from "@/lib/data/htetPapers";
import { BSEH_URL } from "@/lib/data/htetInfo";
import type { HtetCatalog } from "@/lib/api/htetPyq";
import HtetShell from "./HtetShell";
import HtetPdfButtons from "./HtetPdfButtons";
import { FactRows, HTET_CARD_CLASS, PageIntro, PillLink, SectionHeading } from "./HtetParts";
import { HTET_COPY } from "./htetPaperCopy";

const CARD_PAD = `flex flex-col gap-2.5 p-3.5 ${HTET_CARD_CLASS}`;

// {HTET_PYQ_BASE} — answer key page (design 4). Everything under "Download by level" comes from the backend list:
// a level shows the papers that have an answer key (newest year first), a level without one says it is coming soon.
export default function HtetAnswerKeyPage({ locale, catalog }: { locale: Locale; catalog: HtetCatalog }) {
  const copy = HTET_COPY;
  const key = HTET_ANSWER_KEY;

  return (
    <HtetShell
      locale={locale}
      sectionId="htet-answer-key"
      crumbs={[
        { name: pick(copy.home, locale), url: "/" },
        { name: pick(copy.htet, locale), url: htetPyqPaths.answerKey },
        { name: pick(copy.answerKey, locale) },
      ]}
    >
      <div className="space-y-[18px]">
        <PageIntro h1={pick(copy.key.h1, locale)} lines={[pick(copy.key.intro, locale)]} />

        <section className="space-y-2.5">
          <SectionHeading>{pick(copy.key.byLevel, locale)}</SectionHeading>
          {HTET_LEVELS.slice()
            .reverse()
            .map((level) => {
              const rows = (catalog[level.key] ?? [])
                .flatMap((subject) => subject.years.filter((y) => y.files.key).map((y) => ({ subject, year: y.year, files: y.files })))
                .sort((a, b) => b.year - a.year);
              return (
                <div key={level.key} className={CARD_PAD}>
                  <div className="flex items-center justify-between gap-2.5">
                    <b className="text-text-gray-normal">{pick(level.label, locale)}</b>
                    {rows.length === 0 && (
                      <Chip size="md" className="shrink-0 bg-[var(--color-warning-bg-soft)] text-[var(--color-warning-strong)]">
                        {pick(copy.key.soon, locale)}
                      </Chip>
                    )}
                  </div>
                  {rows.length > 0 && (
                    <ul className="divide-y divide-border-gray-subtle">
                      {rows.map(({ subject, year, files }) => {
                        const name = pick(toSubject(subject.slug, subject.name).name, locale);
                        return (
                          <li key={`${subject.slug}-${year}`} className="flex items-center justify-between gap-2 py-2.5">
                            <b className="body-medium min-w-0 flex-1 !font-semibold text-text-gray-normal">{`${name} ${year}`}</b>
                            <HtetPdfButtons locale={locale} level={level.key} subject={subject.slug} year={year} files={files} label={`${name} ${year}`} />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
        </section>

        <section className="space-y-2.5">
          <SectionHeading>{pick(copy.key.dates, locale)}</SectionHeading>
          <FactRows rows={key.dates.map((row) => ({ label: pick(row.label, locale), value: pick(row.value, locale) }))} />
        </section>

        <section className={CARD_PAD}>
          <SectionHeading>{pick(copy.key.howTo, locale)}</SectionHeading>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5">
            {pick(key.steps, locale).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <Button asChild variant="outlined" size="lg" rounded="50px" fullWidth>
          <a href={BSEH_URL} target="_blank" rel="noopener noreferrer">
            {pick(copy.key.official, locale)}
          </a>
        </Button>
        <PillLink href={htetPyqPaths.level("level-3-pgt")}>{pick(copy.key.papersLink, locale)}</PillLink>
      </div>
    </HtetShell>
  );
}
