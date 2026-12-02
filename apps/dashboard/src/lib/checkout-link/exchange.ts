import { clearAuthToken, setAuthToken, getAuthTokenClient, clearCachedUser } from "@/lib/auth-token-client";
import {
  CHECKOUT_CODE_COOKIE,
  hashCode,
  readCookie,
  splitCheckoutCode,
} from "./url";

/**
 * Browser half of the checkout link (phase 147b): turns `?lc=<one-time code>` into a
 * normal session. See docs/phases/147b-checkout-link-exchange.md.
 *
 * Rules enforced here:
 *  - the exchange is a POST made by this JS, never a GET (link scanners only GET);
 *  - at most ONE exchange request per code per page load and per tab (module promise
 *    survives React StrictMode remounts; sessionStorage marker survives a reload);
 *  - never exchanged while a VALID session exists (the code is consumed server-side
 *    and would silently switch accounts); a stale/rejected session is replaced;
 *  - no retry, hard timeout, the code and the token are never logged or tracked.
 */

const API_BASE_URL =
  process.env.NEXT_PUBLIC_LARAVEL_MAIN_BACKEND ?? "http://clearcutoff-main-backend.test/api";
const USED_MARKER_KEY = "cc_lc_used";
const TIMEOUT_MS = 15000;

export type CheckoutLinkOutcome =
  | "none" // no code in this visit
  | "kept-session" // valid session already present: code ignored, nothing consumed
  | "signed-in" // exchanged, session stored
  | "failed"; // invalid/expired/used/throttled/network: show the expired notice

let captured: string | null | undefined; // undefined = not read yet
let stepPromise: Promise<CheckoutLinkOutcome> | null = null;

function usedMarker(): string | null {
  try {
    return sessionStorage.getItem(USED_MARKER_KEY);
  } catch {
    return null;
  }
}
function setUsedMarker(code: string) {
  try {
    sessionStorage.setItem(USED_MARKER_KEY, hashCode(code));
  } catch {
    /* module promise still guards this page load */
  }
}

/**
 * Reads the code once per page load: from the proxy hand-off cookie (normal case,
 * the URL never carried `lc` to the page) or, as a fallback, from the URL, which is
 * then stripped at once. Idempotent so StrictMode's second effect run gets the same
 * answer; the cookie is deleted on first read.
 */
export function captureCheckoutCode(): string | null {
  if (typeof window === "undefined") return null;
  if (captured !== undefined) return captured;

  let code: string | null = null;

  const fromCookie = readCookie(document.cookie, CHECKOUT_CODE_COOKIE);
  if (fromCookie) {
    code = splitCheckoutCode(`?lc=${encodeURIComponent(fromCookie)}`).code;
    document.cookie = `${CHECKOUT_CODE_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  }

  const { code: fromUrl, hadParam, cleanSearch } = splitCheckoutCode(window.location.search);
  if (hadParam) {
    // Fallback path (proxy did not run): strip before anything else can read it.
    // Native replaceState is patched by Next, so useSearchParams follows.
    window.history.replaceState(window.history.state, "", window.location.pathname + cleanSearch + window.location.hash);
    code = code ?? fromUrl;
  }

  if (code && usedMarker() === hashCode(code)) code = null; // reload of an already-used link
  captured = code;
  return captured;
}

type ProbeResult = "valid" | "rejected" | "unknown";

/** Plain fetch (NOT apiFetch: apiFetch hard-redirects to login on 401, which would race the exchange). */
async function probeSession(token: string): Promise<ProbeResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/v1/auth-user`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: ctrl.signal,
    });
    if (res.ok) return "valid";
    return res.status === 401 ? "rejected" : "unknown";
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timer);
  }
}

async function exchange(code: string): Promise<string | null> {
  setUsedMarker(code); // before the request: a reload mid-flight must not re-send it
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_BASE_URL}/v2/auth/checkout-link/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ code }),
      signal: ctrl.signal,
      credentials: "omit",
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { token?: unknown } };
    const token = json?.data?.token;
    return typeof token === "string" && token.length > 0 ? token : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs the whole step once per page load; every caller (StrictMode remount, effect
 * re-run) awaits the same promise. Resolves, never rejects.
 */
export function runCheckoutLinkStep(): Promise<CheckoutLinkOutcome> {
  if (stepPromise) return stepPromise;
  stepPromise = (async (): Promise<CheckoutLinkOutcome> => {
    const code = captureCheckoutCode();
    if (!code) return "none";

    const existing = getAuthTokenClient();
    if (existing) {
      const probe = await probeSession(existing);
      if (probe !== "rejected") return "kept-session"; // valid, or unknown (offline): never switch accounts
      clearAuthToken();
      clearCachedUser();
    }

    const token = await exchange(code);
    if (!token) return "failed";
    setAuthToken(token);
    return "signed-in";
  })();
  return stepPromise;
}

/** Test-only reset of module state. */
export function __resetCheckoutLinkForTests() {
  captured = undefined;
  stepPromise = null;
}
