import Text from "@clearcut/ui/text";
import LocaleLink from "./LocaleLink";
import { getDict, Locale } from "@/lib/dictionary";
import { SOFT_BORDER } from "./syllabus-tracker/styles";

const iconProps = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const ImageIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" {...iconProps}>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="M21 15l-5-5L5 21" />
  </svg>
);

const CalculatorIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" {...iconProps}>
    <rect x="5" y="3" width="14" height="18" rx="2" />
    <path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" />
  </svg>
);

const ChevronIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" {...iconProps} strokeWidth={2.5}>
    <path d="M9 6l6 6-6 6" />
  </svg>
);

/** Links to the standalone single-purpose tool pages — the hub's own tool already covers all of these via its preset tiles, but each gets its own URL/copy for search traffic, same reasoning as the per-exam spoke pages. */
export default function MoreTools({
  locale = "en",
  title,
  items,
}: {
  locale?: Locale;
  /** Own heading + links (e.g. the tracker linking to the other tools); default = the resizer's single-purpose tools. */
  title?: string;
  items?: { href: string; tool: "resizer" | "age-eligibility-calculator"; label: string; sublabel?: string }[];
}) {
  const t = getDict(locale).moreTools;
  const tools = items ?? [
    { href: "/add-name-date", ...t.items.addNameDate },
    { href: "/image-compressor", ...t.items.imageCompressor },
    { href: "/signature-compressor", ...t.items.signatureCompressor },
    { href: "/75-face-coverage", ...t.items.faceCoverage },
  ];

  // Own items = a page section: aligned with the sections above it, icon + chevron rows.
  return (
    <div className={items ? "max-w-[1080px] mx-auto mt-5 px-4 md:mt-8" : "max-w-[1080px] mx-auto mt-16 md:mt-20 px-2"}>
      <Text
        as="h2"
        variant={items ? "heading-small" : "body-large"}
        weight="semibold"
        color="gray-normal"
        className={items ? "mb-3 md:mb-4" : "mb-3 text-center"}
      >
        {title ?? t.title}
      </Text>
      <div className={items ? "grid grid-cols-1 sm:grid-cols-2 gap-1 sm:gap-6" : "grid grid-cols-2 sm:grid-cols-4 gap-3"}>
        {tools.map((tool) => (
          <LocaleLink
            key={"tool" in tool ? tool.tool : tool.href}
            locale={locale}
            href={tool.href}
            tool={"tool" in tool ? tool.tool : undefined}
            className={`group flex ${items ? `items-center gap-3 px-3 py-1.5 sm:gap-5 sm:px-6 sm:py-6 ${SOFT_BORDER}` : "flex-col gap-1 px-4 py-3 border border-[var(--color-border-gray-subtle)]"} rounded-xl bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)] transition-all hover:border-brand hover:shadow-[0_4px_18px_rgba(0,0,0,0.06)] hover:-translate-y-0.5`}
          >
            {"tool" in tool && (
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${SOFT_BORDER} sm:h-12 sm:w-12 ${tool.tool === "resizer" ? "text-brand" : "text-[var(--color-success)]"}`}>
                {tool.tool === "resizer" ? <ImageIcon /> : <CalculatorIcon />}
              </span>
            )}
            <span className={items ? "min-w-0 flex-1" : "contents"}>
              <Text
                as="p"
                variant="body-medium"
                weight={items ? "medium" : "semibold"}
                color="gray-normal"
                className="group-hover:text-brand transition-colors"
              >
                {tool.label}
              </Text>
              {tool.sublabel && (
                <Text as="p" variant="body-small" color="gray-muted">
                  {tool.sublabel}
                </Text>
              )}
            </span>
            {items && (
              <span aria-hidden="true" className="shrink-0 text-text-gray-normal">
                <ChevronIcon />
              </span>
            )}
          </LocaleLink>
        ))}
      </div>
    </div>
  );
}
