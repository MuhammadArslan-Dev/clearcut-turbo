// src/components/layout/Topbar.tsx
"use client";

import React, { useRef } from "react";
import { Button } from "@clearcut/ui/button";

import PageSwitchTab from "@/components/features/preparation/components/PageSwitchTab";
import SectionsTab from "@/components/features/preparation/components/SectionsTab";
import PaperSwitch from "@/components/features/preparation/components/PaperSwitch";
import { PREP_TOUR } from "@/components/features/preparation/components/startGuideIds";

import Text from "@clearcut/ui/text";
import { ChevronIcon } from "@/components/ui/icons";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";
import { useScrollHideRow } from "@/hooks/useTopbarScrollHide";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Link } from "@/i18n/navigation";

/* =========================================================
   TOPBAR — PREPARATION LAYOUT
========================================================= */

export default function Topbar() {
  const { exam } = useGetCurrentCourseStore();
  const isMobile = useIsMobile();

  /* ================= DERIVED DATA ================= */

  // Just the exam name ("CTET"), no static " Exam" suffix (user, 2026-11-11).
  const examTitle = exam?.short_name ?? "";

  // Mobile clips the title row 1:1 with how far the user has scrolled the
  // chapter list (see Sidebar.tsx); desktop always shows it in full. Styles
  // are written to these elements directly (useScrollHideRow), so scrolling
  // never re-renders this Topbar or its tabs.
  const titleRowOuterRef = useRef<HTMLDivElement>(null);
  const titleRowRef = useRef<HTMLDivElement>(null);
  useScrollHideRow(titleRowOuterRef, titleRowRef, isMobile);

  /* ================= UI ================= */

  return (
    <header className="border-slate-200">
      <div className="h-auto bg-white flex flex-col lg:flex-row lg:gap-3 items-center justify-between rounded-md">
        {/* LEFT SECTION */}
        <div ref={titleRowOuterRef} className="w-full lg:w-auto lg:shrink-0 lg:pr-3 overflow-hidden bg-[var(--color-brand-dark)] lg:rounded-r-full">
          <div
            ref={titleRowRef}
            className="flex items-center justify-between md:justify-start w-full md:gap-10 px-3 py-2 lg:p-0 lg:pl-3"
          >
            <div className="flex gap-3 md:gap-10 items-center">
              {/* Back Button */}
              {/* Phase 169: the link IS the button (was a <button> nested in an <a>: invalid HTML). */}
              <Button
                asChild
                variant="soft"
                color="neutral"
                size="sm"
                className="!bg-white/15 hover:!bg-white/25"
                sx={{
                  borderRadius: "50px",
                  padding: "8px 8px",
                  height: "36px",
                  width: "36px",
                }}
              >
                <Link href="/dashboard" aria-label="Back to dashboard">
                  <ChevronIcon variant="left" size={16} color="white" />
                </Link>
              </Button>

              {/* Exam Title */}
              <div>
                <Text
                  as="h2"
                  variant="heading-small"
                  weight="semibold"
                  color="gray-normal"
                  className="!text-white"
                >
                  {examTitle}
                </Text>
              </div>
            </div>

            {/* Page Switch Tabs */}
            <div data-tour={PREP_TOUR.pageSwitch}>
              <PageSwitchTab tone="onBrand" />
            </div>
          </div>
        </div>

        {/* RIGHT SECTION */}
        <div className="md:flex justify-end items-center max-w-[770px] md:bg-[var(--color-brand-dark)] w-full lg:rounded-l-full overflow-hidden">
          {/* Paper Switch (mobile / tablet) */}
          <div className="flex lg:hidden justify-start px-3 ">
            <PaperSwitch />
          </div>

          {/* Sections Tabs */}
          <SectionsTab />
        </div>
      </div>
    </header>
  );
}
