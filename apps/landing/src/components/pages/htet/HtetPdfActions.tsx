"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Button from "@clearcut/ui/button";
import Text from "@clearcut/ui/text";
import type { Locale } from "@/lib/i18n/config";
import { pick, type HtetLevelKey } from "@/lib/data/htetPapers";
import { getToken } from "@clearcut/auth/token";
import { useAuthStore } from "@/lib/auth";
import { HTET_AUTH_EVENT } from "@/lib/htetAuth";
import { htetPdfFileUrl, type HtetPdfAvailability, type HtetPdfKind } from "@/lib/api/htetPyq";
import { HTET_COPY } from "./htetPaperCopy";
import HtetPdfViewer from "./HtetPdfViewer";

// Question paper, Sample paper and Answer key buttons (phase 186). The first two open the PDF at once. The answer key
// needs a login: no token opens the shared OTP modal, and after the OTP the page stays where it is (lib/auth.ts) and
// this component opens the key. The PDF always comes through the backend file endpoint; its address is never shown.

export type HtetPdfTarget = { level: HtetLevelKey; subject: string; year: number; title: string; available: HtetPdfAvailability };

// Same rule as the dashboard viewer: phones and browsers with no built-in PDF viewer cannot show a PDF in an iframe.
const opensInNewTab = () => window.matchMedia("(max-width: 768px)").matches || navigator.pdfViewerEnabled === false;

const KINDS: { kind: HtetPdfKind; label: "question" | "sample" | "key"; variant: "solid" | "outlined" }[] = [
  { kind: "question", label: "question", variant: "solid" },
  { kind: "sample", label: "sample", variant: "outlined" },
  { kind: "key", label: "key", variant: "outlined" },
];

class Unauthorized extends Error {}

export default function HtetPdfActions({ locale, target }: { locale: Locale; target: HtetPdfTarget }) {
  const copy = HTET_COPY;
  const goToLogin = useAuthStore((state) => state.goToLogin);
  const [busy, setBusy] = useState<HtetPdfKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ kind: HtetPdfKind; url: string } | null>(null);
  const pendingKey = useRef(false);
  const viewerUrl = useRef<string | null>(null);

  const closeViewer = useCallback(() => {
    if (viewerUrl.current) URL.revokeObjectURL(viewerUrl.current);
    viewerUrl.current = null;
    setViewer(null);
  }, []);
  useEffect(() => () => closeViewer(), [closeViewer]);

  const fetchPdf = useCallback(
    async (kind: HtetPdfKind): Promise<Blob> => {
      const headers: Record<string, string> = { Accept: "application/pdf" };
      const token = getToken();
      if (kind === "key" && token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(htetPdfFileUrl(kind, target.level, target.subject, target.year), { headers });
      if (res.status === 401) throw new Unauthorized();
      if (!res.ok) throw new Error(`status ${res.status}`);
      const blob = await res.blob();
      return blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" });
    },
    [target.level, target.subject, target.year],
  );

  const open = useCallback(
    async (kind: HtetPdfKind) => {
      setError(null);
      setNotice(null);
      if (kind === "key" && !getToken()) {
        pendingKey.current = true;
        goToLogin();
        return;
      }
      // A new tab must be opened inside the click, before the await, or the browser blocks it as a popup.
      const tab = opensInNewTab() ? window.open("", "_blank") : null;
      setBusy(kind);
      try {
        const blob = await fetchPdf(kind);
        const url = URL.createObjectURL(blob);
        if (tab) {
          // not revoked: the tab keeps working after a refresh, and the browser frees it when this page closes
          tab.location.href = url;
        } else if (opensInNewTab()) {
          // popup blocked: hand the file over as a download instead of failing silently
          const link = document.createElement("a");
          link.href = url;
          link.download = `${target.title}.pdf`;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 10_000);
        } else {
          viewerUrl.current = url;
          setViewer({ kind, url });
        }
      } catch (err) {
        tab?.close();
        if (err instanceof Unauthorized) {
          pendingKey.current = true;
          goToLogin();
        } else {
          setError(pick(copy.pdf.failed, locale));
        }
      } finally {
        setBusy(null);
      }
    },
    [copy.pdf.failed, fetchPdf, goToLogin, locale, target.title],
  );

  // After the OTP on this page, open the answer key the learner asked for. The new tab is opened from here, not from a
  // click, so a phone browser may block it: opensInNewTab() then falls back to a download inside open().
  useEffect(() => {
    const onAuthenticated = () => {
      if (!pendingKey.current) return;
      pendingKey.current = false;
      // A phone browser blocks a new tab that is not opened by a tap, so there the learner taps Answer key once more.
      if (opensInNewTab()) setNotice(pick(copy.pdf.verified, locale));
      else void open("key");
    };
    window.addEventListener(HTET_AUTH_EVENT, onAuthenticated);
    return () => window.removeEventListener(HTET_AUTH_EVENT, onAuthenticated);
  }, [open, copy.pdf.verified, locale]);

  return (
    <div className="flex flex-col gap-2.5">
      {KINDS.map(({ kind, label, variant }) => {
        const file = target.available[kind];
        return (
          <Button key={kind} variant={variant} size="lg" rounded="50px" fullWidth disabled={!file || busy !== null} onClick={() => open(kind)}>
            {!file ? `${pick(copy.pdf[label], locale)}: ${pick(copy.pdf.comingSoon, locale)}` : busy === kind ? pick(copy.pdf.loading, locale) : pick(copy.pdf[label], locale)}
          </Button>
        );
      })}
      {error ? (
        <Text as="p" variant="body-small" color="gray-muted" className="text-center" role="alert">
          {error}
        </Text>
      ) : (
        <Text as="p" variant="body-small" color="gray-muted" className="text-center">
          {notice ?? pick(copy.pdf.keyNote, locale)}
        </Text>
      )}
      {viewer && (
        <HtetPdfViewer
          title={`${target.title} (${pick(copy.pdf[viewer.kind], locale)})`}
          url={viewer.url}
          downloadName={viewer.kind === "key" ? `${target.title} answer key.pdf` : undefined}
          copy={{ download: pick(copy.pdf.download, locale), close: pick(copy.pdf.close, locale) }}
          onClose={closeViewer}
        />
      )}
    </div>
  );
}
