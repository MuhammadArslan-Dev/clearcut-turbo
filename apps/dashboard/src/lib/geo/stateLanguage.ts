import type { AppLocale } from "@/types/components/language";

/**
 * Onboarding: which app language to show first for a learner's state (client request, 2026-12-10).
 * Regions are ISO 3166-2:IN codes as geoip-lite reports them (HR, MH, DL, ...). The result only REORDERS the
 * language cards; nothing is preselected and no card is ever hidden.
 */

/** The order the language cards had before location was used. */
export const DEFAULT_LANGUAGE_ORDER: AppLocale[] = ["hi", "en", "mr"];

const MARATHI = new Set(["MH"]);

/** Hindi-belt states and union territories (both ISO spellings where geoip-lite and ISO differ: CT/CG, UT/UK). */
const HINDI = new Set(["HR", "DL", "UP", "MP", "BR", "RJ", "CT", "CG", "JH", "UT", "UK", "HP", "CH", "PB", "GJ", "JK", "LA"]);

/**
 * `null` = do not reorder: no location, a lookup failure, or outside India (country must be "IN"). Every other Indian
 * state (south, east, north-east) = English first, the common language there.
 */
export function suggestedLanguage(country: string | null | undefined, region: string | null | undefined): AppLocale | null {
  if (country !== "IN" || !region) return null;
  const code = region.toUpperCase();
  if (MARATHI.has(code)) return "mr";
  if (HINDI.has(code)) return "hi";
  return "en";
}

/** Put the suggested language first and keep the rest in their usual order. */
export function orderLanguages<T extends { code: AppLocale }>(items: T[], suggested: AppLocale | null | undefined): T[] {
  if (!suggested) return items;
  const first = items.find((i) => i.code === suggested);
  return first ? [first, ...items.filter((i) => i !== first)] : items;
}
