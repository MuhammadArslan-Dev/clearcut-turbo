// HTET question paper / sample / answer key PDFs (phase 186). The backend (`/api/v2/htet/pyq`) is the only place that
// knows the stored links and it lists only files it can really serve. Everything shown on the HTET pages (levels with
// papers, years, subjects, which of the three buttons) is derived from that list. Nothing here is hardcoded and no
// PDF link is ever sent to the page: files are opened through the backend's file endpoint.
import type { HtetLevelKey } from "@/lib/data/htetPapers";

export type HtetPdfKind = "question" | "sample" | "key";
export type HtetFiles = Record<HtetPdfKind, boolean>;

export type HtetCatalogSubject = { slug: string; name: string; years: { year: number; files: HtetFiles }[] };
export type HtetCatalog = Partial<Record<HtetLevelKey, HtetCatalogSubject[]>>;

type ApiFile = { name: string } | null;
type ApiResponse = {
  data?: {
    levels?: {
      key: string;
      subjects: { slug: string; name: string; years: { year: number; question_paper: ApiFile; sample: ApiFile; answer_key: ApiFile }[] }[];
    }[];
  };
};

const SERVER_API = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "";
const PUBLIC_API = process.env.NEXT_PUBLIC_API_URL || "";
const LEVEL_KEYS: readonly string[] = ["level-1-prt", "level-2-tgt", "level-3-pgt"];

/** What the backend has, by level. A backend that is down gives an empty catalog (every level reads "Coming soon"). */
export async function getHtetCatalog(): Promise<HtetCatalog> {
  if (!SERVER_API) return {};
  try {
    const res = await fetch(`${SERVER_API}/api/v2/htet/pyq`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300, tags: ["htet-pyq"] },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return {};
    const body = (await res.json()) as ApiResponse;
    const catalog: HtetCatalog = {};
    for (const level of body.data?.levels ?? []) {
      if (!LEVEL_KEYS.includes(level.key)) continue;
      const subjects: HtetCatalogSubject[] = [];
      for (const subject of level.subjects ?? []) {
        const years = (subject.years ?? [])
          .map((y) => ({ year: y.year, files: { question: Boolean(y.question_paper), sample: Boolean(y.sample), key: Boolean(y.answer_key) } }))
          .filter((y) => y.files.question || y.files.sample || y.files.key);
        if (years.length) subjects.push({ slug: subject.slug, name: subject.name, years });
      }
      if (subjects.length) catalog[level.key as HtetLevelKey] = subjects;
    }
    return catalog;
  } catch {
    return {};
  }
}

/** Years of one level that have at least one file, newest first. */
export function catalogYears(catalog: HtetCatalog, level: HtetLevelKey): number[] {
  const years = new Set<number>();
  for (const subject of catalog[level] ?? []) for (const y of subject.years) years.add(y.year);
  return [...years].sort((a, b) => b - a);
}

/** Subjects of one level and year that have at least one file, with the files they have. */
export function catalogSubjects(catalog: HtetCatalog, level: HtetLevelKey, year: number): { slug: string; name: string; files: HtetFiles }[] {
  const rows: { slug: string; name: string; files: HtetFiles }[] = [];
  for (const subject of catalog[level] ?? []) {
    const found = subject.years.find((y) => y.year === year);
    if (found) rows.push({ slug: subject.slug, name: subject.name, files: found.files });
  }
  return rows;
}

function query(level: HtetLevelKey, subject: string, year: number, extra?: Record<string, string>): string {
  return new URLSearchParams({ level, subject, year: String(year), ...extra }).toString();
}

/** Public file endpoint (question and sample papers): a plain link that opens in the browser's own PDF viewer. */
export function htetPublicFileUrl(kind: "question" | "sample", level: HtetLevelKey, subject: string, year: number): string {
  return `${PUBLIC_API}/api/v2/htet/pyq/file/${kind}?${query(level, subject, year)}`;
}

/** Login-only endpoint that returns a short-lived signed link to the answer key. */
export function htetKeyLinkUrl(level: HtetLevelKey, subject: string, year: number): string {
  return `${PUBLIC_API}/api/v2/htet/pyq/file/key-link?${query(level, subject, year)}`;
}
