import { apiFetch } from "@/lib/api/client";

/** What the learner says happened (phase 159-1). `awaited` = result not out yet. */
export type ExamOutcome = "pass" | "fail" | "awaited" | "didnt_take";

export interface ExamOutcomeAsk {
  exam: { id: string; name: string; short_name: string | null; logo_url: string | null };
  /** The exam date this question is about (YYYY-MM-DD). */
  exam_date: string;
  /** 1 to 3: how many times the learner has been asked about this exam. */
  ask_number: number;
}

type Envelope<T> = { data: T };

/** The exam to ask about now, or null. Calling it counts the ask on the server, so call it once per visit. */
export async function askExamOutcome(): Promise<ExamOutcomeAsk | null> {
  const res = await apiFetch<Envelope<ExamOutcomeAsk | null>>("/v2/exam-outcome/ask", { method: "POST" });
  return res?.data ?? null;
}

export async function submitExamOutcome(input: { exam: string; outcome: ExamOutcome; marks?: number }): Promise<void> {
  await apiFetch<Envelope<{ saved: boolean }>>("/v2/exam-outcome", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
