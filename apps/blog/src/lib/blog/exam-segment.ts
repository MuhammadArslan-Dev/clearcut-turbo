// Which CMS exam a blog URL segment ("ctet", "up-tgt", "teaching_CTET")
// names. Pure, so the blog routes' 404 decision is unit-tested
// (exam-segment.test.ts).
//
// A segment names an exam only when it IS one of the exam's identifiers,
// compared without case, spaces, hyphens and underscores: the exam_id
// ("teaching_CTET"), the exam_id without its "<group>_" prefix ("CTET"), or
// the short_name ("UP TGT" -> "up-tgt"). The old rule also accepted any
// exam_id merely ENDING with the segment, so "/tet/blog" or "/et/blog"
// rendered the PSTET blog under a made-up URL (phase 136).

export interface ExamIdentity {
  exam_id?: string;
  short_name?: string;
  name?: string;
}

const norm = (s: string) => s.toLowerCase().replace(/[\s\-_]/g, "");

function identifiers(exam: ExamIdentity): string[] {
  const ids: string[] = [];
  if (exam.exam_id) {
    ids.push(norm(exam.exam_id));
    const underscore = exam.exam_id.indexOf("_");
    if (underscore >= 0) ids.push(norm(exam.exam_id.slice(underscore + 1)));
  }
  if (exam.short_name) ids.push(norm(exam.short_name));
  return ids.filter(Boolean);
}

/** The exam the segment names, or null when it names none of them. */
export function matchExamSegment<T extends ExamIdentity>(exams: readonly T[], segment: string): T | null {
  const seg = norm(segment ?? "");
  if (!seg) return null;
  return (
    exams.find((e) => e.exam_id && norm(e.exam_id) === seg) ??
    exams.find((e) => identifiers(e).includes(seg)) ??
    null
  );
}
