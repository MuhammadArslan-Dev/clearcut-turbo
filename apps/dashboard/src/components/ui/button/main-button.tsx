"use client";
import React, { useMemo } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";

import useButtonArrowAnimation from "@/hooks/useButtonArrowAnimation";
import ButtonShimmerOverlay from "../button-shimmer-overlay";
// Primitive now comes from the shared package. This wrapper keeps ALL of its
// business logic (phase-machine shimmer timing, arrow-animation orchestration,
// hover scale, default text) — only the underlying primitive moved. This
// mirrors Landing's ContinueFreeButton, which already renders the shared Button
// through motion() with the same pattern.
import Button from "@clearcut/ui/button";
import { Link } from "@/i18n/navigation";
import { useLinkPrefetch } from "@/hooks/useAllowPrefetch";
import { ChevronIcon } from "../icons";

const MotionButton = motion(Button);

export const hoverScale = {
  whileHover: { scale: 1.005 },
  whileTap: { scale: 0.999 },
};

type MainButtonProps = {
  text?: React.ReactNode;
  gap?: number;
  showIcon?: boolean;
  pY?: string;
  size?: "sm" | "md" | "lg";
  rounded?: string;
  fullWidth?: boolean;
  variant?: "solid" | "outlined" | "plain" | "soft";
  color?: "primary" | "danger" | "success" | "warning" | "neutral" | "gray";
  bgColor?: string;
  showShimmer?: boolean;
  /** Soft glowing halo around the button (a ring and a blur in the button's colour that slowly swell and fade)
   *  to pull the eye to the one main call to action on a screen. Runs on the wrapper; nothing resizes. Off while
   *  disabled / loading / not ready; people with reduced motion get a steady faint halo
   *  (CSS in `@clearcut/design-tokens`). */
  glow?: boolean;
  linkButton?: boolean;
  rightIcon?: React.ReactNode;
  leftIcon?: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  /** Opt-in "not ready yet" look (CC-90): the button stays tappable (a `disabled` one swallows the tap),
   *  is drawn grey with no shimmer, and a tap calls `onNotReadyTap` instead of `onClick`. */
  notReady?: boolean;
  onNotReadyTap?: () => void;
  className?: string;
  /** `samePage` is only passed for a link click: false = ctrl/cmd/shift/middle click (a new tab), so do not start a pending state. */
  onClick?: (samePage?: boolean) => void;
  /**
   * Phase 169: when the click only navigates, pass the target here. The button is then a real `<a href>` (prefetched,
   * ctrl/cmd-click and new tab work, works before hydration) and `onClick` still runs first for synchronous side
   * effects (analytics, store writes). While `disabled` / `loading` / `notReady` it stays a normal button.
   */
  href?: string;
};

/* ------------------ Helpers ------------------ */

const getPaddingY = (size: MainButtonProps["size"]) => {
  switch (size) {
    case "lg":
      return "13px";
    case "md":
      return "9px";
    case "sm":
    default:
      return "6px";
  }
};

/** The glow halo takes the colour of the button it surrounds (same tokens the button's own colours use). */
const GLOW_COLOUR: Record<NonNullable<MainButtonProps["color"]>, string> = {
  primary: "var(--color-brand)",
  success: "var(--color-success)",
  danger: "var(--color-danger)",
  warning: "var(--color-warning-strong)",
  neutral: "var(--color-neutral)",
  gray: "var(--color-gray-border)",
};

/* ------------------ Sub Components ------------------ */

const AnimatedArrowIcon = ({
  phase,
  icon,
  disabled,
  loading,
  notReady,
}: {
  phase: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  notReady?: boolean;
}) => {
  const defaultIcon = (
    <ChevronIcon
      type="double"
      variant="right"
      size={24}
      color={notReady ? "var(--icon-gray-muted)" : disabled || loading ? "#0088ff30" : "white"}
    />
  );

  if (phase === "icon") {
    return (
      <motion.span
        className="flex items-center"
        animate={{ x: 6 }}
        transition={{
          duration: 0.8,
          repeat: Infinity,
          repeatType: "reverse",
          ease: "easeInOut",
        }}
      >
        {icon ?? defaultIcon}
      </motion.span>
    );
  }

  return <>{icon ?? defaultIcon}</>;
};

const ContentWrapper = ({
  gap,
  leftIcon,
  text,
  rightIcon,
}: {
  gap: number;
  leftIcon?: React.ReactNode;
  text: React.ReactNode;
  rightIcon?: React.ReactNode;
}) => (
  <div className="flex justify-center items-center" style={{ gap }}>
    {leftIcon && <span>{leftIcon}</span>}
    <span className="-mt-[1.5px]">{text}</span>
    {rightIcon}
  </div>
);

/* ------------------ Main Component ------------------ */

export default function MainButton({
  text = "Continue Free Preparation",
  gap = 8,
  showIcon = true,
  pY,
  size = "lg",
  rounded = "50px",
  fullWidth = false,
  variant = "solid",
  color = "primary",
  bgColor = "primary",
  showShimmer = false,
  glow = false,
  linkButton = false,
  rightIcon,
  leftIcon,
  loading = false,
  disabled = false,
  notReady = false,
  onNotReadyTap,
  className,
  onClick,
  href,
}: MainButtonProps) {
  const { buttonPhase } = useButtonArrowAnimation({
    data: showShimmer || null,
  });
  const linkPrefetch = useLinkPrefetch();
  const asLink = Boolean(href) && !disabled && !loading && !notReady && !linkButton;

  const paddingY = useMemo(() => (pY ? pY : getPaddingY(size)), [size, pY]);
  const glowing = glow && !disabled && !loading && !notReady;

  const handleClick = () => {
    if (notReady) {
      onNotReadyTap?.();
      return;
    }
    if (!linkButton && onClick) {
      onClick();
    }
  };

  const content = (
    <>
      {buttonPhase === "shimmer" && !notReady && <ButtonShimmerOverlay />}

      <ContentWrapper
        gap={gap}
        leftIcon={leftIcon}
        text={text}
        rightIcon={
          showIcon && (
            <AnimatedArrowIcon
              phase={buttonPhase}
              icon={rightIcon}
              disabled={disabled}
              loading={loading}
              notReady={notReady}
            />
          )
        }
      />
    </>
  );

  return (

    <div
      className={clsx(
        fullWidth && "w-full",
        // w-fit: a block wrapper would otherwise be as wide as its parent, so the halo would sit around the empty row.
        glowing && !fullWidth && "w-fit",
        glowing && "cc-glow",
        className,
      )}
      // The halo is a box-shadow on this wrapper, so it needs the button's own radius and colour.
      style={glowing ? ({ borderRadius: rounded, "--cc-glow": GLOW_COLOUR[color] } as React.CSSProperties) : undefined}
    >
      <MotionButton
        size={size}
        sx={{ paddingY }}
        rounded={rounded}
        variant={variant}
        color={color}
        disabled={disabled}
        aria-disabled={notReady || undefined}
        className={
          notReady
            ? "!bg-[var(--color-gray-bg-soft)] !text-[var(--icon-gray-muted)] hover:!bg-[var(--color-gray-bg-soft)]"
            : undefined
        }
        loading={loading}
        fullWidth={fullWidth}
        bgColor={bgColor}
        {...(notReady ? {} : hoverScale)}
        {...(asLink ? { asChild: true } : { onClick: handleClick })}
      >
        {asLink ? (
          <Link
            href={href!}
            prefetch={linkPrefetch}
            onClick={(e) => onClick?.(e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey)}
          >
            {content}
          </Link>
        ) : (
          content
        )}
      </MotionButton>
    </div>
  );
}
