import { apiFetch } from "../api/client";

const token = () => {
  return document.cookie
    .split("; ")
    .find((row) => row.startsWith("auth_token="))
    ?.split("=")[1];
};
export type WeekDay = {
  date: string;
  day: string;
  completed: boolean;
};

export type StreakResponse = {
  current_streak: number;
  longest_streak: number;
  today_minutes: number;
  required_minutes: number;
  /** Phase 168: a test was finished today (a streak day). Present when `streak_rule` is "test". */
  today_done?: boolean;
  /** Phase 168: "test" = a day counts when a test was finished; absent on an older API (10 minutes a day). */
  streak_rule?: "test" | string;
  /** Days of the current month (IST) with any recorded learning time — the "Visits" metric. */
  active_days_this_month?: number;
  week: WeekDay[];
};

/**
 * Get streak data
 */
export async function getStreak(): Promise<StreakResponse> {
  return apiFetch<StreakResponse>("/v2/streak", {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token()}`,
    },
  });
}

/**
 * Log learning minutes
 */
export async function logMinutes(
  minutes: number,
  // keepalive lets the request outlive a page close/navigation — the tracker
  // flushes on tab-hide and unmount, exactly when a plain fetch gets
  // cancelled by the browser and reported as "API unreachable".
  options?: { keepalive?: boolean },
): Promise<void> {
  await apiFetch<void>("/v2/streak/log-minutes", {
    method: "POST",
    keepalive: options?.keepalive,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token()}`,
    },
    body: JSON.stringify({ minutes }),
  });
}
