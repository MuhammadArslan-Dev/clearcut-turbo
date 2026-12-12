"use client";

import { ViewTransition, useLayoutEffect } from "react";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { TYPE_FORWARD, runBackSlide, setRenderedPath } from "@/lib/pageTransition";

/**
 * Phase 170: the one boundary behind the mobile page slide.
 *  - Forward (a push to another page): the route change is a React Transition that mutates the DOM inside this boundary,
 *    i.e. an `update` of it. The Link / router wrappers tag it with the `page-forward` type, which maps to the CSS class
 *    in globals.css. Anything else (`default: "none"`) never starts a view transition, so ordinary in-page updates are
 *    unaffected.
 *  - Back: React starts no view transition for popstate, so it is animated by hand (lib/pageTransition.ts); this layout
 *    effect is the moment the previous page has rendered, before it paints.
 * The wrapper is opaque (the page background), otherwise the old and the new page would show through each other.
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useLayoutEffect(() => {
    setRenderedPath(pathname ?? "");
    runBackSlide();
  }, [pathname]);

  return (
    <ViewTransition update={{ [TYPE_FORWARD]: "page-forward", default: "none" }} default="none">
      <div data-page-root className="min-h-dvh bg-[var(--color-background-gray-subtle)]">
        {children}
      </div>
    </ViewTransition>
  );
}
