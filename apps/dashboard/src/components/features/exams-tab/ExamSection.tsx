"use client";

import { useRef, type ReactNode } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { ArrowRight, Bell, ChevronLeft, ChevronRight, Clock, RotateCw } from "lucide-react";
import { GraduationCapIcon } from "@/components/ui/icons";

/** Section title tile (design "improved section titles"): soft tinted square + coloured icon, product tokens only. */
const TONE_BG = {
  brand: "bg-[var(--color-primary-bg-soft)]",
  danger: "bg-[var(--color-danger-bg-soft)]",
  gray: "bg-gray-200",
  light: "bg-gray-200/70",
} as const;
const TONE_TEXT = {
  brand: "text-brand",
  danger: "text-[var(--color-danger)]",
  gray: "text-[var(--color-text-gray-subtle)]",
  light: "text-surface-gray-muted",
} as const;
export type SectionTone = keyof typeof TONE_TEXT;
export type SectionIcon = "grad" | "clock" | "bell" | "refresh";

function SectionIconView({ icon }: { icon: SectionIcon }) {
  const p = { size: 20, "aria-hidden": true } as const;
  if (icon === "grad") return <GraduationCapIcon size={20} variant="outline" color="currentColor" />;
  if (icon === "clock") return <Clock {...p} />;
  if (icon === "bell") return <Bell {...p} />;
  return <RotateCw {...p} />;
}

/**
 * Titled swipe row (Exams tab, phase 145): phone = edge-to-edge snap row with a "swipe" hint; desktop = same row
 * with `<` `>` buttons. Children are the cards; each gets the row's item width through `itemClass`.
 */
export default function ExamSection({
  id,
  title,
  count,
  children,
  itemClass,
  subtitle,
  icon,
  tone,
  onBand,
}: {
  id?: string;
  title: string;
  count?: number;
  children: ReactNode;
  /** Tailwind width of one card, e.g. "basis-[78%] md:basis-[340px]". */
  itemClass: string;
  /** One-line muted sub-title under the title. */
  subtitle?: string;
  icon: SectionIcon;
  tone: SectionTone;
  /** Inside a coloured `SectionBand` (phase 154): white icon tile + count pill, tighter top margin. */
  onBand?: boolean;
}) {
  const t = useTranslations("examType");
  const ref = useRef<HTMLDivElement | null>(null);
  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };
  const items = Array.isArray(children) ? children : [children];

  return (
    <section id={id} className="scroll-mt-4" data-testid={id ? `exams-${id}` : undefined}>
      <div className={clsx("mb-3 flex items-center gap-3 px-4 md:mb-3.5 md:px-9", onBand ? "mt-3.5 md:mt-5" : "mt-6 md:mt-8")}>
        <span
          className={clsx(
            "flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl md:h-11 md:w-11 md:rounded-[13px]",
            onBand ? "bg-white" : TONE_BG[tone],
            TONE_TEXT[tone],
          )}
        >
          <SectionIconView icon={icon} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="heading-large !font-bold flex items-center gap-2 text-surface-gray-normal">
            <span className="min-w-0 truncate">{title}</span>
            {count != null && (
              <span className={clsx("body-xsmall shrink-0 rounded-full px-2 py-0.5 !font-bold", onBand ? "bg-white" : TONE_BG[tone], TONE_TEXT[tone])}>
                {count}
              </span>
            )}
          </h2>
          {subtitle && <p className="body-small text-surface-gray-subtle">{subtitle}</p>}
        </div>
        <span className="flex shrink-0 items-center gap-2">
          <span className="body-xsmall flex items-center gap-1 !font-semibold text-surface-gray-muted md:hidden">
            {t("swipe")} <ArrowRight size={13} aria-hidden="true" />
          </span>
          <span className="hidden items-center gap-2 md:flex">
            {([-1, 1] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                onClick={() => go(dir)}
                aria-label={dir === -1 ? t("scrollLeft") : t("scrollRight")}
                className="flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border border-gray-200 bg-white text-surface-gray-subtle hover:border-brand hover:text-brand"
              >
                {dir === -1 ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
              </button>
            ))}
          </span>
        </span>
      </div>
      <div
        ref={ref}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-hidden px-4 pb-2.5 pt-1 [scroll-padding:0_16px] [scrollbar-width:none] md:gap-4 md:px-9 md:pb-3 md:[scroll-padding:0_36px] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((child, i) => (
          <div key={i} className={clsx("min-w-0 shrink-0 snap-start", itemClass)}>
            {child}
          </div>
        ))}
      </div>
    </section>
  );
}
