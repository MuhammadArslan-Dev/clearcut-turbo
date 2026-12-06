// src/hooks/useResponsiveTabs.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useQueryParams } from "@/hooks/useQueryParams/useQueryParam";

type UseResponsiveTabsOptions<T extends string> = {
  defaultTab: T;
  queryKey: string;
};

export function useResponsiveTabs<T extends string>({
  defaultTab,
  queryKey,
}: UseResponsiveTabsOptions<T>) {
  const { get, set } = useQueryParams();
  const isMobile = useIsMobile();

  const mountedRef = useRef(false);
  const [activeTab, setActiveTab] = useState<T | null>(null);

  /* -------------------------------------------------
     Initial sync (RUN ONCE)
  -------------------------------------------------- */
  useEffect(() => {
    if (mountedRef.current) return;
    mountedRef.current = true;

    if (!isMobile) {
      const tab = (get(queryKey) as T) ?? defaultTab;
      setActiveTab(tab);
    } else {
      // Phone: a URL that already names a tab (refresh, deep link, back from an
      // inner step such as ?edit=) opens that tab instead of the menu.
      const tab = get(queryKey) as T | null;
      if (tab) setActiveTab(tab);
    }
  }, [isMobile, get, queryKey, defaultTab]);

  /* -------------------------------------------------
     Reset tab on mobile
  -------------------------------------------------- */
  useEffect(() => {
    if (!mountedRef.current) return;
    // Phone: show the tab the URL names (if any), else the menu.
    if (isMobile)
      setActiveTab((new URLSearchParams(window.location.search).get(queryKey) as T | null) ?? null);
  }, [isMobile, queryKey]);

  /* -------------------------------------------------
     Mobile back handling
  -------------------------------------------------- */
  useEffect(() => {
    if (!isMobile) return;

    // Follow the URL: back from an inner step of a tab (e.g. ?tab=profile&edit=email
    // -> ?tab=profile) keeps the tab open; back to the bare page shows the menu.
    const onPopState = () =>
      setActiveTab((new URLSearchParams(window.location.search).get(queryKey) as T | null) ?? null);
    window.addEventListener("popstate", onPopState);

    return () => window.removeEventListener("popstate", onPopState);
  }, [isMobile, queryKey]);

  /* -------------------------------------------------
     Handlers (STABLE)
  -------------------------------------------------- */
  const handleTabChange = useCallback(
    (tab: T) => {
      setActiveTab(tab);

      if (isMobile) {
        set({ [queryKey]: tab }, { replace: false });
      } else {
        set({ [queryKey]: tab }, { replace: false });
      }
    },
    [isMobile, set, queryKey],
  );

  const handleBack = useCallback(() => {
    window.history.back();
  }, []);

  return {
    activeTab,
    isMobile,
    handleTabChange,
    handleBack,
  };
}
