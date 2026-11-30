import { Card } from "@clearcut/ui/card";
import Text from "@clearcut/ui/text";
import AppDownloadWidget from "./AppDownloadWidget";
import FAQAccordion from "./FAQAccordion";
import MoreTools from "./MoreTools";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";
import type { Locale } from "@/lib/dictionary";

/**
 * Server-rendered content below the Syllabus Tracker: how it works, FAQs, the
 * other tools and the app banner. The tracker itself is
 * a client-only app (exam data comes from a live API in the browser), so this
 * and SyllabusIntro are the page's indexable text.
 */
export default function SyllabusAbout({ locale = "en" }: { locale?: Locale }) {
  const t = getSyllabusStrings(locale);

  return (
    /* Hidden (not removed) once an exam is chosen — see lib/syllabusFocus. */
    <div data-cc-aside="">
      <section className="max-w-[1080px] mx-auto px-4 pt-4 md:pt-6">
        <Text as="h2" variant="heading-small" weight="semibold" color="gray-normal">
          {t.howTitle}
        </Text>
        {/* One white block of rows on phones, three cards from sm up. */}
        <ol className="mt-3 grid grid-cols-1 gap-0 overflow-hidden rounded-xl sm:grid-cols-3 sm:gap-4 sm:overflow-visible md:mt-4 md:gap-7">
          {t.howSteps.map((step, i) => (
            <li key={step}>
              {/* Card styles these inline, so they go through its props, not classes. */}
              <Card
                bgcolor="white"
                padding="px-3 py-1 sm:px-8 sm:pt-3 sm:pb-7"
                borderRadius="rounded-none sm:rounded-2xl"
                border="border-0 sm:border sm:border-[var(--color-border-gray-subtle)]/60"
                className="flex flex-row items-center gap-3 sm:flex-col sm:items-start"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-brand text-sm !font-medium text-brand md:h-10 md:w-10">
                  {i + 1}
                </span>
                <Text as="span" variant="body-medium" color="gray-subtle">
                  {step}
                </Text>
              </Card>
            </li>
          ))}
        </ol>

        <Text as="h2" variant="heading-small" weight="semibold" color="gray-normal" className="mt-5 mb-3 md:mt-8 md:mb-4">
          {t.faqTitle}
        </Text>
        <FAQAccordion compact items={t.faqs.map((f, i) => ({ id: `faq-${i + 1}`, title: f.q, content: f.a }))} />
      </section>

      <MoreTools
        locale={locale}
        title={t.moreToolsTitle}
        items={[
          { href: "/", tool: "resizer", label: t.moreResizer },
          { href: "/", tool: "age-eligibility-calculator", label: t.moreAge },
        ]}
      />
      <AppDownloadWidget locale={locale} variant="compact" />
    </div>
  );
}
