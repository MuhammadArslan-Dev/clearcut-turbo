import type { ReactNode } from "react";
import Header from "@/components/layout/headers/Header";
import FooterWrap from "@/components/layout/FooterWrap";
import Section from "@/components/global/Section";
import JsonLd from "@clearcut/ui/json-ld";
import { buildLocalizedUrl } from "@/lib/seo/metadata";
import type { Locale } from "@/lib/i18n/config";
import HtetBreadcrumbs from "./HtetBreadcrumbs";
import HtetLocaleToggle from "./HtetLocaleToggle";

export type HtetCrumb = { name: string; url?: string };

// Page frame shared by the HTET hub / papers / answer key / article pages:
// the landing Header and footer, the visible breadcrumb and its JSON-LD.
// (`HtetInfoPage` keeps its own copy of this frame, untouched.)
export default function HtetShell({
  locale,
  sectionId,
  crumbs,
  maxWidth = "max-w-3xl",
  children,
}: {
  locale: Locale;
  sectionId: string;
  crumbs: HtetCrumb[];
  maxWidth?: string;
  children: ReactNode;
}) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      ...(crumb.url ? { item: buildLocalizedUrl(locale, crumb.url) } : {}),
    })),
  };

  return (
    <>
      <JsonLd data={schema} />
      <Header items={[]} linkShow={false} />
      <div className="bg-background-gray-subtle">
        <Section sectionId={sectionId} maxWidth={maxWidth} padding="py-4 md:py-yd-section px-4">
          <div className="mb-4 flex items-start justify-between gap-3">
            <HtetBreadcrumbs items={crumbs} />
            <HtetLocaleToggle locale={locale} />
          </div>
          <div className="body-medium text-text-gray-normal">{children}</div>
        </Section>
      </div>
      <FooterWrap />
    </>
  );
}
