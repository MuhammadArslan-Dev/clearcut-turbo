import { describe, expect, it } from "vitest";
import { ApiError, apiErrorCode, parseApiErrorBody, truncateBody } from "./api-error";

const init = { status: 400, method: "POST", endpoint: "/v2/subscription/create", url: "http://t/v2/subscription/create" };

// CC-215: the duplicate-subscribe 400 carries the whole subscription row, longer than the 1000-character Sentry cut.
const longBody = JSON.stringify({
  success: false,
  message: "An active subscription already exists for this course",
  subscription: { id: 2688, status: "active", metadata: { meta_capi: { user_agent: "x".repeat(1200) } } },
});

describe("parseApiErrorBody", () => {
  it("parses a body longer than the truncation limit from the full text", () => {
    expect(longBody.length).toBeGreaterThan(1000);
    const err = new ApiError({ ...init, responseBody: truncateBody(longBody), rawBody: longBody });
    expect(() => JSON.parse(err.responseBody as string)).toThrow();
    expect((parseApiErrorBody(err)?.subscription as { status: string }).status).toBe("active");
  });

  it("falls back to responseBody when no rawBody was given", () => {
    const err = new ApiError({ ...init, responseBody: '{"error_code":"x"}' });
    expect(apiErrorCode(err)).toBe("x");
  });

  it("returns null for an HTML page, an empty body, a JSON scalar and a non-ApiError", () => {
    expect(parseApiErrorBody(new ApiError({ ...init, rawBody: "<html>502</html>" }))).toBeNull();
    expect(parseApiErrorBody(new ApiError({ ...init }))).toBeNull();
    expect(parseApiErrorBody(new ApiError({ ...init, rawBody: "42" }))).toBeNull();
    expect(parseApiErrorBody(new Error("x"))).toBeNull();
  });

  it("keeps the full body out of the Sentry context", () => {
    const ctx = new ApiError({ ...init, responseBody: truncateBody(longBody), rawBody: longBody }).toContext();
    expect(JSON.stringify(ctx)).not.toContain("x".repeat(1100));
  });
});
