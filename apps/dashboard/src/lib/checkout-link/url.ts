/**
 * Pure helpers for the one-time checkout-link code (`?lc=`), shared by the edge
 * proxy and the browser. No browser or Next imports on purpose (phase 147b).
 *
 * `lc` is a short-lived, single-use, user-specific code from automation emails
 * and WhatsApp messages. It is NOT a login token: the page exchanges it with a
 * POST for a normal session. It must never reach analytics, Sentry or history.
 */

export const CHECKOUT_CODE_PARAM = "lc";
/** Hand-off cookie set by the proxy for the one redirect that strips `lc` from the URL. */
export const CHECKOUT_CODE_COOKIE = "cc_lc";
export const CHECKOUT_CODE_COOKIE_MAX_AGE_S = 120;

// Same alphabet as URL-safe tokens; the backend format is not fixed, so be lenient
// on content but strict on size and characters (nothing that could break a header).
const CODE_SHAPE = /^[A-Za-z0-9._~-]{6,256}$/;

export function isValidCheckoutCode(value: unknown): value is string {
  return typeof value === "string" && CODE_SHAPE.test(value);
}

/**
 * Splits a search string into the `lc` value (null when absent or malformed) and
 * the same search string without ANY `lc` param. `hadParam` tells the caller a
 * strip is needed even when the value is malformed.
 */
export function splitCheckoutCode(search: string): {
  code: string | null;
  hadParam: boolean;
  cleanSearch: string;
} {
  const params = new URLSearchParams(search);
  const all = params.getAll(CHECKOUT_CODE_PARAM);
  if (all.length === 0) {
    return { code: null, hadParam: false, cleanSearch: search.startsWith("?") || search === "" ? search : `?${search}` };
  }
  params.delete(CHECKOUT_CODE_PARAM);
  const rest = params.toString();
  return {
    code: isValidCheckoutCode(all[0]) ? all[0] : null,
    hadParam: true,
    cleanSearch: rest ? `?${rest}` : "",
  };
}

/** Non-reversible short key for the "already used in this tab" marker (never stores the code). */
export function hashCode(code: string): string {
  let h = 5381;
  for (let i = 0; i < code.length; i++) h = ((h << 5) + h + code.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + code.length.toString(36);
}

/** Reads one cookie value out of a `Cookie`/`document.cookie` string. */
export function readCookie(cookieString: string, name: string): string | null {
  for (const part of cookieString.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}
