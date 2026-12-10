import { Check } from "lucide-react";
import type { AppLocale } from "@/types/components/language";

/**
 * The language choices and their card, shared by the onboarding language step and the Profile "Select Language"
 * modal so both look the same. Plain on purpose (client, 2026-12-10: images only in the exam step): white card, name,
 * 2px brand border + soft-blue fill when selected, round radio that fills with a check.
 */
export const LANGUAGE_OPTIONS: { id: string; title: string; code: AppLocale }[] = [
  { id: "हिंदी", title: "हिंदी", code: "hi" },
  { id: "English", title: "English", code: "en" },
  { id: "मराठी", title: "मराठी", code: "mr" },
];

export type LanguageOption = (typeof LANGUAGE_OPTIONS)[number];

/**
 * `responsive`: a row on phones, a vertical card from md (the onboarding step's 3-column grid).
 * `row`: always a row (the modal).
 */
export default function LanguageOptionCard({
  lang,
  selected,
  onSelect,
  layout = "responsive",
}: {
  lang: LanguageOption;
  selected: boolean;
  onSelect: () => void;
  layout?: "responsive" | "row";
}) {
  const responsive = layout === "responsive";
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`relative flex cursor-pointer items-center gap-3 rounded-[8px] border px-4 text-left transition ${
        responsive ? "justify-between py-4" : "justify-between py-3"
      } ${
        selected
          ? "border-2 border-[var(--color-brand)] bg-[var(--color-primary-bg-soft)] shadow-md"
          : `border-[var(--surface-border-gray-subtle)] bg-white ${responsive ? "md:hover:shadow-sm" : "hover:border-[var(--color-primary-subtle)]"}`
      }`}
    >
      <span className={`min-w-0 flex-1 !font-bold text-surface-gray-normal ${responsive ? "heading-small" : "body-large"}`}>
        {lang.title}
      </span>
      <span
        aria-hidden="true"
        className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${
          selected ? "border-[var(--color-brand)] bg-[var(--color-brand)] text-white" : "border-[var(--surface-border-gray-subtle)]"
        }`}
      >
        {selected && <Check size={13} strokeWidth={3.5} />}
      </span>
    </button>
  );
}
