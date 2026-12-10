import Image from "next/image";
import { Check } from "lucide-react";
import type { AppLocale } from "@/types/components/language";

/**
 * The language choices and their card, shared by the onboarding language step and the Profile "Select Language"
 * modal so both look the same (ChatGPT design B, 2026-12-10): white card, India Gate / books / Gateway artwork (small
 * transparent webp), 2px brand border + soft-blue fill when selected, round radio that fills with a check.
 */
export const LANGUAGE_OPTIONS: { id: string; title: string; code: AppLocale; art: string }[] = [
  { id: "हिंदी", title: "हिंदी", code: "hi", art: "/images/onboarding/lang-hindi.webp" },
  { id: "English", title: "English", code: "en", art: "/images/onboarding/lang-english.webp" },
  { id: "मराठी", title: "मराठी", code: "mr", art: "/images/onboarding/lang-marathi.webp" },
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
      className={`relative flex cursor-pointer items-center gap-3 rounded-[8px] border px-4 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] ${
        responsive ? "py-3 md:flex-col md:gap-3 md:px-4 md:py-5 md:text-center" : "py-2"
      } ${
        selected
          ? "border-2 border-[var(--color-brand)] bg-[var(--color-primary-bg-soft)] shadow-md"
          : `border-[var(--surface-border-gray-subtle)] bg-white ${responsive ? "md:hover:shadow-sm" : "hover:border-[var(--color-primary-subtle)]"}`
      }`}
    >
      {/* Plain artwork, no tile: small on rows, large on the desktop onboarding cards. */}
      <Image
        src={lang.art}
        alt=""
        width={96}
        height={96}
        unoptimized
        priority
        className={`shrink-0 object-contain ${responsive ? "h-10 w-12 md:h-16 md:w-20" : "h-8 w-10"}`}
      />
      <span className={`min-w-0 flex-1 !font-bold text-surface-gray-normal ${responsive ? "heading-small md:flex-none md:heading-medium" : "body-large"}`}>
        {lang.title}
      </span>
      <span
        aria-hidden="true"
        className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${responsive ? "md:size-6" : ""} ${
          selected ? "border-[var(--color-brand)] bg-[var(--color-brand)] text-white" : "border-[var(--surface-border-gray-subtle)]"
        }`}
      >
        {selected && <Check size={13} strokeWidth={3.5} />}
      </span>
    </button>
  );
}
