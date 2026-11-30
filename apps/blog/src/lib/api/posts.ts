// src/lib/api/posts.ts
// Blog-side fetch helpers for exam-based blog posts (Phase 2 of the exam-blogs
// feature). Reads the clearcut-cms Payload `posts` collection over REST. The
// blog renders `content_html` (server-rendered from Lexical) with
// html-react-parser, so no Lexical dependency is needed here.
import 'server-only';
import { createFetchClient } from "@clearcut/api/fetch-client";

import type { Post, PayloadListResponse } from '@/types/blog/post';

// Falls back to the known production CMS if the env var isn't set (e.g. a
// deploy environment missing/misconfiguring the secret) — this used to
// throw at module load, which took down every page that imports this file
// the moment the env var was blank, rather than just degrading gracefully.
const PAYLOAD_URL =
  process.env.NEXT_PUBLIC_PAYLOAD_URL || 'https://payloadcms.clearcutoff.in';

if (!process.env.NEXT_PUBLIC_PAYLOAD_URL) {
  console.warn(
    'NEXT_PUBLIC_PAYLOAD_URL is not set — falling back to https://payloadcms.clearcutoff.in',
  );
}

// 24 h, same as the blog listing/post pages' `revalidate` (CC-151). A page's
// cache lives only as long as its shortest fetch: at 60 s these pages
// regenerated every minute, ~20 Vercel ISR write units each.
const client = createFetchClient({ baseUrl: PAYLOAD_URL, defaultRevalidate: 86400 });

interface GetPostBySlugOptions {
  // Payload locale to request (e.g. 'en', 'hi'). Drives both localized fields
  // and the localized `content_html` output.
  locale?: string;
  // When set, also require the post's exam relationship to match this exam_id,
  // so a slug served under the wrong /{exam}/ URL resolves to null.
  examId?: string;
  // Rethrow a CMS failure instead of returning null (see StrictOption).
  strict?: boolean;
}

/**
 * `strict: true` rethrows a CMS failure instead of degrading to the empty
 * result. The ISR blog listing/post pages use it: an empty result there
 * means a 404 or `noindex` that would be cached for a day, so a failure must
 * fail the render (5xx, never cached) instead (phase 136). Sitemaps and
 * the related-posts block keep the graceful default.
 */
interface StrictOption {
  strict?: boolean;
}

/**
 * Fetch a single published post by slug (optionally scoped to an exam).
 * Returns null both when no matching post is found AND when the CMS call
 * itself fails (network error, timeout, non-2xx) — callers here already
 * treat a falsy result as "not found" (loadPost() falls back to a
 * slug-only lookup, generateMetadata()/the page itself calls notFound()),
 * so degrading a CMS hiccup to the same "not found" path is a graceful
 * empty state rather than crashing the whole page into a 500.
 */
export async function getPostBySlug(
  slug: string,
  { locale, examId, strict }: GetPostBySlugOptions = {},
): Promise<Post | null> {
  const params = new URLSearchParams();
  params.set('where[slug][equals]', slug);
  if (examId) {
    // `exam` is a relationship; filter on the related exam's external key.
    params.set('where[exam.exam_id][equals]', examId);
  }
  if (locale) params.set('locale', locale);
  // depth=1 populates the `exam`/`heroImage` relationships one level deep.
  params.set('depth', '1');
  params.set('limit', '1');

  try {
    const data = await client.fetchJson<PayloadListResponse<Post>>(`/api/posts?${params.toString()}`);
    return data.docs?.[0] ?? null;
  } catch (error) {
    if (strict) throw error;
    console.error(`Network or parsing error fetching post "${slug}":`, error);
    return null;
  }
}

/**
 * Slugs of an exam's posts that have their own Hindi copy. The CMS localizes
 * en + hi with `fallback: true`, so a `locale=hi` read silently returns the
 * English text for untranslated fields; reading hi with fallback disabled and
 * checking the (required, localized) title tells a real Hindi post apart from
 * an English one served under /hi. Empty set on CMS failure — the page then
 * declares no Hindi version rather than a possibly false one.
 */
export async function getHindiPostSlugs(
  examId: string,
  { strict }: StrictOption = {},
): Promise<Set<string>> {
  const params = new URLSearchParams();
  params.set('where[exam.exam_id][equals]', examId);
  params.set('locale', 'hi');
  params.set('fallback-locale', 'none');
  params.set('depth', '0');
  params.set('limit', '1000');
  params.set('select[slug]', 'true');
  params.set('select[title]', 'true');

  try {
    const data = await client.fetchJson<PayloadListResponse<{ slug: string; title?: string | null }>>(
      `/api/posts?${params.toString()}`,
    );
    return new Set((data.docs ?? []).filter((d) => d.title?.trim()).map((d) => d.slug));
  } catch (error) {
    if (strict) throw error;
    console.error(`Network or parsing error fetching Hindi posts for exam "${examId}":`, error);
    return new Set();
  }
}

/**
 * Fetch published posts for an exam (for listings / static params).
 * Returns an empty array when the CMS call fails, instead of throwing —
 * every call site (blog listing page, sitemap generation, related-posts
 * lookup) already handles an empty list as a normal "no posts yet" state,
 * so a CMS hiccup degrades to that same empty state rather than crashing
 * the whole page/route into a 500.
 */
export async function getPostsByExam(
  examId: string,
  { locale, limit = 50, strict }: { locale?: string; limit?: number } & StrictOption = {},
): Promise<Post[]> {
  const params = new URLSearchParams();
  params.set('where[exam.exam_id][equals]', examId);
  if (locale) params.set('locale', locale);
  params.set('depth', '1');
  params.set('limit', String(limit));
  params.set('sort', '-publishedDate');

  try {
    const data = await client.fetchJson<PayloadListResponse<Post>>(`/api/posts?${params.toString()}`);
    return data.docs ?? [];
  } catch (error) {
    if (strict) throw error;
    console.error(`Network or parsing error fetching posts for exam "${examId}":`, error);
    return [];
  }
}
