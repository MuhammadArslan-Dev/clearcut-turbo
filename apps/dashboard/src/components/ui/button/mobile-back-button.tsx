import { ArrowIcon } from "../icons";

type Props = {
  onBack: () => void;
  label?: string;
  /**
   * "brand": deep-blue app bar with a white back arrow + `title` (Personal
   * Details redesign, same look as `ReferralLayout`'s phone header). Omitted =
   * the original white "← Back" bar.
   */
  tone?: "brand";
  /** Shown beside the arrow in the brand bar; `label` becomes its aria-label. */
  title?: string;
};

export function MobileBackButton({ onBack, label = "Back", tone, title }: Props) {
  if (tone === "brand") {
    return (
      <header className="sticky top-0 z-10 flex items-center gap-2 bg-[var(--color-brand-dark)] px-2 py-2 text-white shadow-[0_1px_0_var(--color-brand-dark)]">
        <button
          type="button"
          onClick={onBack}
          aria-label={label}
          className="flex h-10 w-10 items-center justify-center rounded-full text-white active:bg-white/15"
        >
          <ArrowIcon color="currentColor" />
        </button>
        {title && <h1 className="min-w-0 flex-1 truncate heading-medium !font-bold text-white">{title}</h1>}
      </header>
    );
  }

  return (
    <div className=" sticky top-0 z-10 bg-white">
      <div className="h-[70px] flex items-center px-3">
        <button
          onClick={onBack}
          className="heading-sm flex items-center !font-semibold text-surface-gray-normal"
        >
          <ArrowIcon /> <p>{label}</p>
        </button>
      </div>
    </div>
  );
}
