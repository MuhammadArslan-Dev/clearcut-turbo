import { STATIC_EXAMS } from "@/lib/data/staticExams";

/**
 * Active exams from the backend (`GET /api/blog/exam?status=active`, public),
 * for small "exams we cover" strips such as the referral invite page. Cached
 * for an hour per server; when the backend cannot be reached the static
 * snapshot (`STATIC_EXAMS`, same endpoint) is used, so the strip never breaks.
 */
export type ActiveExam = { id: number | string; shortName: string; name: string; logoUrl: string };

const API_BASE = process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "";

function fromStatic(): ActiveExam[] {
  return STATIC_EXAMS.filter((e) => e.status === "Active" && e.logo_url).map((e) => ({
    id: e.exam_id,
    shortName: e.short_name,
    name: e.name,
    logoUrl: e.logo_url as string,
  }));
}

export async function getActiveExams(): Promise<ActiveExam[]> {
  if (!API_BASE) return fromStatic();
  try {
    const res = await fetch(`${API_BASE}/api/blog/exam?status=active`, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600, tags: ["active-exams"] },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return fromStatic();
    const body = (await res.json()) as {
      data?: { id?: number; short_name?: string | null; name?: string | null; logo_url?: string | null; status?: string }[];
    };
    const exams = (Array.isArray(body?.data) ? body.data : [])
      .filter((e) => e.status === "Active" && e.short_name && e.logo_url)
      .map((e) => ({ id: e.id ?? (e.short_name as string), shortName: e.short_name as string, name: e.name ?? "", logoUrl: e.logo_url as string }));
    return exams.length ? exams : fromStatic();
  } catch {
    return fromStatic();
  }
}
