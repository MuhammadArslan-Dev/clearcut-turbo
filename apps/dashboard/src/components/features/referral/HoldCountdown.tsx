"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * Phase 163: "31h 12m" until a reward's hold ends (design 3A / 6B). A leaf
 * component (DEVELOPMENT_RULES 2.3): only this re-renders, once a minute.
 */
export default function HoldCountdown({ until, onDone }: { until: string; onDone?: () => void }) {
  const t = useTranslations("Referral.progress");
  const [now, setNow] = useState(() => Date.now());
  const end = new Date(until).getTime();

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const left = Math.max(0, end - now);
  useEffect(() => {
    if (left === 0) onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left === 0]);

  const totalMin = Math.ceil(left / 60_000);
  return <>{t("countdown", { h: Math.floor(totalMin / 60), m: totalMin % 60 })}</>;
}
