import { apiFetch } from "@/lib/api/client";

/** One suggested exam (phase 159-2). `ready_percent` is null when too few chapters are known to say. */
export interface NextExam {
  exam: { id: string; /** Public code, same as `exam_id` on the Exams tab list (e.g. teaching_HPTET). */ code: string | null; name: string; short_name: string | null; logo_url: string | null };
  /** The paper of that exam the learner is closest to. */
  paper: string;
  ready_percent: number | null;
  /** Share of that paper's marks made of chapters the learner already studies. */
  overlap_percent: number;
  exam_date: string | null;
  days_to_exam: number | null;
}

type Envelope<T> = { data: T };

/** Top exams for the learner, best first. A 404 (feature off on the server) is handled by the caller as "nothing". */
export async function getNextExams(): Promise<NextExam[]> {
  const res = await apiFetch<Envelope<{ exams: NextExam[] }>>("/v2/next-exams");
  return res?.data?.exams ?? [];
}
