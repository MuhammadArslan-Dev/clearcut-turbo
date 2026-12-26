import { cookies } from "next/headers";
import { Exam, MyCourse } from "@/types/Exam";
import { authFetch, serverFetch } from "../server-fetch";

export type CourseResponse = {
    data: Exam[];
    message: string;
    status: string;
};
// lib/courses.ts
export async function getCourses(): Promise<Exam[]> {
    // Phase 184: the learner's token lets the backend add Archived exams for the few preview phones. A stale
    // token is not an error there (it just gets the normal list). Next's fetch cache key includes the headers,
    // so every learner gets their own 5 minute entry and nobody is served another learner's list.
    const token = (await cookies()).get("auth_token")?.value;
    const response = await serverFetch<CourseResponse>("/blog/exam?status=active", {
        next: { revalidate: 300 },
        ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    });
    return response.data; // Return just the data array
}

export type MyCourseResponse = {
    data: MyCourse[];
    message: string;
    status: string;
};
// my courses 
export async function myCourses(): Promise<MyCourse[]> {
    const response = await authFetch<MyCourseResponse>("/v2/get-mycourses", {
        // cache: "no-store", // 🔥 important
        next: { revalidate: 100 },
    });
    return response.data; // Return just the data array
}