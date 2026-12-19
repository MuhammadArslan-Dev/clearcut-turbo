import PoweredByFooter from "@/components/features/academy/PoweredByFooter";
import CoursesWrap from "@/components/features/dashboard/courses/CoursesWrap";

// Exams tab (/dashboard/my-courses). Phase 145: the page header is now the blue band inside ExamsTab (Option 11),
// so the old white DashboardTopBar ("Teaching Exams by Clear Cutoff") is no longer rendered here.
export default function HomePage() {
  return (
    <>
      {/* Main column */}
      <div className="flex flex-1 flex-col min-h-0 min-w-0">
        {/* Only this part scrolls */}
        <main className="flex-1 overflow-y-auto md:px-3 md:pt-3 transition-opacity duration-900">
          <CoursesWrap />
          <PoweredByFooter className="pb-20 md:pb-5" />
        </main>
      </div>
    </>
  );
}
