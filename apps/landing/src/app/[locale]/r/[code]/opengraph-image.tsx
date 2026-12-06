import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { normalizeReferralCode } from "@clearcut/auth/referral";
import MainAppLogo from "@/components/icons/main-app-logo";
import { getActiveExams } from "@/lib/api/exams";
import { DEFAULT_FRIEND_OFFER, lookupReferralCode } from "@/lib/api/referral";

/**
 * Phase 163 (R8): the invite poster (design "poster"). Shown by WhatsApp,
 * Telegram etc. as the link preview of clearcutoff.in/r/<code>, and the
 * dashboard's Share button sends the same image as a file where the phone
 * supports it.
 *
 * Brand font: Noto Sans (latin 400/700/800) + Noto Sans Devanagari (only for
 * the ₹ glyph, which the latin subset lacks), OFL, the .woff subsets in src/assets/fonts/og
 * (from @fontsource 5.1.1; Satori cannot read woff2). Read from disk, never
 * fetched at request time. The logo is the real MainAppLogo (plain SVG, no
 * hooks), drawn white.
 *
 * The offer line follows the admin-set friend discount, same rules as the
 * invite page: ₹X OFF / Pay just ₹Y / Special price.
 *
 * English on every locale (also /hi): Satori does no OpenType shaping, so
 * Devanagari renders wrongly even with the right font (checked 2026-12-06:
 * "किसी" came out as "कसिी", "दोस्त" with a broken conjunct). The hi
 * `referralInviteOffer.poster*` strings are kept for when that changes.
 *
 * Literal hex, not tokens: Satori has no var() support (same as
 * app/[locale]/faq/opengraph-image.tsx). Values from packages/design-tokens/tokens.css.
 */

export const alt = "Clear Cutoff invite";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
// Same reason as page.tsx: per request, or the layout's dynamicParams = false 404s every code.
export const dynamic = "force-dynamic";

const BRAND = "#0083ff"; // --color-brand
const BRAND_DARK = "#0053a2"; // --color-brand-dark
const WHITE = "#ffffff";
const YELLOW = "#fef9c3"; // --color-highlight-yellow-bg
const YELLOW_TEXT = "#854d0e"; // --color-highlight-yellow-text
const GRAY_TEXT = "#40566d"; // --color-surface-gray-normal
const MAX_EXAMS = 5;

// `next start` / `next dev` run from apps/landing; a server started from the repo root finds them too.
const FONT_DIR =
  [join(process.cwd(), "src", "assets", "fonts", "og"), join(process.cwd(), "apps", "landing", "src", "assets", "fonts", "og")].find(
    (dir) => existsSync(dir),
  ) ?? join(process.cwd(), "src", "assets", "fonts", "og");
type Weight = 400 | 700 | 800;
let fontsPromise: Promise<{ name: string; data: Buffer; weight: Weight; style: "normal" }[]> | null = null;

/** Loaded once per server process. */
function loadFonts() {
  fontsPromise ??= Promise.all(
    ([400, 700, 800] as const).flatMap((weight) => [
      readFile(join(FONT_DIR, `noto-sans-latin-${weight}-normal.woff`)).then((data) => ({
        name: "Noto Sans",
        data,
        weight,
        style: "normal" as const,
      })),
      readFile(join(FONT_DIR, `noto-sans-devanagari-devanagari-${weight}-normal.woff`)).then((data) => ({
        name: "Noto Sans Devanagari",
        data,
        weight,
        style: "normal" as const,
      })),
    ]),
  ).catch((err) => {
    fontsPromise = null; // try again next time; this poster falls back to the bundled font
    throw err;
  });
  return fontsPromise;
}

export default async function Image({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { code } = await params;
  const t = await getTranslations({ locale: "en", namespace: "referralInviteOffer" });
  const normalized = normalizeReferralCode(code);
  const [lookup, exams, fonts] = await Promise.all([
    normalized ? lookupReferralCode(normalized) : Promise.resolve({ status: "invalid" } as const),
    getActiveExams(),
    loadFonts().catch(() => null),
  ]);
  const name = lookup.status === "valid" ? lookup.referrerFirstName : null;
  const offer = lookup.status === "valid" ? lookup.offer : DEFAULT_FRIEND_OFFER;
  // An unknown code shows only the site (its page redirects home anyway).
  const linkText = lookup.status === "valid" ? `clearcutoff.in/r/${lookup.code}` : "clearcutoff.in";

  const headline =
    offer.kind === "flat"
      ? t("posterOff", { amount: offer.amount })
      : offer.kind === "pay"
        ? t("posterPay", { pay: offer.pay })
        : t("posterSpecial");
  const subline =
    offer.kind === "flat" ? t("posterSubOff") : offer.kind === "pay" ? t("posterSubPay") : t("posterSubSpecial");
  const shown = exams.slice(0, MAX_EXAMS).map((e) => e.shortName);
  const more = exams.length - shown.length;
  const fontFamily = fonts ? '"Noto Sans", "Noto Sans Devanagari"' : undefined;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: WHITE, fontFamily }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "36px 60px",
            color: WHITE,
            background: `linear-gradient(155deg, ${BRAND} 0%, ${BRAND_DARK} 100%)`,
          }}
        >
          <MainAppLogo width={282} height={72} iconColor={WHITE} clearColor={WHITE} cutoffColor={WHITE} barColor={WHITE} />

          {name && (
            <div
              style={{
                marginTop: 18,
                fontSize: 30,
                fontWeight: 700,
                padding: "6px 24px",
                borderRadius: 999,
                background: YELLOW,
                color: YELLOW_TEXT,
              }}
            >
              {t("posterInvited", { name })}
            </div>
          )}

          <div style={{ marginTop: 18, fontSize: offer.kind === "special" ? 96 : 112, fontWeight: 800, lineHeight: 1.1, letterSpacing: -2 }}>
            {headline}
          </div>
          <div style={{ marginTop: 10, fontSize: 36, fontWeight: 400, color: "rgba(255,255,255,0.92)" }}>{subline}</div>

          {shown.length > 0 && (
            <div style={{ marginTop: 28, display: "flex", gap: 14 }}>
              {shown.map((e) => (
                <div
                  key={e}
                  style={{ fontSize: 26, fontWeight: 700, padding: "6px 20px", borderRadius: 999, background: "rgba(255,255,255,0.16)" }}
                >
                  {e}
                </div>
              ))}
              {more > 0 && (
                <div style={{ fontSize: 26, fontWeight: 700, padding: "6px 20px", borderRadius: 999, background: "rgba(255,255,255,0.16)" }}>
                  {t("posterMore", { count: more })}
                </div>
              )}
            </div>
          )}
        </div>

        <div
          style={{
            height: 84,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 60px",
            fontSize: 30,
            fontWeight: 700,
            color: GRAY_TEXT,
            background: WHITE,
          }}
        >
          <span>{name ? t("posterInvitedBy", { name }) : t("posterJoin")}</span>
          <span style={{ color: BRAND }}>{linkText}</span>
        </div>
      </div>
    ),
    { ...size, ...(fonts ? { fonts } : {}) },
  );
}
