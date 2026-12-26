"use client";

import Button from "@clearcut/ui/button";
import Text from "@clearcut/ui/text";
import type { Locale } from "@/lib/i18n/config";
import { pick } from "@/lib/data/htetPapers";
import { HTET_COPY } from "./htetPaperCopy";
import HtetPdfActions, { type HtetPdfTarget } from "./HtetPdfActions";

/**
 * Paper page downloads (phase 186). A paper the backend has PDFs for gets the real buttons; a level or year with no
 * data yet shows the same three buttons as "Coming soon", so nothing looks dead and nothing opens a login for no file.
 */
export default function HtetDownloadActions({ locale, pdf }: { locale: Locale; pdf?: HtetPdfTarget }) {
  if (pdf) return <HtetPdfActions locale={locale} target={pdf} />;
  const copy = HTET_COPY.pdf;
  return (
    <div className="flex flex-col gap-2.5">
      {(["question", "sample", "key"] as const).map((kind) => (
        <Button key={kind} variant={kind === "question" ? "solid" : "outlined"} size="lg" rounded="50px" fullWidth disabled>
          {`${pick(copy[kind], locale)}: ${pick(copy.comingSoon, locale)}`}
        </Button>
      ))}
      <Text as="p" variant="body-small" color="gray-muted" className="text-center">
        {pick(copy.soon, locale)}
      </Text>
    </div>
  );
}
