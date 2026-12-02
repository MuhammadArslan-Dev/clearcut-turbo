import type { WeekDay } from "@/lib/dashboard/streak";

/**
 * The backend's streak `week` is a 14-day window (7 days back, today, 6 ahead; today's `day` is "Today").
 * The Learn page shows the calendar week (Monday-Sunday) containing today, which that window always
 * covers. Returns the 7 days, or null when today is not in the data. Dates are the backend's IST dates
 * ("YYYY-MM-DD"), read as plain calendar dates so the browser's timezone cannot shift them.
 */
export function calendarWeek(days: WeekDay[]): WeekDay[] | null {
  const today = days.findIndex((d) => d.day.toLowerCase() === "today");
  if (today === -1) return null;
  const [y, m, d] = days[today].date.split("-").map(Number);
  if (!y || !m || !d) return null;
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  const start = today - ((dow + 6) % 7); // back to Monday
  const week = days.slice(start, start + 7);
  return start >= 0 && week.length === 7 ? week : null;
}
