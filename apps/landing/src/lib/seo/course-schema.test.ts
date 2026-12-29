import { describe, expect, it } from "vitest";
import { courseSchema } from "./course-schema";

describe("courseSchema", () => {
  it("has the fields Google requires for a course", () => {
    const schema = courseSchema({ slug: "htet-level-1-prt", name: "HTET Level 1 (PRT)", description: "Prepare for HTET Level 1 (PRT)." });
    expect(schema["@type"]).toBe("Course");
    expect(schema.name).toBeTruthy();
    expect(schema.description).toBeTruthy();
    expect(schema.provider).toMatchObject({ "@type": "Organization", name: "Clear Cutoff" });
    expect(schema.url).toBe("https://clearcutoff.in/teaching/htet-level-1-prt");
  });

  it("adds the image only when there is one", () => {
    expect(courseSchema({ slug: "a", name: "A", description: "d" })).not.toHaveProperty("image");
    expect(courseSchema({ slug: "a", name: "A", description: "d", image: null })).not.toHaveProperty("image");
    expect(courseSchema({ slug: "a", name: "A", description: "d", image: "https://x/y.png" }).image).toBe("https://x/y.png");
  });
});
