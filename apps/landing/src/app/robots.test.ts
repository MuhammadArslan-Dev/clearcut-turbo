import { describe, expect, it } from "vitest";
import robots from "./robots";

// robots.txt for the whole clearcutoff.in origin (landing, /tools, /go).
describe("robots.txt", () => {
  const { rules, sitemap } = robots();
  const list = Array.isArray(rules) ? rules : [rules];
  const everyone = list.find((r) => r.userAgent === "*");
  const disallowed = [everyone?.disallow ?? []].flat();

  it("lets crawlers fetch /_next/static CSS and JS (pages must render with their styles)", () => {
    expect(disallowed.some((d) => "/_next/static/chunks/app.js".startsWith(d.replace(/\*.*$/, "")))).toBe(false);
    expect(everyone?.allow).toBe("/");
  });

  it("lets the AI search bots in (ChatGPT search, Perplexity) but keeps the same private paths closed", () => {
    for (const bot of ["OAI-SearchBot", "PerplexityBot"]) {
      const rule = list.find((r) => [r.userAgent].flat().includes(bot));
      expect(rule?.allow).toBe("/");
      expect(rule?.disallow).toEqual(everyone?.disallow);
    }
  });

  it("keeps AI training crawlers blocked, with only /tools open", () => {
    for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Google-Extended", "anthropic-ai", "Bytespider", "ChatGPT-User"]) {
      const rule = list.find((r) => [r.userAgent].flat().includes(bot));
      expect(rule?.disallow).toBe("/");
      expect(rule?.allow).toEqual(["/tools/", "/hi/tools/", "/mr/tools/"]);
    }
    // each bot sits in exactly one group
    const groups = (bot: string) => list.filter((r) => [r.userAgent].flat().includes(bot)).length;
    for (const bot of ["OAI-SearchBot", "PerplexityBot", "GPTBot", "ClaudeBot"]) expect(groups(bot)).toBe(1);
  });

  it("has no Host line (Google does not read it; the www redirect sets the preferred host)", () => {
    expect(robots().host).toBeUndefined();
  });

  it("lists only real XML sitemaps (no /go/sitemap.xml, which is an HTML page)", () => {
    const sitemaps = [sitemap ?? []].flat();
    expect(sitemaps).not.toContain("https://clearcutoff.in/go/sitemap.xml");
    expect(sitemaps).toEqual(["https://clearcutoff.in/sitemap.xml", "https://clearcutoff.in/sitemap-tools.xml"]);
  });
});
