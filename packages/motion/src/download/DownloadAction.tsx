"use client";

import { useEffect, useState } from "react";
import ui from "../core/ui.module.css";
import s from "./action.module.css";
import type { DownloadStatus } from "./useFileDownload";

export type DownloadActionLabels = {
  /** idle label, e.g. "Download PDF" */
  download: string;
  /** screen-reader text while working, e.g. "Preparing your PDF…" */
  working: string;
  /** result row title once saved, e.g. "Saved to Downloads" / "Downloaded" */
  resultTitle: string;
  /** result row second line, e.g. "Find it in Notifications or Files" */
  resultHint: string;
  /** text button in the result row (only shown when onOpen is given) */
  open: string;
  /** red pill label after a failure */
  retry: string;
  /** aria-label of the ring while working (tap cancels) */
  cancel: string;
};

export type DownloadActionProps = {
  status: DownloadStatus;
  /** 0-1 real progress, or null when unknown (honest indeterminate ring, never a fake percent) */
  progress: number | null;
  labels: DownloadActionLabels;
  onDownload: () => void;
  onCancel?: () => void;
  onRetry?: () => void;
  /** Only pass this when the file can really be opened (browser object URL). */
  onOpen?: () => void;
};

const DOTS = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * One tap target, fixed 48px high (no layout shift):
 * idle pill -> circle ring (arrow drops into a tray; travelling arc, or real fill) -> ring closes + check
 * draws + 8-dot burst -> result row (file, title, hint, optional Open) -> parent returns to idle.
 * Only transform / opacity / clip-path animate; reduced motion keeps cross-fades only.
 */
export function DownloadAction({ status, progress, labels, onDownload, onCancel, onRetry, onOpen }: DownloadActionProps) {
  const working = status === "preparing" || status === "downloading";
  const determinate = status === "downloading" && progress !== null;
  // After the ring has closed (~900ms) the circle gives way to the result row.
  const [row, setRow] = useState(false);
  useEffect(() => {
    if (status !== "done") {
      setRow(false);
      return;
    }
    const t = setTimeout(() => setRow(true), 900);
    return () => clearTimeout(t);
  }, [status]);

  const onClick = status === "idle" ? onDownload : status === "error" ? (onRetry ?? onDownload) : working ? onCancel : undefined;
  const fill = status === "done" ? 1 : determinate ? Math.max(0.03, progress ?? 0) : 0;

  return (
    <div className={`${ui.root} ${ui.rootTokens} ${s.slot}`} data-status={status} data-det={determinate ? "1" : "0"} data-row={row ? "1" : "0"}>
      <button
        type="button"
        className={s.btn}
        onClick={onClick}
        disabled={status === "done"}
        aria-label={working ? labels.cancel : undefined}
        aria-busy={working}
      >
        <span className={s.bg} aria-hidden="true" />
        <span className={s.label} aria-hidden={status !== "idle"}>
          <svg viewBox="0 0 24 24" className={s.icon}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></svg>
          {labels.download}
        </span>
        <span className={s.retryLabel} aria-hidden={status !== "error"}>{labels.retry}</span>

        <span className={s.ringWrap} aria-hidden="true">
          <svg viewBox="0 0 48 48" className={s.ring}>
            <circle className={s.track} cx="24" cy="24" r="20" />
            <circle className={s.fill} cx="24" cy="24" r="20" pathLength={1} style={{ strokeDashoffset: 1 - fill }} />
          </svg>
          <svg viewBox="0 0 48 48" className={s.spin}>
            <circle className={s.arc} cx="24" cy="24" r="20" pathLength={1} />
          </svg>
          <svg viewBox="0 0 24 24" className={s.tray}>
            <path className={s.trayBox} d="M6 15.5V19h12v-3.5" />
            <g className={s.drop}><path d="M12 4.5v9M8.6 10.2l3.4 3.4 3.4-3.4" /></g>
          </svg>
          <svg viewBox="0 0 24 24" className={s.check}><path d="M6.5 12.4l3.6 3.5 7.4-7.6" pathLength={1} /></svg>
          {status === "done" && (
            <span className={s.burst}>
              {DOTS.map((a, i) => (
                <i key={a} style={{ ["--a" as string]: `${a}deg`, ["--c" as string]: i % 3 === 0 ? "var(--cc-success)" : i % 3 === 1 ? "var(--cc-brand)" : "var(--cc-gold)" }} />
              ))}
            </span>
          )}
        </span>
      </button>

      <div className={s.result} aria-hidden={!row}>
        <svg viewBox="0 0 32 40" className={s.file}>
          <path d="M4 1h16l8 8v27a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V4a3 3 0 0 1 3-3Z" className={s.filePage} />
          <path d="M20 1v6a2 2 0 0 0 2 2h6" className={s.fileFold} />
          <rect x="5" y="20" width="16" height="9" rx="2" className={s.fileBadge} />
        </svg>
        <span className={s.text}>
          <b>{labels.resultTitle}</b>
          <span>{labels.resultHint}</span>
        </span>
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
