import { getTranslations } from "next-intl/server";
import Text from "@clearcut/ui/text";
import type { Locale } from "@/lib/i18n/config";
import { examToolLinks } from "@/lib/data/examToolLinks";

/**
 * "More for {exam}" links from an exam's course page to its free Tools pages
 * (resizer, age calculator). Same markup as the HTET information pages'
 * related-links list (HtetInfoPage). Server-rendered so the links are in the
 * HTML. Plain <a>: Tools is a separate deployment behind the Worker, not a
 * landing route, so a client-side Link would not find it. Phase 136.
 */
export default async function ExamToolLinks({
  code,
  examName,
  locale,
}: {
  code: string;
  examName: string;
  locale: Locale;
}) {
  const links = examToolLinks(code, locale);
  if (links.length === 0) return null;
  const t = await getTranslations({ locale, namespace: "examToolLinks" });

  return (
    <nav aria-label={t("title", { exam: examName })} className="space-y-2 bg-white px-4 pb-6">
      <Text as="h2" variant="heading-small" weight="semibold" color="gray-normal">
        {t("title", { exam: examName })}
      </Text>
      <ul className="space-y-1">
        {links.map((link) => (
          <li key={link.kind}>
            <a href={link.href} className="text-brand underline">
              {t(link.kind, { exam: examName })}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
