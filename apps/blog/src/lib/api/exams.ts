// src/lib/api/exams.ts
// Resolves a blog URL exam segment (e.g. "ctet", "CTET", "teaching_CTET") to the
// canonical exam `exam_id` used to scope post queries. Posts reference exams by
// `exam_id` (e.g. "teaching_CTET"), but URLs use a short, lowercase form — so we
// match the segment against each exam's exam_id / short_name flexibly.
import "server-only";
import { createFetchClient } from "@clearcut/api/fetch-client";
import { matchExamSegment, type ExamIdentity } from "@/lib/blog/exam-segment";

// Falls back to the known production CMS if the env var isn't set (e.g. a
// deploy environment missing/misconfiguring the secret) — this used to
// throw at module load, which took down every page that imports this file
// the moment the env var was blank, rather than just degrading gracefully.
const PAYLOAD_URL =
  process.env.NEXT_PUBLIC_PAYLOAD_URL || "https://payloadcms.clearcutoff.in";

if (!process.env.NEXT_PUBLIC_PAYLOAD_URL) {
  console.warn(
    "NEXT_PUBLIC_PAYLOAD_URL is not set — falling back to https://payloadcms.clearcutoff.in",
  );
}

// 24 h, same as the blog listing/post pages that use it (CC-151) — a
// shorter fetch window would cap those pages' ISR lifetime. The CMS exam
// list changes rarely.
const client = createFetchClient({ baseUrl: PAYLOAD_URL, defaultRevalidate: 86400 });

export type ExamLite = ExamIdentity;

/**
 * Resolve a URL exam segment to its exam record, or null when the CMS has no
 * such exam. THROWS when the CMS cannot be read: the blog listing and post
 * pages are ISR, and turning a CMS blip into "unknown exam" would cache a
 * 404 (or a noindex) for a real exam for a day. A throw fails the render
 * (5xx, never cached; the last good page keeps being served). Phase 136.
 * Matching rule: lib/blog/exam-segment.ts.
 */
export async function resolveExamOrThrow(segment: string): Promise<ExamLite | null> {
  if (!segment) return null;
  const data = await client.fetchJson<{ docs?: ExamLite[] }>("/api/exams?limit=100&depth=0");
  return matchExamSegment(data.docs ?? [], segment);
}

/**
 * Resolve a URL exam segment to its exam record, or null if unknown — and
 * also null when the CMS call fails (for callers that degrade gracefully,
 * e.g. the sitemaps). Pages that 404 on "unknown" use resolveExamOrThrow.
 */
export async function resolveExam(segment: string): Promise<ExamLite | null> {
  try {
    return await resolveExamOrThrow(segment);
  } catch (error) {
    console.error(`Failed to resolve exam segment "${segment}":`, error);
    return null;
  }
}

/** Resolve a URL exam segment to its canonical `exam_id`, or null if unknown. */
export async function resolveExamId(segment: string): Promise<string | null> {
  return (await resolveExam(segment))?.exam_id ?? null;
}

/** Human-readable exam label (short_name preferred) for a resolved exam. */
export function examLabelOf(exam: ExamLite | null, fallback: string): string {
  return exam?.short_name || exam?.name || fallback;
}
