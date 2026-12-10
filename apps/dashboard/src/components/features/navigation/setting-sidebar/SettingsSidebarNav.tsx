"use client";

import React, { ComponentType, useCallback } from "react";
import {
  CalendarDays,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  Gift,
  Languages,
  UserRound,
  Wallet,
  type LucideProps,
} from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useModalStore } from "@/store/modal/useModalStore";
import { useLocale, useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics/browser";
import { useReferralSummary } from "@/components/features/referral/hooks/useReferral";
import clsx from "clsx";

/* ----------------------------- Types ----------------------------- */

export type MenuTab = "profile" | "payment" | "privacy" | "language" | "helpsport" | "subscription" | "referral";

type MenuItem = {
  tab: MenuTab;
  /** `profileMenu.<title>.title` + the `option_selected` value of "Profile Option Clicked". */
  title: string;
  icon: ComponentType<LucideProps>;
  /** "link" (phase 163): opens `href` as its own page instead of a profile tab. */
  action?: "tab" | "modal" | "link";
  href?: string;
};

/* ----------------------------- Config ----------------------------- */

/**
 * Approved Profile redesign (client 2026-12-06): Payments, Subscriptions and
 * Refer & earn are quick tiles; the rest is one list card. Icons are the
 * lucide outline set the design is drawn with (no matching dashboard icons).
 */
const TILES: MenuItem[] = [
  { tab: "payment", title: "payments", icon: Wallet },
  { tab: "subscription", title: "subscriptions", icon: CalendarDays },
  // Phase 163: the referral page (design 7A breadcrumb "Profile > Refer & earn").
  { tab: "referral", title: "referEarn", icon: Gift, action: "link", href: "/dashboard/referral" },
];

const LIST: MenuItem[] = [
  { tab: "profile", title: "personalDetails", icon: UserRound },
  { tab: "language", title: "changeLanguage", icon: Languages, action: "modal" },
  { tab: "helpsport", title: "helpSupport", icon: CircleHelp, action: "modal" },
  { tab: "privacy", title: "tncAndSocial", icon: ExternalLink },
];

/** Native names, as the language modal lists them. */
const LANGUAGE_NAMES: Record<string, string> = { en: "English", hi: "हिंदी", mr: "मराठी" };

/* ----------------------------- Hook ----------------------------- */

/** One click handler for tiles, rows and "View profile": same event and action as the old menu. */
export function useMenuAction(onTabChange: (tab: MenuTab) => void) {
  const openModal = useModalStore((s) => s.open);
  const router = useRouter();

  return useCallback(
    async (item: Pick<MenuItem, "tab" | "title" | "action" | "href">) => {
      await trackEvent("Profile Option Clicked", {
        option_selected: item.title,
      });

      if (item.action === "link" && item.href) {
        router.push(item.href);
      } else if (item.action === "modal" && (item.tab === "language" || item.tab === "helpsport")) {
        openModal(item.tab);
      } else {
        onTabChange(item.tab);
      }
    },
    [onTabChange, openModal, router],
  );
}

/* ----------------------------- Components ----------------------------- */

type Props = {
  activeTab?: MenuTab | null;
  onTabChange: (tab: MenuTab) => void;
};

/** Payments · Subscriptions · Refer & earn, each a light-blue round icon over its label. */
export function ProfileQuickTiles({ activeTab, onTabChange, className }: Props & { className?: string }) {
  const profileMenu = useTranslations("profileMenu");
  const handleClick = useMenuAction(onTabChange);
  // Phase 163: "Refer & earn" only when the backend says the program is ON for
  // this user (global switch + the `referral.testers` list while testing).
  // Hidden while loading or on error, so nobody else ever sees it flash.
  const { data: referral } = useReferralSummary();
  const tiles = referral?.is_active ? TILES : TILES.filter((item) => item.tab !== "referral");

  return (
    <div
      className={clsx(
        "grid rounded-lg border border-[var(--border-gray-subtle)] bg-white p-1",
        tiles.length === 3 ? "grid-cols-3" : "grid-cols-2",
        className,
      )}
    >
      {tiles.map((item, i) => {
        const Icon = item.icon;
        // Desktop: the open tab's tile reads as selected, like the list's selected row.
        const isActive = activeTab === item.tab;
        return (
          <div key={item.tab} className={clsx("min-w-0 py-1.5", i > 0 && "border-l border-[var(--border-gray-subtle)]")}>
          <button
            type="button"
            onClick={() => handleClick(item)}
            aria-current={isActive ? "page" : undefined}
            className={clsx(
              "mx-0.5 flex w-[calc(100%-0.25rem)] min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-xl px-0.5 py-1.5 active:opacity-70",
              isActive && "bg-[var(--color-primary-bg-soft)]",
            )}
          >
            <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-primary-bg-soft)] text-brand">
              <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
              {item.tab === "referral" && (
                <span
                  aria-hidden="true"
                  className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[var(--color-success)]"
                />
              )}
            </span>
            <span className="body-small !font-semibold text-center leading-tight text-surface-gray-normal">
              {profileMenu(`${item.title}.title`)}
            </span>
          </button>
          </div>
        );
      })}
    </div>
  );
}

/** The menu list card: brand outline icon · title · (value) · chevron. Selected row (desktop) = light blue + brand left bar. */
export default function SettingsSidebarNav({ activeTab, onTabChange }: Props) {
  const profileMenu = useTranslations("profileMenu");
  const locale = useLocale();
  const handleClick = useMenuAction(onTabChange);

  return (
    <nav
      data-nav-no-indicator
      className="overflow-hidden rounded-lg border border-[var(--border-gray-subtle)] bg-white md:rounded-none md:border-0"
    >
      {LIST.map((item, i) => {
        const isActive = activeTab === item.tab;
        const Icon = item.icon;
        return (
          <button
            key={item.tab}
            type="button"
            onClick={() => handleClick(item)}
            aria-current={isActive ? "page" : undefined}
            // border-l-4 is always present (transparent when inactive) so the
            // row's text never shifts sideways as the selection moves.
            className={clsx(
              "flex min-h-14 w-full cursor-pointer items-center gap-3 border-l-4 py-3 pl-3 pr-3 text-left transition-colors",
              i > 0 && "border-t border-t-[var(--border-gray-subtle)]",
              isActive
                ? "border-l-brand bg-[var(--color-primary-bg-soft)]"
                : "border-l-transparent hover:bg-[var(--background-gray-subtle)] active:bg-[var(--background-gray-subtle)]",
            )}
          >
            <Icon size={22} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-brand" />
            <span className="min-w-0 flex-1 body-large !font-semibold text-surface-gray-normal">
              {profileMenu(`${item.title}.title`)}
            </span>
            {item.tab === "language" && (
              <span className="shrink-0 body-small text-surface-gray-muted">
                {LANGUAGE_NAMES[locale] ?? LANGUAGE_NAMES.en}
              </span>
            )}
            <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-surface-gray-subtle" />
          </button>
        );
      })}
    </nav>
  );
}
