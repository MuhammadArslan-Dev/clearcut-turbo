"use client";

import PoweredByFooter from "@/components/features/academy/PoweredByFooter";
import React from "react";
import { useTranslations } from "next-intl";
import { Check, LogOut } from "lucide-react";
import { Button } from "@clearcut/ui/button";
import SettingsSidebarNav, { ProfileQuickTiles, useMenuAction, type MenuTab } from "./SettingsSidebarNav";
import GovtDisclaimerCard from "@/components/features/profile/GovtDisclaimerCard";
import { formatPhone, initialsOf } from "@/components/features/profile/identity";
import { ProfileIcon } from "@/components/ui/icons";
import { useAuth } from "@/providers/AuthProvider";
import { Tab } from "@/app/[locale]/(protected)/(dashboard)/dashboard/profile/page";

/** Same version the app sidebar shows ("Build V 1.0 (1)"). */
const APP_VERSION = "1.0";

type Props = {
  activeTab?: Tab | null;
  onTabChange: (tab: Tab) => void;
  /** Phone menu screen: deep-blue identity header on top. Desktop omits it (identity lives in Personal Details). */
  showIdentity?: boolean;
};

/**
 * The Profile menu (approved redesign, client 2026-12-06).
 * Phone: identity header -> quick tiles overlapping it -> list -> info line -> Log out -> version.
 * Desktop: the same without the identity header, as the left column card.
 */
export default function SettingNav({ activeTab, onTabChange, showIdentity = false }: Props) {
  const change = (tab: MenuTab) => onTabChange(tab as Tab);

  if (showIdentity) {
    return (
      <aside className="h-full overflow-y-auto bg-[var(--background-gray-subtle)] pb-[88px]">
        <IdentityHeader onTabChange={change} />
        <div className="relative -mt-12 space-y-3 px-4">
          <ProfileQuickTiles onTabChange={change} className="shadow-sm" />
          <SettingsSidebarNav activeTab={activeTab} onTabChange={change} />
          <MenuFooter />
        </div>
      </aside>
    );
  }

  return (
    <aside className="space-y-3 rounded-md bg-white p-3">
      <ProfileQuickTiles activeTab={activeTab} onTabChange={change} />
      <SettingsSidebarNav activeTab={activeTab} onTabChange={change} />
      <MenuFooter />
    </aside>
  );
}

/** Phone: edge-to-edge deep-blue header with the avatar, name, phone + Verified and "View profile". */
function IdentityHeader({ onTabChange }: { onTabChange: (tab: MenuTab) => void }) {
  const { user } = useAuth();
  const profileT = useTranslations("profile");
  const profileMenu = useTranslations("profileMenu");
  const handleClick = useMenuAction(onTabChange);

  const name = String(user?.full_name ?? "").trim();
  const initials = initialsOf(name);
  const phone = user?.phone ? formatPhone(String(user.phone)) : "";

  return (
    <section className="relative overflow-hidden bg-[var(--color-brand-dark)] px-4 pb-16 pt-8 text-center text-white">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,var(--color-brand)_0%,transparent_55%)] opacity-70"
      />
      <div className="relative flex flex-col items-center">
        <span
          aria-hidden="true"
          className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-white text-[var(--color-brand-dark)]"
        >
          {initials ? (
            <span className="heading-xlarge !font-extrabold">{initials}</span>
          ) : (
            <ProfileIcon size={40} variant="person" color="var(--color-brand-dark)" />
          )}
        </span>

        {name && <p className="mt-3 w-full truncate heading-large !font-bold text-white">{name}</p>}

        {phone && (
          <p className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <span className="body-medium !font-semibold text-white/90">{phone}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success)] px-2 py-0.5 body-xsmall !font-bold text-white">
              <Check size={12} strokeWidth={3} aria-hidden="true" />
              {profileT("personalDetails.verified")}
            </span>
          </p>
        )}

        <button
          type="button"
          onClick={() => handleClick({ tab: "profile", title: "personalDetails" })}
          className="mt-3 inline-flex min-h-9 items-center rounded-full border border-white/80 px-4 body-small !font-bold text-white active:bg-white/15"
        >
          {profileMenu("viewProfile")}
        </button>
      </div>
    </section>
  );
}

/** "Not a government app" line, red outlined Log out, version. */
function MenuFooter() {
  const profileMenu = useTranslations("profileMenu");
  const { logout } = useAuth();

  return (
    <div className="space-y-3 pt-1">
      {/* Phase 151: "not a government app" disclaimer, kept right under the menu so it is seen without scrolling. */}
      <GovtDisclaimerCard />
      <Button
        variant="outlined"
        color="danger"
        size="md"
        rounded="50px"
        fullWidth
        leftIcon={<LogOut size={18} aria-hidden="true" />}
        onClick={() => logout()}
        className="!bg-white"
      >
        {profileMenu("logout")}
      </Button>
      <p className="text-center body-xsmall text-surface-gray-muted">
        {profileMenu("version", { version: APP_VERSION })}
      </p>
      <PoweredByFooter className="!py-2" />
    </div>
  );
}
