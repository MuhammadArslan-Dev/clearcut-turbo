import type { ReactNode } from "react";
import type { AuthApi } from "../api";
import type { BeforeRedirectHook } from "../redirect";
import type { UseAuthStore } from "../store/auth-store";
import type { UseAuthModalStore } from "../store/auth-modal-store";

export interface AuthSuccessResult {
  token: string;
  hasCourse: boolean;
  isNewUser: boolean;
  source: "otp" | "truecaller";
}

/**
 * Optional per-mount overrides for the login modal's marketing copy. Every
 * field is optional and the defaults are the original Dashboard/Landing/Blog
 * copy, so an app that passes nothing renders exactly what it always did.
 */
export interface LoginCopy {
  title?: string;
  /** Pass `null` to hide the subtitle line entirely. */
  subtitle?: string | null;
  submitLabel?: string;
  /** Defaults to true — the "3-day FREE Trial" box. */
  showTrialBanner?: boolean;
  /** Defaults to true — the "Trusted by 10,000+ students" line (mobile). */
  showTrustText?: boolean;
  /** Picture above the title. Defaults to "study" (the signup design); pass
   * "image-lock" for download gates, or `null` for none. */
  illustration?: "study" | "image-lock" | null;
  /** Replaces the trial line with up to two icon chips (e.g. "100% Free
   * Download" / "Secure & Private"). */
  featureChips?: { icon: "gift" | "lock"; label: string }[];
  /** Primary button of the OTP step. Defaults to "Verify OTP". */
  otpSubmitLabel?: string;
  /** Extra content on the phone step, under the "Used only for login" note
   * (tools: the CC-174 "save my photo & signature" consent checkbox). The app
   * owns its state. Omitted = nothing rendered, exactly as before. */
  extraContent?: ReactNode;
}

export interface AuthScreenDeps {
  authApi: AuthApi;
  useAuthStore: UseAuthStore;
  useAuthModal: UseAuthModalStore;
  /** Fires with the same event names/properties the original inline
   * `logAmplitudeEvent` calls used — pass your own analytics function to
   * preserve tracking, or omit for no tracking. */
  onEvent?: (name: string, properties?: Record<string, unknown>) => void;
  /** Associates this browser's Amplitude identity (and the first-touch UTM
   * properties it already carries) with the backend user uuid. Called only
   * for a brand-new signup at OTP-send time and, for everyone, after a
   * successful verify. Omit for no identification. */
  onIdentify?: (userId: string) => void;
  /**
   * When provided, a successful OTP/Truecaller login does NOT redirect to the
   * dashboard/onboarding app: the token is stored, the modal closes, and this
   * callback runs on the current page instead. Omit it (Landing/Blog/Dashboard
   * handoff) to keep the original `window.location.replace(...)` redirect.
   */
  onAuthenticated?: (result: AuthSuccessResult) => void;
  /**
   * Optional runtime gate for `onAuthenticated`, evaluated at the moment a login succeeds. Return false and the
   * original redirect runs even though `onAuthenticated` is set. Lets one app stay on the page for some routes only
   * (landing: the HTET answer key pages) while every other page keeps redirecting. Omit it and `onAuthenticated`
   * always applies, exactly as before (apps/tools).
   */
  shouldStayOnPage?: () => boolean;
  /** Awaited (bounded, never rejects — see redirect.ts runBeforeRedirect) right before the post-login redirect to the
   * dashboard/onboarding app, e.g. to send queued analytics. Not called in `onAuthenticated` mode (no redirect). Omit
   * it to redirect immediately, as before. */
  beforeRedirect?: BeforeRedirectHook;
  /** Prefix for the modal's illustration files (`<base>/images/auth/*.webp`).
   * Empty for apps served from the site root; tools passes its basePath. */
  assetBase?: string;
}
