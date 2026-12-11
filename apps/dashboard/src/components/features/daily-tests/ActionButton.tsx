"use client";

import { Button, type ButtonProps } from "@clearcut/ui/button";
import { Link } from "@/i18n/navigation";
import { useLinkPrefetch } from "@/hooks/useAllowPrefetch";

/**
 * Phase 169: the Daily Tests buttons. With an `href` the button is a real link (prefetched, ctrl/cmd-click and new
 * tab work) and `onClick` only runs the synchronous side effect first (here: tagging the history origin); without
 * one (a locked test) it is the plain button that opens the paywall.
 */
export default function ActionButton({
  href,
  onClick,
  children,
  ...buttonProps
}: Omit<ButtonProps, "onClick" | "asChild"> & { href?: string; onClick?: () => void }) {
  const prefetch = useLinkPrefetch();
  if (!href) {
    return (
      <Button {...buttonProps} onClick={onClick}>
        {children}
      </Button>
    );
  }
  return (
    <Button {...buttonProps} asChild>
      <Link href={href} prefetch={prefetch} onClick={() => onClick?.()}>
        {children}
      </Link>
    </Button>
  );
}
