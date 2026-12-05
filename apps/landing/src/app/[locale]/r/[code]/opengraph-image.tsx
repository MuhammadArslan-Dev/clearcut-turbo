import { ImageResponse } from "next/og";
import { normalizeReferralCode } from "@clearcut/auth/referral";
import { lookupReferralCode } from "@/lib/api/referral";

/**
 * Phase 163 (R8): the invite poster (design "poster"). Shown by WhatsApp,
 * Telegram etc. as the link preview of clearcutoff.in/r/<code>, and the
 * dashboard's Share button sends the same image as a file where the phone
 * supports it.
 *
 * English only for now: next/og bundles Geist (Latin + ₹) and has no
 * Devanagari font, so Hindi text would render as empty boxes. A Hindi line
 * needs a Noto Sans Devanagari font file added to the repo (pending approval).
 *
 * Literal hex, not tokens: Satori has no var() support (same as
 * app/[locale]/faq/opengraph-image.tsx). Values from packages/design-tokens/tokens.css.
 */

export const alt = "Clear Cutoff invite: ₹50 off your first payment";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Same reason as page.tsx: per request, or the layout's dynamicParams = false 404s every code.
export const dynamic = "force-dynamic";

const BRAND = "#0083ff"; // --color-brand
const BRAND_DARK = "#0053a2"; // --color-brand-dark
const YELLOW = "#fef9c3"; // --color-highlight-yellow-bg
const YELLOW_TEXT = "#854d0e"; // --color-highlight-yellow-text
const EXAMS = ["HTET", "CTET", "UPTET", "REET"];

export default async function Image({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { code } = await params;
  const normalized = normalizeReferralCode(code);
  const lookup = normalized ? await lookupReferralCode(normalized) : ({ status: "invalid" } as const);
  const name = lookup.status === "valid" ? lookup.referrerFirstName : null;
  const amount = lookup.status === "valid" ? lookup.discountRupees : 50;
  // An unknown code shows only the site (its page redirects home anyway).
  const linkText = lookup.status === "valid" ? `clearcutoff.in/r/${lookup.code}` : "clearcutoff.in";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: "#ffffff" }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "40px 60px",
            color: "#ffffff",
            background: `linear-gradient(155deg, ${BRAND} 0%, ${BRAND_DARK} 100%)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34, letterSpacing: 1 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                background: "rgba(255,255,255,0.18)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l5 5 9-10" />
              </svg>
            </div>
            Clear Cutoff
          </div>

          {name && (
            <div
              style={{
                marginTop: 26,
                fontSize: 30,
                padding: "6px 22px",
                borderRadius: 999,
                background: YELLOW,
                color: YELLOW_TEXT,
              }}
            >
              {`${name} invited you`}
            </div>
          )}

          <div style={{ marginTop: 22, fontSize: 118, lineHeight: 1, letterSpacing: -2 }}>{`₹${amount} OFF`}</div>
          <div style={{ marginTop: 14, fontSize: 38, color: "rgba(255,255,255,0.9)" }}>on your first payment · any plan</div>

          <div style={{ marginTop: 30, display: "flex", gap: 14 }}>
            {EXAMS.map((e) => (
              <div key={e} style={{ fontSize: 26, padding: "6px 20px", borderRadius: 999, background: "rgba(255,255,255,0.16)" }}>
                {e}
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            height: 84,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 60px",
            fontSize: 30,
            color: "#40566d",
            background: "#ffffff",
          }}
        >
          <span>{name ? `Invited by ${name}` : "Join with your friend's link"}</span>
          <span style={{ color: BRAND }}>{linkText}</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
