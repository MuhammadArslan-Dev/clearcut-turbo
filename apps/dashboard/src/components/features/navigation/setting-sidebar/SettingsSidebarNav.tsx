"use client";

import React, { ComponentType, useCallback } from "react";
import ProfileItemList from "@/components/ui/widgets/ProfileItemList";
import {
  ClipBoardIcon,
  LanguageIcon,
  ListIcon,
  PaymentCardIcon,
  ProfileIcon,
  ReferralIcon,
  WarningCircleIcon,
} from "@/components/ui/icons";
import { useRouter } from "@/i18n/navigation";
import { IconProps } from "@/config/navigation";
import { useModalStore } from "@/store/modal/useModalStore";
import { useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics/browser";
import { useReferralSummary } from "@/components/features/referral/hooks/useReferral";
import clsx from "clsx";

/* ----------------------------- Types ----------------------------- */

type Tab = "profile" | "payment" | "privacy" | "language" | "helpsport" | "subscription" | "referral";

type SidebarItem = {
  tab: Tab;
  title: string;
  subtitle: string;
  icon: ComponentType<IconProps>;
  iconProps?: Partial<IconProps>;
  /** "link" (phase 163): opens `href` as its own page instead of a profile tab. */
  action?: "tab" | "modal" | "link";
  href?: string;
};

/* ----------------------------- Config ----------------------------- */

const SECTION_1: SidebarItem[] = [
  {
    tab: "profile",
    title: "personalDetails",
    subtitle: "subtitle",
    icon: ProfileIcon,
    iconProps: {
      size: 24,
      variant: "person",
      color: "var(--icon-gray-subtle)",
    },
  },
  {
    tab: "payment",
    title: "payments",
    subtitle: "subtitle",
    icon: PaymentCardIcon,
    iconProps: {
      size: 24,
      variant: "outline",
      color: "var(--icon-gray-subtle)",
    },
  },
  {
    tab: "subscription",
    title: "subscriptions",
    subtitle: "subtitle",
    icon: ClipBoardIcon,
    iconProps: {
      size: 24,
      color: "var(--icon-gray-subtle)",
    },
  },
  {
    // Phase 163: the referral page (design 7A breadcrumb "Profile > Refer & earn").
    tab: "referral",
    title: "referEarn",
    subtitle: "subtitle",
    icon: ReferralIcon,
    action: "link",
    href: "/dashboard/referral?from=profile",
    iconProps: {
      size: 24,
      color: "var(--icon-gray-subtle)",
    },
  },
];

const SECTION_2: SidebarItem[] = [
  {
    tab: "language",
    title: "changeLanguage",
    subtitle: "subtitle",
    icon: LanguageIcon,
    action: "modal",
    iconProps: {
      size: 24,
      variant: "without-border",
      color: "var(--icon-gray-subtle)",
    },
  },
  {
    tab: "helpsport",
    title: "helpSupport",
    subtitle: "subtitle",
    icon: WarningCircleIcon,
    action: "modal",
    iconProps: {
      size: 24,
      variant: "help",
      color: "var(--icon-gray-subtle)",
    },
  },
];

const SECTION_3: SidebarItem[] = [
  {
    tab: "privacy",
    title: "tncAndSocial",
    subtitle: "subtitle",
    icon: ListIcon,
    iconProps: {
      size: 24,
      variant: "person",
      color: "var(--color-surface-gray-subtle)",
    },
  },
];

const SPACE_Y = "space-y-3";

/* ----------------------------- Component ----------------------------- */

type Props = {
  activeTab?: Tab | null;
  onTabChange: (tab: Tab) => void;
};

export default function SettingsSidebarNav({ activeTab, onTabChange }: Props) {
  const openModal = useModalStore((s) => s.open);
  const profileMenu = useTranslations("profileMenu");
  const router = useRouter();
  // Phase 163: "Refer & earn" only when the backend says the program is ON for
  // this user (global switch + the `referral.testers` list while testing).
  // Hidden while loading or on error, so nobody else ever sees it flash.
  const { data: referral } = useReferralSummary();
  const section1 = referral?.is_active ? SECTION_1 : SECTION_1.filter((item) => item.tab !== "referral");

  const handleClick = useCallback(
    async (item: SidebarItem) => {
      await trackEvent("Profile Option Clicked", {
        option_selected: item.title,
      });

      if (item.action === "link" && item.href) {
        router.push(item.href);
      } else if (item.action === "modal") {
        openModal(item.tab);
      } else {
        onTabChange(item.tab);
      }
    },
    [onTabChange, openModal, router]
  );

  const renderItems = (items: SidebarItem[]) =>
    items.map((item) => {
      const isActive = activeTab === item.tab;
      const Icon = item.icon;

      return (
        <div
          key={item.tab}
          onClick={() => handleClick(item)}
          // The active item gains a brand-blue left bar, as the design shows.
          // border-l-4 is always present (transparent when inactive) so the
          // row's text never shifts sideways as the selection moves.
          className={`p-2 rounded-[4px] cursor-pointer transition border-l-4
            ${isActive ? "bg-[#006bd1]/9 border-l-brand" : "border-l-transparent hover:bg-[#006bd1]/9"}`}
        >
          <ProfileItemList
            icon={
              <Icon
                {...item.iconProps}
                variant={item.iconProps?.variant}
                color={item.iconProps?.color}
              />
            }
            title={profileMenu(`${item.title}.title`)}
            subtitle={profileMenu(`${item.title}.subtitle`)}
            titleClass="body-large !font-semibold"
            showEditIcon
          />
        </div>
      );
    });

  return (
    <div data-nav-no-indicator className={clsx("p-3", SPACE_Y)}>
      {/* Desktop-only: on mobile this card IS the screen and the topbar
          already names it, so a second heading would just repeat. */}
      <div className="hidden md:block px-2 pb-1">
        <p className="heading-large !font-semibold text-surface-gray-normal">
          {profileMenu("heading.title")}
        </p>
        <p className="body-small !font-normal text-surface-gray-muted">
          {profileMenu("heading.subtitle")}
        </p>
      </div>

      {renderItems(section1)}

      <div className={clsx("block md:hidden", SPACE_Y)}>
        <div className="w-full h-0.5 bg-[var(--border-gray-subtle)]" />
        {renderItems(SECTION_2)}
        <div className="w-full h-0.5 bg-[var(--border-gray-subtle)]" />
      </div>

      <div className={clsx("block md:hidden", SPACE_Y)}>
        {renderItems(SECTION_3)}
        <div className="w-full h-0.5 bg-[var(--border-gray-subtle)]" />
      </div>
    </div>
  );
}
