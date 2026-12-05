/**
 * Phase 163: sending an invite. WhatsApp opens wa.me with the message; "Share"
 * uses the phone's own share sheet (Web Share API: Telegram, Instagram, SMS…)
 * and falls back to copying when the browser / app WebView has none.
 */

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the textarea copy */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * The invite poster (landing `/r/<code>/opengraph-image`, served with CORS) as
 * a File for the share sheet. Fetched ahead of the tap: phone browsers only open
 * the sheet when share() is called right after the tap, not after a download.
 * Null when it cannot be loaded; sharing then sends text + link only.
 */
export async function loadInvitePoster(link: string, signal?: AbortSignal): Promise<File | null> {
  try {
    const res = await fetch(`${link.replace(/\/$/, "")}/opengraph-image`, { signal, mode: "cors" });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) return null;
    return new File([blob], "clear-cutoff-invite.png", { type: blob.type });
  } catch {
    return null;
  }
}

export async function shareInvite(text: string, url: string, poster?: File | null): Promise<ShareOutcome> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      // The poster goes with the message where the phone can share files (design 2B: "photo + message + link").
      if (poster && typeof navigator.canShare === "function" && navigator.canShare({ files: [poster] })) {
        await navigator.share({ files: [poster], text });
      } else {
        await navigator.share({ text, url });
      }
      return "shared";
    } catch (err) {
      // The user closed the sheet: not an error, nothing to show.
      if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
    }
  }
  return (await copyText(text)) ? "copied" : "failed";
}
