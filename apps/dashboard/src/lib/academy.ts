/**
 * Academy accounts (demo): `users.academy` holds a slug, NULL for a normal learner. Names and logos live here
 * for now; once the real academy details are in, they move to a table. A slug that is not listed still works:
 * its name is the slug written out ("abc-academy" -> "Abc Academy").
 */
type AcademyInfo = { name: string; logo?: string };

const ACADEMIES: Record<string, AcademyInfo> = {};

export function getAcademyInfo(slug: string | null | undefined): (AcademyInfo & { slug: string }) | null {
  const clean = slug?.trim();
  if (!clean) return null;
  const known = ACADEMIES[clean.toLowerCase()];
  if (known) return { slug: clean, ...known };
  const name = clean
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return { slug: clean, name };
}
