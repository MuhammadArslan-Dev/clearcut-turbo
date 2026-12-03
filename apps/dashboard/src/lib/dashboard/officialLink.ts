/**
 * Phase 151 (Google Play "Misleading Claims"): an exam's official website, as sent by the backend in
 * `official_domain_link`. Returns the URL only when it is a well-formed absolute http(s) URL, else null
 * (missing field on an older backend, null, blank, `javascript:` or any other scheme) so the UI renders nothing.
 */
export function officialLink(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    return url.href;
  } catch {
    return null;
  }
}
