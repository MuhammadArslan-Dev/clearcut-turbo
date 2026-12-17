import { afterEach, describe, expect, it, vi } from "vitest";
import { metaContentParams, metaEventIdForOrder, metaEventIdForSubscription } from "./payment";

describe("metaContentParams (CC-173)", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sends nothing while the switch is off (the default)", () => {
    expect(metaContentParams({ content_category: "HTET", content_ids: ["3"] })).toEqual({});
  });

  it("passes the exam through when the switch is on and the backend sent it", () => {
    vi.stubEnv("NEXT_PUBLIC_META_CONTENT_PARAMS", "true");
    expect(metaContentParams({ content_category: "HTET", content_ids: ["3"] })).toEqual({
      content_category: "HTET",
      content_ids: ["3"],
    });
  });

  it("adds nothing for an older backend or an unknown exam", () => {
    vi.stubEnv("NEXT_PUBLIC_META_CONTENT_PARAMS", "true");
    expect(metaContentParams({})).toEqual({});
    expect(metaContentParams({ content_category: "", content_ids: [] })).toEqual({});
  });
});

describe("Meta event ids shared with the backend (Conversions API, phase 172)", () => {
  it("match the backend's formats: purchase_<order uuid> and purchase_sub_<subscription uuid>", () => {
    expect(metaEventIdForOrder("9f1c")).toBe("purchase_9f1c");
    expect(metaEventIdForSubscription("ab12")).toBe("purchase_sub_ab12");
  });

  it("give no id when the uuid is unknown, so the old behaviour (no id) applies", () => {
    expect(metaEventIdForOrder(undefined)).toBeUndefined();
    expect(metaEventIdForOrder(null)).toBeUndefined();
    expect(metaEventIdForOrder("")).toBeUndefined();
    expect(metaEventIdForSubscription(undefined)).toBeUndefined();
  });
});
