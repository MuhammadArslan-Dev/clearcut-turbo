// src/components/layout/Topbar.tsx
"use client";

import React, { useRef } from "react";
import { Button } from "@clearcut/ui/button";
import { useGetCurrentCourseStore } from "@/store/course/useGetCurrentCourseStore";

import PageSwitchTab from "@/components/features/preparation/components/PageSwitchTab";
import TestsSwitch from "@/components/features/test-series/components/TestsSwitch";
import PaperSwitch from "@/components/features/test-series/components/PaperSwitch";

import Text from "@clearcut/ui/text";
import { ChevronIcon } from "@/components/ui/icons";
import { useScrollHideRow } from "@/hooks/useTopbarScrollHide";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Link } from "@/i18n/navigation";

/* =========================================================
   TOPBAR COMPONENT
========================================================= */

/** `plain` (Target tab, phase 99): back + title + tabs only, no paper/test switches. */
export default function Topbar({ plain = false }: { plain?: boolean } = {}) {
  const { exam } = useGetCurrentCourseStore();
  const isMobile = useIsMobile();

  /* ================= DERIVED DATA ================= */

  // Just the exam name ("CTET"), no static " Exam" suffix (user, 2026-11-11).
  const examTitle = exam?.short_name ?? "";

  // Mobile clips the title row 1:1 with how far the user has scrolled the
  // test list (see TestSeriesShell.tsx); desktop always shows it in full.
  // Styles are written to these elements directly (useScrollHideRow), so
  // scrolling never re-renders this Topbar or its switches.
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
            <div>
              <PageSwitchTab tone="onBrand" />
            </div>
          </div>
        </div>

        {/* RIGHT SECTION */}
        {!plain && (
        <div className="md:flex justify-end items-center max-w-[770px] w-full lg:min-w-[450px] lg:rounded-l-full overflow-hidden">
          {/* Paper Switch (mobile only) */}
          <div className="flex md:hidden justify-start px-3">
            <PaperSwitch />
          </div>

          {/* Tests Switch */}
          <TestsSwitch />
        </div>
        )}
      </div>
    </header>
  );
}
