/**
 * A backend failure with the context needed to diagnose it.
 *
 * `apiFetch` previously threw `new Error(responseBody)`. That lost the method,
 * URL and status, and — because Sentry groups issues by message — every 500
 * with a slightly different body became its own separate issue. This gives a
 * stable, greppable message ("API 500 GET /v2/interactions") plus the raw
 * details as structured fields.
 */
export class ApiError extends Error {
  readonly name = "ApiError";

  /** HTTP status, or 0 when the request never reached the server. */
  readonly status: number;
  readonly method: string;
  /** Path only, e.g. "/v2/interactions" — no host, no query string. */
  readonly endpoint: string;
  readonly url: string;
  /** Response body, truncated — enough to read, small enough to send. */
  readonly responseBody?: string;
  /**
   * The full, untruncated response body. Read it (via `parseApiErrorBody`) when
   * the code needs to act on the body; `responseBody` is cut at 1000 characters
   * for Sentry and a cut JSON body no longer parses (CC-215: a duplicate-subscribe
   * 400 carries the whole subscription row, over 1000 characters). Never send it
   * to Sentry: `toContext()` leaves it out.
   */
  readonly rawBody?: string;
  /** Set when the request failed at the network level (server unreachable). */
  readonly isNetworkError: boolean;

  constructor(init: {
    status: number;
    method: string;
    endpoint: string;
    url: string;
    responseBody?: string;
    rawBody?: string;
    isNetworkError?: boolean;
    cause?: unknown;
  }) {
    const label = init.isNetworkError
      ? `API unreachable ${init.method} ${init.endpoint}`
      : `API ${init.status} ${init.method} ${init.endpoint}`;

    super(label, { cause: init.cause });

    this.status = init.status;
    this.method = init.method;
    this.endpoint = init.endpoint;
    this.url = init.url;
    this.responseBody = init.responseBody;
    this.rawBody = init.rawBody ?? init.responseBody;
    this.isNetworkError = init.isNetworkError ?? false;

    // Without this, `instanceof ApiError` breaks once TS downlevels the class.
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  /** Flattened shape for Sentry's `extra` / a console log. */
  toContext(): Record<string, unknown> {
    return {
      status: this.status,
      method: this.method,
      endpoint: this.endpoint,
      url: this.url,
      isNetworkError: this.isNetworkError,
      responseBody: this.responseBody,
    };
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * True for a network-level failure — the request never reached the server,
 * or a response that started but never finished (offline, DNS blip,
 * connection reset, CORS, body read aborted mid-stream) — regardless of
 * whether it made it through apiFetch's own ApiError wrapping.
 *
 * A `keepalive` request flushed on tab-hide/unmount (see useStreakTracker.ts)
 * can have its page torn down mid-flight before apiFetch's catch block gets
 * a chance to run and wrap the failure, so the browser's raw network-error
 * TypeError sometimes surfaces un-wrapped instead of the usual `ApiError`
 * (Sentry CLEARCUTOFF-NEXTJS-APP-2T — reported as a bare TypeError with no
 * ApiError in the chain, meaning the isApiError() check alone silently let
 * it through). Checking both shapes here means callers get one reliable
 * "was this just a network blip" check either way.
 *
 * The message pattern below matches every phrasing actually seen in
 * production for the exact same underlying condition, not just Chrome's:
 * Chrome/Edge "Failed to fetch", Firefox "NetworkError when attempting to
 * fetch resource", React Native "Network request failed", and — the one
 * `/fetch/i` alone misses entirely — Safari/WebKit's plain "Load failed"
 * (Sentry CLEARCUTOFF-NEXTJS-APP-A9, iOS Instagram in-app browser).
 */
export function isNetworkFailure(error: unknown): boolean {
  if (isApiError(error)) return error.isNetworkError;
  return error instanceof TypeError && /fetch|network|load failed/i.test(error.message);
}

/** Response bodies can be whole HTML error pages; keep events small. */
export function truncateBody(body: string, max = 1000): string {
  return body.length > max ? `${body.slice(0, max)}… (truncated)` : body;
}

/**
 * The failed response's JSON body, parsed from the full (untruncated) text.
 * Null when there is no body or it is not JSON (e.g. an HTML error page).
 * Use this, not `JSON.parse(err.responseBody)`, for any body that can be long.
 */
export function parseApiErrorBody(err: unknown): Record<string, unknown> | null {
  if (!(err instanceof ApiError)) return null;
  const text = err.rawBody ?? err.responseBody;
  if (!text) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** The backend's machine-readable `error_code` (CC-87) from a failed request, if any. */
export function apiErrorCode(err: unknown): string | null {
  const code = parseApiErrorBody(err)?.error_code;
  return typeof code === "string" ? code : null;
}
