"use client";

import useLanguageSwitch from "@/hooks/useLanguageSwitch";
import { useTranslations } from "next-intl";
import { LanguageIcon, WarningCircleIcon } from "@/components/ui/icons";
import { useModalStore } from "@/store/modal/useModalStore";
import { trackEvent } from "@/lib/analytics/browser";

/**
 * Desktop top bar of the Profile page (its only caller). Approved redesign
 * (client 2026-12-06): title + subtitle only — the avatar / name / number now
 * appear once, in the Personal Details header — plus Help & Support and language.
 */
export default function SettingTopBar() {
  const { locale } = useLanguageSwitch();
  const t = useTranslations();
  const open = useModalStore((state) => state.open);

  return (
    <header className="md:p-3">
      <div className="flex items-center justify-between gap-4 bg-[var(--color-brand-dark)] px-4 py-2 md:rounded-[8px]">
        <div className="min-w-0 text-white">
          <h1 className="heading-large !font-bold text-white">{t("profileMenu.heading.title")}</h1>
          <p className="body-small text-white/85">{t("profileMenu.heading.subtitle")}</p>
        </div>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={async () => {
              await trackEvent("Profile Option Clicked", {
                option_selected: "helpsport",
              });
              open("helpsport");
            }}
            className="cursor-pointer h-12 gap-2 bg-white rounded-[8px] flex items-center px-4 py-2"
          >
            <WarningCircleIcon variant={"help"} size={24} />
            <span className="body-medium !font-semibold whitespace-nowrap">
              {t("profileMenu.helpSupport.title")}
            </span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await trackEvent("Profile Option Clicked", {
                option_selected: "language",
              });
              open("language");
            }}
            className="cursor-pointer h-12 w-[113px] gap-2 bg-white rounded-[8px] flex items-center px-4 py-2"
          >
            <LanguageIcon size={32} />
            <span className="body-medium !font-semibold">
              {locale === "en" ? "Eng" : locale === "mr" ? "Mar" : "Hi"}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
