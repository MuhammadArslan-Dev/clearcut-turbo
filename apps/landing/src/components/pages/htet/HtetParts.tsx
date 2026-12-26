import type { ReactNode } from "react";
import { Clock } from "lucide-react";
import Button from "@clearcut/ui/button";
import { Link } from "@/i18n/navigation";
import type { HtetStatusTone } from "@/lib/data/htetPapers";

// Small building blocks used by more than one HTET page. They are layout glue
// around @clearcut/ui (Button) and the landing Link, sized to the page designs
// (14px card radius, 44/48px tap targets) with design tokens only.

export const HTET_CARD_CLASS = "rounded-[10px] border border-border-gray-subtle bg-white";

const TONE_CLASS: Record<HtetStatusTone, string> = {
  success: "text-[var(--color-success-strong)]",
  warning: "text-[var(--color-warning-strong)]",
  muted: "text-text-gray-muted",
};

export function PageIntro({ h1, lines, large = false }: { h1: string; lines: string[]; large?: boolean }) {
  return (
    <header className="space-y-1.5">
      <h1
        className={`font-extrabold text-text-gray-normal ${large ? "heading-xlarge" : "heading-large"}`}
      >
        {h1}
      </h1>
      {lines.map((line) => (
        <p key={line} className="body-small text-text-gray-muted">
          {line}
        </p>
      ))}
    </header>
  );
}

/** Label on the left, value on the right, one row per fact (key dates, paper facts, dates). */
export function FactRows({
  rows,
  roomy = false,
}: {
  rows: { label: string; value: string; tone?: HtetStatusTone }[];
  /** Taller rows with a normal-coloured label (the hub's key-dates card). */
  roomy?: boolean;
}) {
  return (
    <dl className={`divide-y divide-border-gray-subtle px-3.5 ${HTET_CARD_CLASS}`}>
      {rows.map((row) => (
        <div key={row.label} className={`flex justify-between gap-3 ${roomy ? "py-2.5" : "py-2"}`}>
          <dt className={roomy ? "text-text-gray-normal" : "text-text-gray-muted"}>{row.label}</dt>
          <dd className={`text-right font-bold ${row.tone ? TONE_CLASS[row.tone] : "text-text-gray-normal"}`}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A whole-card link: title, optional second line, optional chevron. */
export function LinkCard({
  href,
  title,
  subtitle,
  chevron = true,
}: {
  href: string;
  title: string;
  subtitle?: string;
  chevron?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center justify-between gap-3 text-text-gray-normal ${HTET_CARD_CLASS} ${subtitle ? "p-4" : "p-3.5"}`}
    >
      <span className="min-w-0">
        <b className="block">{title}</b>
        {subtitle && <span className="body-small block text-text-gray-muted">{subtitle}</span>}
      </span>
      {chevron && (
        <span aria-hidden="true" className="text-[var(--color-brand-accessible)]">
          ›
        </span>
      )}
    </Link>
  );
}

/** Pill-shaped link button (the shared Button rendered as a locale-aware Link). */
export function PillLink({
  href,
  children,
  variant = "solid",
  size = "lg",
  fullWidth = true,
  ariaLabel,
  className = "",
}: {
  href: string;
  children: ReactNode;
  variant?: "solid" | "outlined";
  /** lg (44px) for the main action of a block; md (36px) for repeated pickers and row actions. */
  size?: "md" | "lg";
  fullWidth?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <Button asChild variant={variant} size={size} rounded="50px" fullWidth={fullWidth} className={className}>
      <Link href={href} aria-label={ariaLabel}>
        {children}
      </Link>
    </Button>
  );
}

/** The dark "practise as a mock test" block that closes the HTET pages. */
export function MockTestBanner({ heading, cta, href }: { heading: string; cta: string; href: string }) {
  return (
    <section className="flex flex-col gap-2.5 rounded-[10px] bg-surface-gray-normal p-5">
      <h2 className="heading-small font-bold text-white">{heading}</h2>
      <Button
        asChild
        variant="solid"
        size="lg"
        rounded="50px"
        fullWidth
        className="!bg-white !text-[var(--color-brand-accessible)]"
      >
        <Link href={href}>{cta}</Link>
      </Button>
    </section>
  );
}

export function SectionHeading({ children }: { children: ReactNode }) {
  return <h2 className="heading-small font-bold text-text-gray-normal">{children}</h2>;
}

/** Centered empty state for a level that has no papers yet. */
export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <section role="status" className={`flex flex-col items-center gap-2 px-5 py-10 text-center ${HTET_CARD_CLASS}`}>
      <span className="flex size-12 items-center justify-center rounded-full bg-surface-gray-normal text-text-gray-muted" aria-hidden="true">
        <Clock size={24} />
      </span>
      <b className="heading-small !font-semibold text-text-gray-normal">{title}</b>
      <p className="body-medium max-w-xs text-text-gray-muted">{text}</p>
    </section>
  );
}
