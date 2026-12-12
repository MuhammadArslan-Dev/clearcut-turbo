import { apiFetch } from "@/lib/api/client";

/**
 * Phase 157: the Learn page mastery read (`GET /v2/learn/mastery?course=CODE`, own data only).
 * The backend returns 404 while RATINGS_ENABLED is off or the course is not the caller's, so the
 * hook simply has no data and the card hides — see useLearnMastery.
 */
export type MasteryLabel = "strong" | "theek" | "weak" | "abhi_pata_nahi";

export interface MasteryChapter {
  chapter_id: number;
  name: string;
  /** How many of this student's answers fed the rating. */
  answers: number;
  /** 0–100, or null when there are too few answers to score (label is then "abhi_pata_nahi"). */
  mastery: number | null;
  label: MasteryLabel | string;
  /** Marks at stake on this chapter (null when not yet known). */
  priority: number | null;
  gain: number | null;
}

export interface MasterySubject {
  section_id: number;
  name: string;
  marks: number;
  chapters: MasteryChapter[];
}

/** A top "focus here" chapter — the backend already sorts and trims these to the few that matter most. */
export interface MasteryPriority extends MasteryChapter {
  section_id: number;
  section_name: string;
}

export interface LearnMasteryData {
  course: string;
  exam_id: number;
  subjects: MasterySubject[];
  priorities: MasteryPriority[];
}

export async function getLearnMastery(course: string): Promise<LearnMasteryData> {
  const res = await apiFetch<{ data: LearnMasteryData }>(
    `/v2/learn/mastery?course=${encodeURIComponent(course)}`,
  );
  return res.data;
}

/**
 * Phase 158: "Today's plan" (`GET /v2/learn/todays-plan?course=CODE`, own data only). 3-5 tasks in priority order,
 * built once a day (IST) by the backend DecisionService and cached there. 404 while TODAYS_PLAN_ENABLED is off or
 * the course is not the caller's, so the hook has no data and the Learn card renders nothing (see useTodaysPlan).
 */
export type TodaysPlanTaskKey =
  | "daily_test"
  | "revision"
  | "weak_chapter"
  | "new_chapter"
  | "mock"
  | "review_mistakes"
  | "pick_next_exam"
  | "bonus";

export type TodaysPlanReasonKey =
  | "streak_at_risk"
  | "daily_test_pending"
  | "revision_due"
  | "weak_chapter"
  | "new_chapter"
  | "review_mistakes"
  | "mock"
  | "pick_next_exam"
  | "bonus";

export interface TodaysPlanTask {
  /** Unique id within the plan (e.g. `weak_chapter:36`); sent to the complete endpoint. Older cached plans lack it: fall back to `key`. */
  id?: string;
  /** Task type (several rows can share one, e.g. two weak chapters). */
  key: TodaysPlanTaskKey | string;
  minutes: number;
  reason_key: TodaysPlanReasonKey | string;
  done: boolean;
  /** revision {due_count}, weak_chapter {chapter_id,name,mastery,label}, review_mistakes {wrong_count}; others may vary. */
  meta?: {
    due_count?: number;
    wrong_count?: number;
    chapter_id?: number;
    /** The subject (section) the chapter sits in: the Preparation page needs it to open the exact chapter. null/absent on older cached plans. */
    section_id?: number | null;
    name?: string;
    mastery?: number;
    label?: MasteryLabel | string;
    [k: string]: unknown;
  };
}

export interface TodaysPlan {
  course: string;
  exam_id: number;
  version: string;
  /** YYYY-MM-DD in IST. */
  date: string;
  days_to_exam: number | null;
  stage: string;
  budget_minutes: number;
  minutes_used: number;
  streak_at_risk: boolean;
  tasks: TodaysPlanTask[];
  all_done: boolean;
  /** Live facts laid on top of the cached plan on every read (absent from an older backend). */
  progress?: {
    /** Minutes studied today (IST), the same number the streak uses. */
    minutes_today: number;
    /** Current streak in days (same rule as the home streak widget). */
    streak_days: number;
  };
}

export async function getTodaysPlan(course: string): Promise<TodaysPlan> {
  const res = await apiFetch<{ data: TodaysPlan }>(`/v2/learn/todays-plan?course=${encodeURIComponent(course)}`);
  return res.data;
}

/** Tick one task (idempotent on the backend) and get the refreshed plan. No network-level retry: one request per tap. */
export async function completeTodaysPlanTask(course: string, task: string): Promise<TodaysPlan> {
  const res = await apiFetch<{ data: TodaysPlan }>(
    "/v2/learn/todays-plan/complete",
    { method: "POST", body: JSON.stringify({ course, task }) },
    undefined,
    { retries: 0 },
  );
  return res.data;
}

/**
 * Phase 158 Part 2b: the "Weak and new topics" row of Today's goals (`GET /v2/learn/topic-goals?course=CODE`).
 * Up to 10 chapters (weak first, then not tried yet); `done` = the learner answered enough of that chapter today;
 * `locked` = a free learner's locked chapter (its page shows the Unlock sheet). 404 while ratings are off or the
 * course is not the caller's, so the row renders nothing.
 */
export interface TopicGoalItem {
  chapter_id: number;
  /** The topic the row opens directly (the chapter's first unfinished learnable topic, like "Next topic"); null/absent = open the chapter. */
  topic_id?: number | null;
  name: string;
  section_id: number;
  section_name: string;
  kind: "weak" | "new";
  mastery: number | null;
  answers_today: number;
  done: boolean;
  locked: boolean;
}

export interface TopicGoals {
  course: string;
  round: number;
  items: TopicGoalItem[];
  done: number;
  total: number;
  done_before: number;
  min_answers: number;
  can_get_more: boolean;
}

export async function getTopicGoals(course: string): Promise<TopicGoals> {
  const res = await apiFetch<{ data: TopicGoals }>(`/v2/learn/topic-goals?course=${encodeURIComponent(course)}`);
  return res.data;
}

/** The next batch (only once every row of the current one is done). One request per tap: no network-level retry. */
export async function getMoreTopicGoals(course: string): Promise<TopicGoals> {
  const res = await apiFetch<{ data: TopicGoals }>(
    "/v2/learn/topic-goals/more",
    { method: "POST", body: JSON.stringify({ course }) },
    undefined,
    { retries: 0 },
  );
  return res.data;
}
