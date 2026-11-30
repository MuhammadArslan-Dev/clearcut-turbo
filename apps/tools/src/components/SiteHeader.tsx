import MainAppLogo from "./icons/main-app-logo";
import LocaleSwitcher from "./LocaleSwitcher";
import { Locale } from "@/lib/dictionary";

/**
 * Deliberately minimal — no nav links or auth CTA, just the EN/HI switcher
 * (see dictionary.ts) for tools that actually have a Hindi version. Logo
 * links back to clearcutoff.in itself (each tool here is served under it,
 * e.g. at /tools/resizer, but the logo should still go to the site root,
 * not any one tool's own hub page).
 */
export default function SiteHeader({
  locale = "en",
  showLocaleSwitcher = true,
  tool = "resizer",
  layout = "center",
}: {
  locale?: Locale;
  /** Set false on tools with no Hindi copy — the switcher would otherwise link into pages that have nothing to do with the current tool. */
  showLocaleSwitcher?: boolean;
  /** Which tool's route tree the switcher stays within. */
  tool?: "resizer" | "age-eligibility-calculator" | "syllabus-tracker";
  /** "split" = logo left, switcher right (redesigned pages, phase 139); the logo
   * and switcher can then never overlap on a narrow phone. */
  layout?: "center" | "split";
}) {
  const split = layout === "split";
  const header = (
    <header
      className={
        split
          ? "mx-auto flex w-full max-w-[1080px] items-center justify-between gap-3 px-4 py-2.5 md:py-4"
          : "relative flex items-center justify-center py-4 px-4 md:px-6"
      }
    >
      <a
        href="https://clearcutoff.in"
        aria-label="Clear Cutoff"
        className={split ? "[&>svg]:h-auto [&>svg]:w-[140px] md:[&>svg]:w-[190px]" : undefined}
      >
        <MainAppLogo width={200} height={51} />
      </a>
      {/* Filled by the page's client app (e.g. the tracker's "Log out"). */}
      {split && <div id="cc-header-slot" className="ml-auto" />}
      {showLocaleSwitcher && (
        <div className={split ? "shrink-0" : "absolute right-4 md:right-6 top-1/2 -translate-y-1/2"}>
          <LocaleSwitcher locale={locale} tool={tool} plain={split} />
        </div>
      )}
    </header>
  );

  // Split pages: a white bar with a divider, its content aligned with the page.
  return split ? <div className="border-b border-[var(--color-border-gray-subtle)]/60 bg-white">{header}</div> : header;
}
