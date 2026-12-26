import Button from "@clearcut/ui/button";
import Chip from "@clearcut/ui/chip";
import type { Locale } from "@/lib/i18n/config";
import { htetPyqPaths, HTET_ANSWER_KEY, HTET_UPDATED_ON, getLevel, pick } from "@/lib/data/htetPapers";
import { BSEH_URL } from "@/lib/data/htetInfo";
import HtetShell from "./HtetShell";
import { FactRows, HTET_CARD_CLASS, PageIntro, PillLink, SectionHeading } from "./HtetParts";
import { HTET_COPY } from "./htetPaperCopy";
import { formatHtetDate } from "./formatHtetDate";

const CARD_PAD = `flex flex-col gap-2.5 p-3.5 ${HTET_CARD_CLASS}`;

// /teaching/htet/Pyq-answer_key (HTET_PYQ_BASE) — information page (design 4).
export default function HtetAnswerKeyPage({ locale }: { locale: Locale }) {
  const copy = HTET_COPY;
  const key = HTET_ANSWER_KEY;

  return (
    <HtetShell
      locale={locale}
      sectionId="htet-answer-key"
      crumbs={[
        { name: pick(copy.home, locale), url: "/" },
        { name: pick(copy.htet, locale), url: "/htet" },
        { name: pick(copy.answerKey, locale) },
      ]}
    >
      <div className="space-y-[18px]">
        <PageIntro
          h1={pick(copy.key.h1, locale)}
          lines={[`${pick(copy.updated, locale)} ${formatHtetDate(HTET_UPDATED_ON, locale)}`]}
        />

        <section className="rounded-[10px] border border-[var(--color-brand)]/30 bg-[var(--color-brand)]/10 p-4 text-text-gray-normal">
          <b>{pick(copy.key.notReleased, locale)}</b> {pick(key.status, locale)}
        </section>

        <section className={CARD_PAD}>
          <SectionHeading>{pick(copy.key.byLevel, locale)}</SectionHeading>
          <ul className="divide-y divide-border-gray-subtle">
            {key.byLevel.map((row) => {
              const level = getLevel(row.level);
              return (
                <li key={row.level} className="flex items-center justify-between gap-2.5 py-2.5">
                  <span className="min-w-0">
                    <b className="block text-text-gray-normal">{level ? pick(level.short, locale) : row.level}</b>
                    <span className="body-small block text-text-gray-muted">{pick(row.when, locale)}</span>
                  </span>
                  <Chip size="md" className="shrink-0 bg-[var(--color-warning-bg-soft)] text-[var(--color-warning-strong)]">
                    {pick(row.state, locale)}
                  </Chip>
                </li>
              );
            })}
          </ul>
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

        <Button asChild variant="outlined" size="lg" rounded="50px" fullWidth >
          <a href={BSEH_URL} target="_blank" rel="noopener noreferrer">
            {pick(copy.key.official, locale)}
          </a>
        </Button>
        <PillLink href={htetPyqPaths.list("level-3-pgt", 2025)}>
          {pick(copy.key.papersLink, locale)}
        </PillLink>
      </div>
    </HtetShell>
  );
}
