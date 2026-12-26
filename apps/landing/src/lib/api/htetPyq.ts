// HTET question paper / sample / answer key PDFs (phase 186). The backend (`/api/v2/htet/pyq`) is the only place that
// knows the stored links: this file gets names and "is it available" flags, and builds the URLs of the backend's file
// endpoint. No PDF link is ever stored, hardcoded or sent to the browser from here.
import { HTET_PDF_LEVELS, type HtetLevelKey } from "@/lib/data/htetPapers";

export type HtetPdfKind = "question" | "sample" | "key";

export type HtetPdfFile = { name: string };
export type HtetPdfAvailability = Record<HtetPdfKind, HtetPdfFile | null>;

type ApiYear = { year: number; question_paper: HtetPdfFile | null; sample: HtetPdfFile | null; answer_key: HtetPdfFile | null };
type ApiResponse = { data?: { levels?: { key: string; subjects: { slug: string; years: ApiYear[] }[] }[] } };

const SERVER_API = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "";
const PUBLIC_API = process.env.NEXT_PUBLIC_API_URL || "";

/** Only the levels whose data is complete are switched on (see HTET_PDF_LEVELS). */
export function isHtetPdfLevel(level: HtetLevelKey): boolean {
  return HTET_PDF_LEVELS.includes(level);
}

/** What exists for one paper, or null when the level is off, the backend is down or nothing is stored for it. */
export async function getHtetPdfAvailability(level: HtetLevelKey, subject: string, year: number): Promise<HtetPdfAvailability | null> {
  if (!isHtetPdfLevel(level) || !SERVER_API) return null;
  try {
    const res = await fetch(`${SERVER_API}/api/v2/htet/pyq`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 300, tags: ["htet-pyq"] },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as ApiResponse;
    const found = body.data?.levels?.find((l) => l.key === level)?.subjects.find((s) => s.slug === subject)?.years.find((y) => y.year === year);
    if (!found) return null;
    const availability: HtetPdfAvailability = { question: found.question_paper, sample: found.sample, key: found.answer_key };
    return availability.question || availability.sample || availability.key ? availability : null;
  } catch {
    return null;
  }
}

/** The backend's file endpoint for one paper. `key` needs a login token (sent as a Bearer header by the viewer). */
export function htetPdfFileUrl(kind: HtetPdfKind, level: HtetLevelKey, subject: string, year: number, download = false): string {
  const query = new URLSearchParams({ level, subject, year: String(year) });
  if (download) query.set("download", "1");
  return `${PUBLIC_API}/api/v2/htet/pyq/file/${kind}?${query.toString()}`;
}
