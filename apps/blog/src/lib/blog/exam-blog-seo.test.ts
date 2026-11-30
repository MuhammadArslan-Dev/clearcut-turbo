import { describe, expect, it } from "vitest";
import { blogListingRobots, examBlogBreadcrumbs } from "./exam-blog-seo";

describe("blogListingRobots", () => {
  it("noindex, follow while an exam has no posts", () => {
    expect(blogListingRobots(0)).toEqual({ index: false, follow: true });
  });
  it("indexable (no robots override) once it has a post", () => {
    expect(blogListingRobots(1)).toBeUndefined();
    expect(blogListingRobots(12)).toBeUndefined();
  });
});

describe("examBlogBreadcrumbs", () => {
  it("links the exam hub for an exam the blog serves", () => {
    expect(
      examBlogBreadcrumbs({ localePrefix: "", examName: "ctet", examLabel: "CTET", hasExamHub: true }),
    ).toEqual([{ name: "Home", url: "/" }, { name: "CTET", url: "/ctet" }, { name: "Blog" }]);
  });

  it("never links a hub that would 404", () => {
    const items = examBlogBreadcrumbs({ localePrefix: "/hi", examName: "uptgt", examLabel: "UP TGT", hasExamHub: false });
    expect(items).toEqual([{ name: "Home", url: "/hi/" }, { name: "UP TGT Blog" }]);
    expect(items.some((i) => i.url === "/hi/uptgt")).toBe(false);
  });

  it("post pages link back to the listing", () => {
    expect(
      examBlogBreadcrumbs({ localePrefix: "", examName: "uptgt", examLabel: "UP TGT", hasExamHub: false, post: "Syllabus" }),
    ).toEqual([{ name: "Home", url: "/" }, { name: "UP TGT Blog", url: "/uptgt/blog" }, { name: "Syllabus" }]);
    expect(
      examBlogBreadcrumbs({ localePrefix: "", examName: "ctet", examLabel: "CTET", hasExamHub: true, post: "Syllabus" }),
    ).toEqual([
      { name: "Home", url: "/" },
      { name: "CTET", url: "/ctet" },
      { name: "Blog", url: "/ctet/blog" },
      { name: "Syllabus" },
    ]);
  });
});
