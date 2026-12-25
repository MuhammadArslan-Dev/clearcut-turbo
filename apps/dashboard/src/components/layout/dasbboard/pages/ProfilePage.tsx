"use client";

import ProfileWrap from "@/components/features/profile/ProfileWrap";
import PaymentHistoryWrap from "@/components/features/payment/PaymentHistoryWrap";
import SubscriptionWrap from "@/components/features/subscription/SubscriptionWrap";
import { Tab } from "@/app/[locale]/(protected)/(dashboard)/dashboard/profile/page";
import { useEffect } from "react";
import { useCourseStore } from "@/store/course/useCourseStore";
import { SettingFooter } from "@/components/features/navigation/setting-sidebar/SettingsSidebarFooter";

export default function ProfilePage({
  activeTab,
  onTabChange,
}: {
  activeTab: Tab | null;
  /** Lets a tab point the student at its sibling (Payments ↔ Subscriptions). */
  onTabChange?: (tab: Tab) => void;
}) {
  const { close } = useCourseStore();

  useEffect(() => {
    close();
  }, []);

  if (activeTab === "payment") {
    return (
      <div className="px-3">
        <PaymentHistoryWrap onSwitchTab={onTabChange} />
      </div>
    );
  }

  if (activeTab === "profile") {
    return (
      <div className="px-3">
        <ProfileWrap />
      </div>
    );
  }

  if (activeTab === "subscription") {
    return (
      <div className="px-3 py-2">
        {/* One white card so the section stands apart from the grey page background. */}
        <div className="rounded-md bg-white p-3 sm:p-5">
          <SubscriptionWrap onSwitchTab={onTabChange} />
        </div>
      </div>
    );
  }

  if (activeTab === "privacy") {
    return (
      <div className="px-0">
        <SettingFooter />
      </div>
    );
  }

  return null;
}
