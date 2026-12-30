// CC-210: the exam-level 5th option "Not attempted".
//
// Server values are 1-based ("5"); the exam store keeps the learner's pick as a 0-based string
// (withLocalOptions in useExamStore), so the 5th option is local index "4". The option is a fixed extra row
// switched on by the exam (`exam.settings.not_attempted_option`), never part of the question's own options.

export const NOT_ATTEMPTED_LOCAL_INDEX = 4;

export type NotAttemptedLang = "en" | "hi" | "mr";

export const toNotAttemptedLang = (locale?: string | null): NotAttemptedLang =>
  locale === "hi" || locale === "mr" ? locale : "en";

/** True for the store's local value of the 5th option. */
export const isNotAttemptedLocal = (userOption: string | null | undefined): boolean =>
  userOption != null && userOption !== "" && Number(userOption) === NOT_ATTEMPTED_LOCAL_INDEX;

/** True for the server's value of the 5th option ("5"), as the report and review receive it. */
export const isNotAttemptedServer = (userOption: string | number | null | undefined): boolean =>
  userOption != null && userOption !== "" && Number(userOption) === NOT_ATTEMPTED_LOCAL_INDEX + 1;

/** The question's own options, plus the fixed 5th row when the exam switches it on. */
export function withNotAttemptedOption<T extends { text: string | null; image: string | null }>(
  options: T[],
  enabled: boolean,
  label: string,
): Array<T | { text: string; image: null }> {
  return enabled ? [...options, { text: label, image: null }] : options;
}
