import { describe, expect, it } from "vitest";
import { hashCode, isValidCheckoutCode, readCookie, splitCheckoutCode } from "./url";
import { redactUrl } from "@/lib/sentry/sentry-shared";

describe("splitCheckoutCode", () => {
  it("extracts lc and keeps the other params in order", () => {
    const r = splitCheckoutCode("?exam_id=abc&course_name=UP%20PGT&source=automation_course_report&lc=Abc123_-xyz");
    expect(r.code).toBe("Abc123_-xyz");
    expect(r.hadParam).toBe(true);
    expect(r.cleanSearch).toBe("?exam_id=abc&course_name=UP+PGT&source=automation_course_report");
  });
  it("returns an empty search when lc was the only param", () => {
    expect(splitCheckoutCode("?lc=abcdef12").cleanSearch).toBe("");
  });
  it("no lc: untouched", () => {
    const r = splitCheckoutCode("?a=1");
    expect(r).toEqual({ code: null, hadParam: false, cleanSearch: "?a=1" });
    expect(splitCheckoutCode("").cleanSearch).toBe("");
  });
  it("malformed or too short code is dropped but still stripped", () => {
    const r = splitCheckoutCode("?lc=a b&x=1");
    expect(r.code).toBeNull();
    expect(r.hadParam).toBe(true);
    expect(r.cleanSearch).toBe("?x=1");
    expect(splitCheckoutCode("?lc=abc").code).toBeNull();
  });
  it("strips duplicate lc params and uses the first", () => {
    const r = splitCheckoutCode("?lc=firstcode1&lc=secondcode2");
    expect(r.code).toBe("firstcode1");
    expect(r.cleanSearch).toBe("");
  });
});

describe("helpers", () => {
  it("validates shape", () => {
    expect(isValidCheckoutCode("abcDEF-12_34")).toBe(true);
    expect(isValidCheckoutCode("x".repeat(257))).toBe(false);
    expect(isValidCheckoutCode("<script>")).toBe(false);
    expect(isValidCheckoutCode(undefined)).toBe(false);
  });
  it("hashCode is stable, short and not the code", () => {
    expect(hashCode("abcdef12")).toBe(hashCode("abcdef12"));
    expect(hashCode("abcdef12")).not.toBe(hashCode("abcdef13"));
    expect(hashCode("abcdef12")).not.toContain("abcdef12");
  });
  it("readCookie", () => {
    expect(readCookie("a=1; cc_lc=Abc%2D1; b=2", "cc_lc")).toBe("Abc-1");
    expect(readCookie("a=1", "cc_lc")).toBeNull();
  });
});

describe("Sentry redaction", () => {
  it("redacts lc in URLs", () => {
    expect(redactUrl("/payment/initiated?exam_id=x&lc=secretcode1")).toBe("/payment/initiated?exam_id=x&lc=%5Bredacted%5D");
    expect(redactUrl("https://app.clearcutoff.in/payment/initiated?lc=secretcode1")).not.toContain("secretcode1");
  });
});
