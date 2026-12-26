"use client";

import { useEffect, useState } from "react";
import ui from "../core/ui.module.css";
import s from "./action.module.css";
import type { DownloadStatus } from "./useFileDownload";

export type DownloadActionLabels = {
  /** idle label, e.g. "Download PDF" */
  download: string;
  /** text while working, e.g. "Downloading…" (also read out by screen readers) */
  working: string;
  /** result row title once saved, e.g. "Saved to Downloads" / "Downloaded" */
  resultTitle: string;
  /** result row second line, e.g. "Find it in Notifications or Files" */
  resultHint: string;
  /** text button in the result row (only shown when onOpen is given) */
  open: string;
  /** label of the red pill after a failure */
  retry: string;
  /** aria-label of the button while working (tap cancels) */
  cancel: string;
};

export type DownloadActionProps = {
  status: DownloadStatus;
  /** 0-1 real progress, or null when unknown (honest indeterminate sweep, never a fake percent) */
  progress: number | null;
  labels: DownloadActionLabels;
  onDownload: () => void;
  onCancel?: () => void;
  onRetry?: () => void;
  /** Only pass this when the file can really be opened (browser object URL). */
  onOpen?: () => void;
  /** Light band that travels along the pill while working. Off by default; the sliding bar and fill are always on. */
  shimmer?: boolean;
};

const DOTS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

/**
 * One tap target, fixed 40px high (no layout shift), always one full-width pill:
 * idle solid blue pill (arrow nudges) -> blue fill runs through it (real progress, or a travelling sheen when the size
 * is unknown) while the arrow drops into a tray -> green wipe, check draws, sparkle -> result pill (tick, title,
 * optional Open; the hint is the tooltip and the screen-reader text) -> parent returns to idle.
 * Only transform / opacity animate; reduced motion keeps cross-fades only.
 */
export function DownloadAction({ status, progress, labels, onDownload, onCancel, onRetry, onOpen, shimmer = false }: DownloadActionProps) {
  const working = status === "preparing" || status === "downloading";
  const determinate = status === "downloading" && progress !== null;
  // After the green pill has been seen for a moment (~1.1s) it gives way to the result row.
  const [row, setRow] = useState(false);
  useEffect(() => {
    if (status !== "done") {
      setRow(false);
      return;
    }
    const t = setTimeout(() => setRow(true), 1100);
    return () => clearTimeout(t);
  }, [status]);

  const onClick = status === "idle" ? onDownload : status === "error" ? (onRetry ?? onDownload) : working ? onCancel : undefined;
  // Real progress only. While the size is unknown a short bar slides back and forth (`s.bar`), so the fill never
  // jumps (full -> empty) and nothing pretends to be a percentage.
  const fill = status === "done" ? 1 : determinate ? Math.max(0.04, progress ?? 0) : 0;
  const base = working ? labels.working : status === "done" ? labels.resultTitle : status === "error" ? labels.retry : labels.download;
  // "Downloading… 42%" reads oddly, so the ellipsis goes once a real number is shown
  const text = determinate ? `${base.replace(/…$/, "")} ${Math.round((progress ?? 0) * 100)}%` : base;

  return (
    <div className={`${ui.root} ${ui.rootTokens} ${s.slot}`} data-status={status} data-det={determinate ? "1" : "0"} data-row={row ? "1" : "0"} data-shimmer={shimmer ? "1" : "0"}>
      <button
        type="button"
        className={s.btn}
        onClick={onClick}
        disabled={status === "done"}
        aria-label={working ? labels.cancel : undefined}
        aria-busy={working}
      >
        <span className={s.pill} aria-hidden="true">
          <span className={s.fill} style={{ transform: `scaleX(${fill})` }} />
          <span className={s.bar} />
          <span className={s.sheen} />
          <span className={s.okWipe} />
        </span>

        <span className={s.inner}>
          <span className={s.iconBox} aria-hidden="true">
            <svg viewBox="0 0 24 24" className={`${s.icon} ${s.iconIdle}`}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
            <svg viewBox="0 0 24 24" className={`${s.icon} ${s.iconWork}`}>
              <path d="M6 15.5V19h12v-3.5" />
              <g className={s.drop}><path d="M12 4.5v9M8.6 10.2l3.4 3.4 3.4-3.4" /></g>
            </svg>
            <svg viewBox="0 0 24 24" className={`${s.icon} ${s.iconDone}`}><path d="M5.5 12.6l4.2 4.1 8.8-9" pathLength={1} /></svg>
            <svg viewBox="0 0 24 24" className={`${s.icon} ${s.iconErr}`}><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" /></svg>
            {status === "done" && (
              <span className={s.burst}>
                {DOTS.map((a, i) => (
                  <i
                    key={a}
                    style={{
                      ["--a" as string]: `${a}deg`,
                      ["--c" as string]: i % 3 === 0 ? "var(--cc-gold)" : "#fff",
                      // every other dot flies further, so the burst reads as a sparkle, not a ring
                      ["--d" as string]: i % 2 === 0 ? "-30px" : "-22px",
                    }}
                  />
                ))}
              </span>
            )}
          </span>
          <span key={status} className={s.text} data-num>{text}</span>
        </span>
      </button>

      <div className={s.result} aria-hidden={!row} title={labels.resultHint}>
        <svg viewBox="0 0 24 24" className={s.tick} aria-hidden="true">
          <circle cx="12" cy="12" r="12" className={s.tickBg} />
          <path d="M6.8 12.6l3.4 3.3 7-7.3" className={s.tickMark} />
        </svg>
        <b className={s.resultTitle}>{labels.resultTitle}</b>
        {onOpen && (
          <button type="button" className={s.openBtn} onClick={onOpen} tabIndex={row ? 0 : -1}>
            {labels.open}
          </button>
        )}
      </div>

      <span className={s.sr} role="status" aria-live="polite">
        {working ? labels.working : status === "done" ? `${labels.resultTitle}. ${labels.resultHint}` : ""}
      </span>
    </div>
  );
}
