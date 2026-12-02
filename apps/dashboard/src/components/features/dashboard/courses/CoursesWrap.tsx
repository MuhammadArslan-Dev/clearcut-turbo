import { getCourses } from "@/lib/dashboard/courses";
import ExamsTab from "@/components/features/exams-tab/ExamsTab";
import { Suspense } from "react";

// Phase 145: the Exams tab (Option 11). The exam list is still fetched on the server (5 min revalidate); while it
// streams in, ExamsTab itself renders its header / story / card skeletons (no `data`).
export default async function MyCoursesSection() {
  const courses = await getCourses();
  return (
    <Suspense fallback={<ExamsTab />}>
      <ExamsTab data={courses} />
    </Suspense>
  );
}
