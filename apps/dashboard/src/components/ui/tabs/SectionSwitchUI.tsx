import React from "react";
import TabSwitch, { TabItem } from "./TabSwitch";


type Props = {
  layoutId: string;
  items: TabItem[];
  active: number | string | null;
  changeSection: (id: string) => void;
  /**
   * Stretch the bar to the full available width and centre the tabs in it
   * (instead of the desktop `w-fit` shrink-to-content). Meant for the few-tabs
   * case (1–2 items), where a left-aligned short bar looks unfinished.
   */
  fillWidth?: boolean;
  /**
   * "bar" (default) = the dark blue bar with a white active tab, as every existing screen.
   * "underline" = light tabs on the page background with a brand underline under the active one
   * (Chapter Tests desktop, phase 193).
   */
  appearance?: "bar" | "underline";
};

export default function SectionSwitchUI({
  layoutId,
  items,
  active,
  changeSection,
  fillWidth = false,
  appearance = "bar",
}: Props) {
  if (appearance === "underline") {
    return (
      <TabSwitch
        layoutScopeId={layoutId ?? "section-tab"}
        scrollable
        variant="underline"
        items={items}
        value={active?.toString() ?? null}
        onChange={(id) => changeSection(id)}
        tabFontSize="body-large"
        tabFontWeight="!font-normal"
        activeTabFontWeight="!font-semibold"
        activeTextColor="text-brand border-b-[3px] border-brand"
        inactiveTextColor="text-surface-gray-subtle border-b-[3px] border-transparent"
        activeTabBg="bg-transparent"
        tabRadius="rounded-none"
        tabPaddingX="px-4"
        tabPaddingY="py-3 md:py-2"
        className="w-full gap-2"
      />
    );
  }

  return (
    <TabSwitch
      layoutScopeId={layoutId ?? "section-tab"}
      scrollable
      items={items}
      value={active?.toString() ?? null}
      onChange={(id) => changeSection(id)}
      activeTextColor="text-surface-gray-normal px-5 py-2 !min-w-[20px]"
      inactiveTextColor="text-white py-2  !min-w-[20px]"
      tabFontSize="body-medium"
      tabFontWeight="!font-normal"
      activeTabFontWeight="!font-semibold"
      containerBg="bg-[var(--color-brand-dark)]"
      containerRadius="rounded-none"
      className={
        fillWidth
          ? "!min-h-10 !max-h-12 !py-2 !px-3 md:!px-3 md:!py-1 w-full justify-center-safe"
          : "!min-h-10 !max-h-12 !py-2 !px-3 md:!px-3 md:!py-1  md:w-fit"
      }
      activeTabBg="bg-white"
    />
  );
}
