/**
 * Academy accounts: `users.academy` holds the academy name ("Vidya Path Academy", older rows may still hold a slug
 * such as "abc-academy"), NULL for a normal learner. The place comes from the admin user Edit page and lives in the
 * existing `users.metadata.academy_profile` ({ name, location }). The name always comes from the column; a slug is
 * written out ("abc-academy" -> "Abc Academy").
 */
export type AcademyProfile = { name?: string | null; location?: string | null };
export type AcademyInfo = { slug: string; name: string; location: string | null; initials: string; logo?: string };

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function initialsOf(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0].charAt(0) + words[1].charAt(0) : name.slice(0, 2);
  return letters.toUpperCase();
}

export function getAcademyInfo(slug: string | null | undefined, profile?: AcademyProfile | null): AcademyInfo | null {
  const cleanSlug = slug?.trim();
  if (!cleanSlug) return null;
  const written = cleanSlug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  const name = written;
  return { slug: cleanSlug, name, location: clean(profile?.location) || null, initials: initialsOf(name) };
}
