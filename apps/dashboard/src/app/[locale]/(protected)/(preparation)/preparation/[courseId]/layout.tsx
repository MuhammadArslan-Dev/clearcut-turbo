import React from "react";
import ProtectedPage from "@/components/features/auth/ProtectedPage";
import AcademyPreparationGuard from "@/components/features/academy/AcademyPreparationGuard";
import PreparationShell from "@/components/layout/preparation/PreparationShell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ProtectedPage>
      <AcademyPreparationGuard>
        <PreparationShell>{children}</PreparationShell>
      </AcademyPreparationGuard>
    </ProtectedPage>
  );
}
