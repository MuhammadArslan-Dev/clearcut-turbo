"use client";

import React, { useRef } from "react";
import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";

import { Card } from "@clearcut/ui/card";
import { Button } from "@clearcut/ui/button";
import Text from "@clearcut/ui/text";

import {
  hasNextSection,
  usePreparationStore,
} from "../store/usePreparationDataStore";

/** Open notebook, a small clock and a sparkle: flat, brand blue + soft blue only (tokens, no new colours). */
function ComingSoonIllustration() {
  return (
    <svg
      width="132"
      height="108"
      viewBox="0 0 132 108"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="62" cy="98" rx="46" ry="6" fill="var(--color-primary-bg-soft)" />
      {/* notebook */}
      <path
        d="M16 28c14-5 30-5 46 4v54c-16-9-32-9-46-4V28Z"
        fill="var(--color-primary-subtle)"
        stroke="var(--color-brand)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M108 28c-14-5-30-5-46 4v54c16-9 32-9 46-4V28Z"
        fill="var(--color-primary-soft)"
        stroke="var(--color-brand)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M62 32v54" stroke="var(--color-brand)" strokeWidth="3" />
      <g stroke="var(--color-brand)" strokeWidth="3" strokeLinecap="round">
        <path d="M26 44c8-2 17-1 26 2" />
        <path d="M26 56c8-2 17-1 26 2" />
        <path d="M26 68c8-2 13-1 20 1" />
        <path d="M72 46c9-3 18-4 26-2" opacity="0.55" />
        <path d="M72 58c9-3 18-4 26-2" opacity="0.55" />
      </g>
      {/* clock */}
      <circle cx="102" cy="76" r="16" fill="white" stroke="var(--color-brand)" strokeWidth="3" />
      <path
        d="M102 67v9l6 4"
        stroke="var(--color-brand)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* sparkle */}
      <path
        d="M104 10c1 6 3 8 9 9-6 1-8 3-9 9-1-6-3-8-9-9 6-1 8-3 9-9Z"
        fill="var(--color-brand)"
      />
      <path
        d="M30 12c.6 3.4 1.6 4.4 5 5-3.4.6-4.4 1.6-5 5-.6-3.4-1.6-4.4-5-5 3.4-.6 4.4-1.6 5-5Z"
        fill="var(--color-primary-soft)"
        stroke="var(--color-brand)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Shown by the preparation page when the open section has no topic at all (see useSectionNoContent):
 * a calm "Coming soon" card instead of an endless skeleton. "Go to next section" moves to the next section of
 * the paper, the same move the Next control makes after the last topic of a section.
 * `kind="tests"`: the same card for the test lists (nothing to open yet), with its own line and no Next button.
 */
export default function TopicComingSoon({ kind = "section" }: { kind?: "section" | "tests" } = {}) {
  const t = useTranslations("TopicComingSoon");
  const hasNext = usePreparationStore(hasNextSection);
  const goToNextSection = usePreparationStore((s) => s.goToNextSection);
  // Set synchronously: a second tap before React re-renders would otherwise skip two sections.
  const tapped = useRef(false);
  const reduceMotion = useReducedMotion();

  const onNext = () => {
    if (tapped.current) return;
    tapped.current = true;
    goToNextSection();
    window.setTimeout(() => {
      tapped.current = false;
    }, 800);
  };

  return (
    // Soft fade-in: the card replaces the loading skeleton in one step, so it eases in instead of popping.
    <motion.div
      className="w-full flex justify-center"
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
    <Card
      width="100%"
      maxWidth="900px"
      borderRadius="12px"
      bgcolor="white"
      padding={0}
      className="!h-auto !min-h-0"
    >
      <div className="flex flex-col items-center gap-3 px-4 py-10 text-center md:py-14">
        <ComingSoonIllustration />
        <Text as="h2" variant="heading-large" weight="bold" color="gray-normal">
          {t("title")}
        </Text>
        <Text as="p" variant="body-large" color="gray-muted" className="max-w-[480px] text-balance">
          {kind === "tests" ? t("testsSubtitle") : t("subtitle")}
        </Text>
        {kind === "section" && hasNext && (
          <Button
            variant="outlined"
            sx={{ borderRadius: "999px", paddingX: "20px" }}
            onClick={onNext}
            className="mt-2"
          >
            {t("next")}
          </Button>
        )}
      </div>
    </Card>
    </motion.div>
  );
}
