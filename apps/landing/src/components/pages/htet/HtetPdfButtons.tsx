"use client";

import { useCallback, useEffect, useState } from "react";
import Button from "@clearcut/ui/button";
import Text from "@clearcut/ui/text";
import { clearToken, getToken } from "@clearcut/auth/token";
import type { Locale } from "@/lib/i18n/config";
import { pick, type HtetLevelKey } from "@/lib/data/htetPapers";
import { useAuthStore } from "@/lib/auth";
import { HTET_AUTH_EVENT } from "@/lib/htetAuth";
import { htetKeyLinkUrl, htetPublicFileUrl, type HtetFiles } from "@/lib/api/htetPyq";
import { HTET_COPY } from "./htetPaperCopy";

// Paper, Solve and Sample buttons of one paper (phase 186). Only the files the backend has get a button.
// Paper and Sample are plain links that open the PDF in a new tab, in the browser's own PDF viewer (no OTP).
// Solve (the answer key) asks for the OTP login first. The PDF is then opened in a new tab through a 2 minute signed
// link from the backend, so the tab needs no token and the storage address is never shown. There is no custom viewer.

let pendingSolve: string | null = null; // which paper's Solve is waiting for the OTP login

type Props = {
  locale: Locale;
  level: HtetLevelKey;
  subject: string;
  year: number;
  files: HtetFiles;
  /** Accessible name prefix, e.g. "Political Science 2026". */
  label: string;
  layout?: "row" | "stack";
};

export default function HtetPdfButtons({ locale, level, subject, year, files, label, layout = "row" }: Props) {
  const copy = HTET_COPY.pdf;
  const goToLogin = useAuthStore((state) => state.goToLogin);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const id = `${level}|${subject}|${year}`;

  const solve = useCallback(
    async (fromLogin = false) => {
      setMessage(null);
      const token = getToken();
      if (!token) {
        pendingSolve = id;
        goToLogin();
        return;
      }
      // The tab must be opened inside the tap, before any await, or the browser treats it as a pop-up.
      // After the OTP there is no tap, so a blocked tab asks the learner to tap Solve once more.
      const tab = window.open("", "_blank");
      if (!tab) {
        setMessage(pick(fromLogin ? copy.verified : copy.popupBlocked, locale));
        return;
      }
      tab.opener = null;
      setBusy(true);
      try {
        const res = await fetch(htetKeyLinkUrl(level, subject, year), {
          headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          // expired or revoked session: drop it and ask for the OTP again, on this same page
          tab.close();
          clearToken();
          pendingSolve = id;
          setMessage(pick(copy.sessionExpired, locale));
          goToLogin();
          return;
        }
        if (!res.ok) throw new Error(`status ${res.status}`);
        const body = (await res.json()) as { data?: { url?: string } };
        if (!body.data?.url) throw new Error("no link");
        tab.location.href = body.data.url;
      } catch {
        tab.close();
        setMessage(pick(copy.failed, locale));
      } finally {
        setBusy(false);
      }
    },
    [copy.failed, copy.popupBlocked, copy.sessionExpired, copy.verified, goToLogin, id, level, locale, subject, year],
  );

  // After a successful OTP on this page the learner stays here; open the Solve they asked for.
  useEffect(() => {
    const onAuthenticated = () => {
      if (pendingSolve !== id) return;
      pendingSolve = null;
      void solve(true);
    };
    window.addEventListener(HTET_AUTH_EVENT, onAuthenticated);
    return () => window.removeEventListener(HTET_AUTH_EVENT, onAuthenticated);
  }, [id, solve]);

  const stack = layout === "stack";
  const size: "md" | "lg" = stack ? "lg" : "md";
  const common = { variant: "outlined" as const, size, rounded: "50px" as const, fullWidth: stack, className: stack ? "" : "min-w-[58px]" };

  return (
    <div className={stack ? "flex flex-col gap-2.5" : "flex flex-col items-end gap-1"}>
      <div className={stack ? "flex flex-col gap-2.5" : "flex shrink-0 gap-2"}>
        {files.question && (
          <Button asChild {...common} variant={stack ? "solid" : "outlined"}>
            <a href={htetPublicFileUrl("question", level, subject, year)} target="_blank" rel="noopener noreferrer" aria-label={`${label} ${pick(copy.paper, locale)}`}>
              {pick(copy.paper, locale)}
            </a>
          </Button>
        )}
        {files.key && (
          <Button {...common} disabled={busy} onClick={() => void solve()} aria-label={`${label} ${pick(copy.solve, locale)}`}>
            {busy ? pick(copy.opening, locale) : pick(copy.solve, locale)}
          </Button>
        )}
        {files.sample && (
          <Button asChild {...common}>
            <a href={htetPublicFileUrl("sample", level, subject, year)} target="_blank" rel="noopener noreferrer" aria-label={`${label} ${pick(copy.sample, locale)}`}>
              {pick(copy.sample, locale)}
            </a>
          </Button>
        )}
      </div>
      {message && (
        <Text as="p" variant="body-small" color="gray-muted" className={stack ? "text-center" : "max-w-[220px] text-right"} role="status">
          {message}
        </Text>
      )}
    </div>
  );
}
