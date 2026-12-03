/**
 * Pure helpers of the Learn page "Exam mode" stage switcher (phase 149). Real data only: calendar days from the
 * real exam date, and the real weekly Cutoff Meter trend. No forecast, no invented plan.
 */

export interface StripDay {
  /** Days from today (IST) to this day; 0 = today. */
  offset: number;
  /** 0 = Sunday. */
  weekday: number;
  /** Day of month. */
  date: number;
  isToday: boolean;
  isExam: boolean;
}

const IST_MS = 5.5 * 3600 * 1000;
export const STRIP_LENGTH = 7;

/**
 * The 7-day revision strip: calendar days (IST) starting `startOffset` days from today, never past the exam day
 * (days after the exam are not part of the plan, so the strip is shorter, not padded). `daysLeft` = whole days to
 * the exam (0 = exam day).
 */
export function buildDayStrip(daysLeft: number, startOffset = 0, now: Date = new Date()): StripDay[] {
  const ist = new Date(now.getTime() + IST_MS);
  const y = ist.getUTCFullYear();
  const m = ist.getUTCMonth();
  const d = ist.getUTCDate();
  const out: StripDay[] = [];
  for (let i = 0; i < STRIP_LENGTH; i++) {
    const offset = startOffset + i;
    if (offset > daysLeft) break;
    const day = new Date(Date.UTC(y, m, d + offset));
    out.push({
      offset,
      weekday: day.getUTCDay(),
      date: day.getUTCDate(),
      isToday: offset === 0,
      isExam: offset === daysLeft,
    });
  }
  return out;
}

/**
 * Where the strip starts. The Mock week itself (<= 7 days left) starts today. Previewing it earlier shows the
 * real days of the week before the exam (exam day excluded), so every cell is a real date of that stage.
 */
export function stripStartOffset(daysLeft: number): number {
  return daysLeft > STRIP_LENGTH ? daysLeft - STRIP_LENGTH : 0;
}

export interface ChartPoint {
  x: number;
  y: number;
}

export interface MeterChart {
  points: ChartPoint[];
  /** y of the pass-mark ("Needed") line. */
  passY: number;
  /** The last point (= today's marker). */
  last: ChartPoint;
  lastValue: number;
}

/**
 * Real meter series -> chart geometry. `trend` = the backend's weekly meter history (oldest first); today's
 * meter is appended when it differs from the last saved week. Fewer than 2 points -> null (the caller falls back
 * to the Today / Needed tiles). Non-finite values are dropped.
 */
export function buildMeterChart(
  trend: unknown,
  today: number,
  pass: number,
  box: { width: number; height: number; padX: number; top: number; bottom: number },
): MeterChart | null {
  if (!Array.isArray(trend) || !Number.isFinite(today) || !Number.isFinite(pass)) return null;
  const values = trend.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (values.length && Math.abs(values[values.length - 1] - today) >= 0.5) values.push(today);
  if (values.length < 2) return null;
  const all = [...values, pass];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (hi - lo < 1) {
    lo -= 1;
    hi += 1;
  }
  const span = hi - lo;
  const innerH = box.height - box.top - box.bottom;
  const innerW = box.width - box.padX * 2;
  const yOf = (v: number) => box.top + ((hi - v) / span) * innerH;
  const points = values.map((v, i) => ({ x: box.padX + (innerW * i) / (values.length - 1), y: yOf(v) }));
  return { points, passY: yOf(pass), last: points[points.length - 1], lastValue: values[values.length - 1] };
}

/** localStorage key of the "Revise only" checklist, one per course. */
export const checklistKey = (courseId: string) => `cc-exam-mode-checks-v1:${courseId}`;

/** Parse stored checklist state: an array of `count` booleans; anything else -> all unchecked. */
export function parseChecklist(raw: string | null, count: number): boolean[] {
  const empty = Array.from({ length: count }, () => false);
  if (!raw) return empty;
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return empty;
    return empty.map((_, i) => v[i] === true);
  } catch {
    return empty;
  }
}
