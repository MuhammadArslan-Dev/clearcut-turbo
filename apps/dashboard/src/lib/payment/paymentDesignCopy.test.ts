// pnpm --filter dashboard test — phase 140 new-design headline copy (user decision 2026-12-01).
import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";
import en from "../../../messages/en/payment.json";
import hi from "../../../messages/hi/payment.json";
import mr from "../../../messages/mr/payment.json";

const t = (locale: "en" | "hi" | "mr", messages: typeof en) =>
  createTranslator({ locale, messages: { payment: messages }, namespace: "payment.design" });

describe("payment.design countdown headline", () => {
  it("en: '{exam} Exam: N days to go', singular for 1, exam day title at 0", () => {
    const tr = t("en", en);
    expect(tr("headlineDays", { exam: "HTET", days: 25 })).toBe("HTET Exam: 25 days to go");
    expect(tr("headlineDays", { exam: "HTET", days: 1 })).toBe("HTET Exam: 1 day to go");
    expect(tr("headlineDays", { exam: "HTET", days: 90 })).toBe("HTET Exam: 90 days to go");
    expect(tr("headlineToday", { exam: "HTET" })).toBe("HTET Exam is today");
  });
  it("hi / mr keep Latin digits (same as the score) and the same shape", () => {
    expect(t("hi", hi as typeof en)("headlineDays", { exam: "HTET", days: 25 })).toBe("HTET परीक्षा: 25 दिन बाकी");
    expect(t("mr", mr as typeof en)("headlineDays", { exam: "HTET", days: 25 })).toBe("HTET परीक्षा: 25 दिवस बाकी");
    expect(t("mr", mr as typeof en)("marksToGo", { marks: 42 })).toContain("42");
  });
});
