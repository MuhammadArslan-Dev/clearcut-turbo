"use client";

import { useEffect } from "react";
import { Download, X } from "lucide-react";
import Button from "@clearcut/ui/button";
import Text from "@clearcut/ui/text";
import { useLockBodyScroll } from "@clearcut/hooks/use-lock-body-scroll";

// Desktop viewer (phase 186): the browser's own PDF viewer inside an iframe, no custom renderer. `url` is a blob: URL
// of the bytes the backend streamed, so no PDF address ever appears on the page. Phones and browsers without a built-in
// PDF viewer never get here: HtetPdfActions opens a new tab for them (same rule as the dashboard, CC-105 / CC-203).

export type HtetPdfViewerCopy = { download: string; close: string };

export default function HtetPdfViewer({
  title,
  url,
  downloadName,
  copy,
  onClose,
}: {
  title: string;
  url: string;
  /** Shows the Download button when set (answer key only). */
  downloadName?: string;
  copy: HtetPdfViewerCopy;
  onClose: () => void;
}) {
  useLockBodyScroll(true);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[var(--z-modal)] flex flex-col bg-black/60 sm:p-6">
      <div className="mx-auto flex h-full w-full max-w-5xl flex-col overflow-hidden bg-white sm:rounded-[10px]">
        <div className="flex items-center gap-2 border-b border-border-gray-subtle px-3 py-2">
          <Text as="p" variant="body-medium" className="min-w-0 flex-1 truncate font-semibold">
            {title}
          </Text>
          {downloadName && (
            <a
              href={url}
              download={downloadName}
              className="inline-flex min-h-8 items-center gap-1 rounded-[50px] px-3 py-1 text-sm font-semibold text-[var(--color-primary-strong)] shadow-[inset_0_0_0_var(--outline-width,1.75px)_var(--color-brand)]"
            >
              <Download size={16} aria-hidden="true" />
              {copy.download}
            </a>
          )}
          <Button variant="plain" size="sm" rounded="50px" onClick={onClose} aria-label={copy.close}>
            <X size={20} aria-hidden="true" />
          </Button>
        </div>
        <iframe title={title} src={url} className="min-h-0 w-full flex-1 border-0" />
      </div>
    </div>
  );
}
