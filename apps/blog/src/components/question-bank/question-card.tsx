import { getTranslations } from "next-intl/server";
import { Chip } from "@clearcut/ui/chip";
import { limitChars } from "@clearcut/utils/text-limit";
import type { CardQuestion } from "@/lib/question-bank/card-model";
import { pagePath } from "@/lib/question-bank/pagination";
import { stripHtml } from "@/utils/section-search";
import RichText from "./rich-text";
import { renderMathText } from "@/lib/math/katex-render";
import QuestionInteraction from "./question-interaction";

// Share/Report show a few lines of the question; no need to send the whole
// text a second time.
const SHARE_TEXT_CHARS = 400;

/**
 * One question, rendered on the server: heading, group label, question text
 * (markdown + KaTeX), image and options. The correct answer and the
 * explanation are NOT in this HTML (phase 188): `QuestionInteraction` (option
 * picking and the reveal, the only client component here) fetches them after
 * login from /api/question-answer. It receives plain data only.
 *
 * `data-tr` marks content that belongs to one course language (en | hi) —
 * hidden by CSS when the other is selected; "both" always shows. The
 * toolbar reads `data-qcard`, `data-g-en`/`data-g-hi` and `[data-qs]` text to
 * search/filter this page without re-rendering any card.
 */
export default async function QuestionCard({
  locale,
  card,
  eagerImages,
  exam,
  chapterPaths,
}: {
  locale: string;
  card: CardQuestion;
  /** First card on the page: its images are likely above the fold. */
  eagerImages: boolean;
  exam?: string;
  /** chapter slug -> canonical "<level>/subject/<subject>/<chapter>". */
  chapterPaths?: Record<string, string>;
}) {
  const t = await getTranslations({ locale, namespace: "QuestionCard" });
  const anchorId = `q-${card.id}`;
  const label = (lang: "en" | "hi") => card.labels.find((l) => l.show === "both" || l.show === lang)?.text ?? "";
  const chapterPath = card.chapterSlug ? chapterPaths?.[card.chapterSlug] : undefined;
  const sharePath = chapterPath ? pagePath(chapterPath, card.chapterPage ?? 1) : undefined;

  return (
    <section
      id={anchorId}
      aria-labelledby={`${anchorId}-heading`}
      tabIndex={-1}
      data-qcard=""
      data-n={card.position}
      data-g-en={label("en")}
      data-g-hi={label("hi")}
      // scroll-margin-top keeps a hash jump from landing under the sticky
      // header. bg-white, rounded-xl, p-4/lg:p-5: dashboard's attempt card.
      className="scroll-mt-24 bg-white rounded-xl p-4 lg:p-5 space-y-4 transition-shadow duration-500"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 id={`${anchorId}-heading`} className="heading-large !font-semibold">
          {t("question")} {card.position}
        </h3>
        {card.labels.map((l) => (
          <Chip key={l.show} data-tr={l.show} size="sm" className="surface-text-gray-muted bg-[var(--color-background-gray-subtle)]">
            {l.text}
          </Chip>
        ))}
      </div>

      {card.blocks.map((block) => (
        <div key={block.show} data-tr={block.show} className="space-y-4">
          <div className="body-large !font-normal" data-qs="">
            <RichText>{block.question}</RichText>
          </div>

          {block.questionImage && (
            // Plain <img>, not next/image: an unverified URL in the DB would
            // crash next/image at runtime.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={block.questionImage}
              alt=""
              width={160}
              height={160}
              loading={eagerImages ? undefined : "lazy"}
              decoding="async"
              className="aspect-video w-40 h-40 rounded-md object-cover"
            />
          )}

          <QuestionInteraction
            questionId={card.id}
            position={card.position}
            locale={block.locale}
            options={block.options.map((o) => ({ ...o, html: o.text ? renderMathText(o.text) : null }))}
            lazyImages={!eagerImages}
            questionText={limitChars(stripHtml(block.question).trim(), SHARE_TEXT_CHARS)}
            exam={exam}
            sharePath={sharePath}
          />
        </div>
      ))}
    </section>
  );
}
