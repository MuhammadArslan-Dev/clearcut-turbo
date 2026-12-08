import React from "react";
import ProtectedPage from "@/components/features/auth/ProtectedPage";
import DashboardShell from "@/components/layout/dasbboard/DashboardShell";

// Same shell (Sidebar + auth guard) every other top-level nav destination
// uses (see (dashboard)/dashboard/layout.tsx), at the top-level /daily-tests
// URL. Learn stays highlighted in the desktop sidebar via activePrefixes in
// config/navigation.ts.
//
// No mobile bottom tab bar here: the list and Attempt History are detail pages
// of Learn, and (like every professional app) the bottom tabs only show on the
// top-level tabs (Learn / Exams / Profile). These pages carry their own top app
// bar with a back arrow (MobilePageHeader) instead.
export default function DailyTestsLayout({ children }: { children: React.ReactNode }) {
  return (
    <ProtectedPage>
      <DashboardShell>
        <main className="flex-1 overflow-y-auto">{children}</main>
      </DashboardShell>
    </ProtectedPage>
  );
}
