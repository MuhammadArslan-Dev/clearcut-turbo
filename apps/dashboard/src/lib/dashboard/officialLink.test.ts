import { describe, expect, it } from "vitest";
import { officialLink } from "./officialLink";

describe("officialLink (phase 151)", () => {
  it("keeps absolute http(s) URLs", () => {
    expect(officialLink("https://ctet.nic.in/")).toBe("https://ctet.nic.in/");
    expect(officialLink("  http://bseh.org.in/home ")).toBe("http://bseh.org.in/home");
  });

  it("drops missing, blank and non-string values", () => {
    expect(officialLink(undefined)).toBeNull();
    expect(officialLink(null)).toBeNull();
    expect(officialLink("")).toBeNull();
    expect(officialLink("   ")).toBeNull();
    expect(officialLink(42)).toBeNull();
  });

  it("drops relative URLs and other schemes", () => {
    expect(officialLink("ctet.nic.in")).toBeNull();
    expect(officialLink("/exams")).toBeNull();
    expect(officialLink("javascript:alert(1)")).toBeNull();
    expect(officialLink("mailto:a@b.in")).toBeNull();
    expect(officialLink("ftp://x.in/")).toBeNull();
  });
});
