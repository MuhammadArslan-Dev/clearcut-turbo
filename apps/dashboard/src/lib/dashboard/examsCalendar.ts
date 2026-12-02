import { examCalendarDate, type ExamCalendarDate } from "./courseCardMeta";

/**
 * Exams tab calendar groups (phase 145, Option 11): This month -> (later months) -> Date to be announced -> Held.
 * Dates come from `examCalendarDate` (IST calendar days) - the same parser the course card and Exam mode use.
 */
export interface DatedExam<T> {
  exam: T;
  /** null for a date-to-be-announced exam. */
  date: ExamCalendarDate | null;
}

export interface MonthGroup<T> {
  /** "2027-01" - stable key. */
  key: string;
  year: number;
  /** 0-11 */
  month: number;
  items: DatedExam<T>[];
}

export interface ExamGroups<T> {
  thisMonth: DatedExam<T>[];
  later: MonthGroup<T>[];
  tba: DatedExam<T>[];
  held: DatedExam<T>[];
}

/** Today's year and month on the IST calendar (the app's day boundary), not the device's. */
export function istYearMonth(now: Date = new Date()): { year: number; month: number } {
  const ist = new Date(now.getTime() + 5.5 * 3600 * 1000);
  return { year: ist.getUTCFullYear(), month: ist.getUTCMonth() };
}

export function groupExams<T extends { metadata?: unknown }>(exams: T[], now: Date = new Date()): ExamGroups<T> {
  const { year, month } = istYearMonth(now);
  const thisMonth: DatedExam<T>[] = [];
  const tba: DatedExam<T>[] = [];
  const held: DatedExam<T>[] = [];
  const laterByKey = new Map<string, MonthGroup<T>>();

  for (const exam of exams) {
    const date = examCalendarDate(exam.metadata, now);
    if (!date) {
      tba.push({ exam, date: null });
    } else if (date.days < 0) {
      held.push({ exam, date });
    } else if (date.year === year && date.month === month) {
      thisMonth.push({ exam, date });
    } else {
      const key = `${date.year}-${String(date.month + 1).padStart(2, "0")}`;
      const group = laterByKey.get(key) ?? { key, year: date.year, month: date.month, items: [] };
      group.items.push({ exam, date });
      laterByKey.set(key, group);
    }
  }

  const bySoonest = (a: DatedExam<T>, b: DatedExam<T>) => (a.date?.days ?? 0) - (b.date?.days ?? 0);
  thisMonth.sort(bySoonest);
  held.sort((a, b) => bySoonest(b, a)); // most recent first
  const later = [...laterByKey.values()].sort((a, b) => a.key.localeCompare(b.key));
  later.forEach((g) => g.items.sort(bySoonest));

  return { thisMonth, later, tba, held };
}

/** Exams in this month's group (the desktop sub-title "M this month"). */
export function thisMonthCount<T extends { metadata?: unknown }>(exams: T[], now: Date = new Date()): number {
  return groupExams(exams, now).thisMonth.length;
}
