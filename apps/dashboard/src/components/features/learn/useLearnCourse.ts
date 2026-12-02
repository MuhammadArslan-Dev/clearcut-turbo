"use client";

import { useMyActiveCourses } from "@/hooks/course/useMyActiveCourses";
import { useSwiperCourseStore } from "@/store/dashboard/useSwiperCourseStore";
import { useProgressCapabilities } from "@/components/features/preparation/hooks/useProgressCapabilities";
import { useCutoffMeter } from "@/hooks/course/useCutoffMeter";
import { useCoursesProgressSummary } from "@/hooks/course/useCourseProgressSummary";

/**
 * The course the Learn widgets are about: the one the mobile Swiper is on, else the active course
 * (same rule every Learn widget already used). `courses.active_course` covers the render between the
 * data landing and useMyActiveCourses' effect copying it into `activeCourse`.
 */
export function useLearnCourse() {
  const { activeCourse, courses, isLoading } = useMyActiveCourses();
  const focusedCourse = useSwiperCourseStore((s) => s.focusedCourse);
  const course = focusedCourse ?? activeCourse ?? courses?.active_course ?? null;
  return { course, isLoading };
}

/**
 * The course's full Cutoff Meter response (`GET /v2/cutoff-meter/{course}`: meter + today's goals), the
 * same query - and cache entry - the Target tab uses, so a test submit refreshes both. Nothing is
 * requested while the backend capability is off or the learner has not picked a level; `detail` is then
 * undefined and every widget built on it stays hidden.
 */
export function useLearnCutoff(course: { group_code?: string | null; stage_id?: unknown } | null | undefined) {
  const { caps } = useProgressCapabilities();
  const q = useCutoffMeter(course?.group_code ? String(course.group_code) : undefined, caps.cutoff_meter && !!course?.stage_id);
  return { detail: q.data, isLoading: q.isLoading, isError: q.isError };
}

/**
 * Progress summary of the Learn course, read through the SAME query key My Courses uses (every enrolled
 * course in one request, ids sorted + de-duplicated), so this adds no request on the page.
 */
export function useLearnProgress(course: { group_code?: string | null } | null | undefined) {
  const { activeCourse, allCourses } = useMyActiveCourses();
  const ids = [activeCourse, ...(allCourses ?? [])].map((c) => c?.group_code);
  const { data } = useCoursesProgressSummary(ids);
  return course?.group_code ? data?.[String(course.group_code)] : undefined;
}
