"use client";

import { useRef, type ReactNode } from "react";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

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
  dotClass,
}: {
  id?: string;
  title: string;
  count?: number;
  children: ReactNode;
  /** Tailwind width of one card, e.g. "basis-[78%] md:basis-[340px]". */
  itemClass: string;
  /** Small coloured dot before the title (design: red / grey / light grey). */
  dotClass?: string;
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
      <div className="mb-2 mt-5 flex items-center gap-2 px-4 md:mb-3 md:mt-7 md:px-9">
        {dotClass && <span className={clsx("block h-2 w-2 rounded-full", dotClass)} aria-hidden="true" />}
        <h2 className="heading-large !font-bold text-surface-gray-normal">{title}</h2>
        {count != null && (
          <span className="body-xsmall rounded-full border border-gray-200 bg-white px-2 !font-bold text-surface-gray-muted">
            {count}
          </span>
        )}
        <span className="ml-auto flex items-center gap-2">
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
