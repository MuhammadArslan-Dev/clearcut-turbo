"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import Text from "@clearcut/ui/text";
import Button from "@clearcut/ui/button";
import MainInput from "@clearcut/ui/main-input";
import { AnimatePresence, motion } from "framer-motion";

import WhatsappIcon from "../icons/whatsapp-icon";
import FireIcon from "../icons/fire-icon";
import { setToken } from "../token";
import {
  buildPostVerifyRedirectUrl,
  createLeadId,
  getCurrentLocale,
  runBeforeRedirect,
  type BeforeRedirectHook,
} from "../redirect";
import { safeGetItem, safeRemoveItem, safeSetItem } from "@clearcut/utils/safe-storage";
import { identifyClarityUser } from "@clearcut/analytics/clarity";
import {
  INDIAN_MOBILE_REGEX as PHONE_REGEX,
  INDIAN_MOBILE_FIRST_DIGIT_REGEX as FIRST_DIGIT_REGEX,
  normalizeIndianMobileInput,
} from "../validators";
import type { AuthApi } from "../api";
import {
  getAuthFailureReason,
  trackAuthFailure,
  trackAuthSuccess,
  trackVerificationFailed,
  trackVerificationResent,
  trackVerificationSent,
} from "../verification-events";

const OTP_LENGTH = 4;
// Same key/behavior as apps/landing's StartAuthForm — persists the pending
// (unverified) signup's user_id across a page refresh mid-flow so a
// resubmit updates that row instead of AuthController::login creating a
// duplicate. Read directly (not via useAuthStore) since this widget
// deliberately keeps its own independent local state (see file header).
const PENDING_USER_ID_KEY = "pending_user_id";

export type InlineAuthFlowSubmitButton = React.ComponentType<{
  showIcon?: boolean;
  fullWidth?: boolean;
  text?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
}>;

function DefaultSubmitButton({
  text,
  disabled,
  loading,
  fullWidth,
  onClick,
}: {
  showIcon?: boolean;
  fullWidth?: boolean;
  text?: string;
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
}) {
  return (
    <Button fullWidth={fullWidth} disabled={disabled} loading={loading} onClick={onClick}>
      {text}
    </Button>
  );
}

export interface CreateInlineAuthFlowOptions {
  authApi: AuthApi;
  redirectBaseUrl: string;
  onEvent?: (name: string, properties?: Record<string, unknown>) => void;
  onIdentify?: (userId: string) => void;
  /** See AuthScreenDeps.beforeRedirect. Omitted = redirect immediately, as before. */
  beforeRedirect?: BeforeRedirectHook;
}

/**
 * Reusable "collect phone number, verify via OTP, create course enrollment,
 * redirect" widget — extracted from the auth-specific portion of
 * apps/landing's former onboarding result-step.tsx. The surrounding
 * quiz-score display (ScoreCircle, quiz messaging) is NOT part of this —
 * that's onboarding-quiz domain logic, not authentication, so it stays in
 * the app and composes this widget instead.
 *
 * Note the original file never used the shared useAuthStore/useAuthModal —
 * it had its own fully independent local state — so this widget is
 * self-contained and doesn't participate in the modal login flow's state
 * at all, matching original behavior.
 */
export function createInlineAuthFlow({
  authApi,
  redirectBaseUrl,
  onEvent,
  onIdentify,
  beforeRedirect,
}: CreateInlineAuthFlowOptions) {
  function InlineAuthFlow({
    courseName,
    SubmitButton = DefaultSubmitButton,
  }: {
    courseName?: string;
    SubmitButton?: InlineAuthFlowSubmitButton;
  }) {
    const [phone, setPhone] = useState("");
    // safe-storage: blocked storage (in-app browsers) reads as "" instead of
    // throwing during render; the id then lives in this state only.
    const [userId, setUserId] = useState(() => safeGetItem(PENDING_USER_ID_KEY) ?? "");
    const [isNewUser, setIsNewUser] = useState(false);
    const [otp, setOtp] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [isValidPhone, setIsValidPhone] = useState(false);
    const [autoSubmitted, setAutoSubmitted] = useState(false);
    const [disabled, setDisabled] = useState(true);
    const [loading, setLoading] = useState(false);
    const [step, setStep] = useState<"input" | "otp">("input");
    const [timer, setTimer] = useState(30);
    const [canResend, setCanResend] = useState(false);
    const isVerifyingRef = useRef(false);
    const otpInputRef = useRef<HTMLInputElement | null>(null);
    // Remounts the OTP input after a failed verify — see otp-screen.tsx.
    const [otpFieldKey, setOtpFieldKey] = useState(0);
    useEffect(() => {
      if (otpFieldKey) otpInputRef.current?.focus();
    }, [otpFieldKey]);
    // Successful resends for the current login flow — see verification-events.ts.
    const resendCountRef = useRef(0);

    useEffect(() => {
      onEvent?.("Authentication Options Viewed", {
        initial_intent: "login",
        options_available: "phone",
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const validatePhone = (value: string) => {
      const cleaned = normalizeIndianMobileInput(value);
      setPhone(cleaned);
      setAutoSubmitted(false);
      if (!cleaned.length) { setError(""); setSuccess(""); setIsValidPhone(false); return; }
      if (cleaned.length === 1 && !FIRST_DIGIT_REGEX.test(cleaned)) { setError("Indian number must start with 6, 7, 8, or 9"); setIsValidPhone(false); return; }
      if (cleaned.length < 10) { setError("Enter valid 10-digit mobile number"); setIsValidPhone(false); return; }
      if (cleaned.length > 10) { setError("Mobile number cannot exceed 10 digits"); setIsValidPhone(false); return; }
      if (PHONE_REGEX.test(cleaned)) { setSuccess("Valid Indian mobile number"); setError(""); setIsValidPhone(true); return; }
      setError("Invalid mobile number");
      setIsValidPhone(false);
    };

    useEffect(() => {
      if (isValidPhone && phone.length === 10 && !autoSubmitted) {
        setAutoSubmitted(true);
        setTimeout(() => handleLogin(), 100);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isValidPhone, phone]);

    // `isResend` only changes which analytics event is sent — the request and
    // the UI flow are identical for a first send and a resend.
    const handleLogin = async (phoneValue?: string, isResend = false) => {
      const number = phoneValue ?? phone;
      // The button now submits too (CC-84; it used to be a no-op, so only
      // the 10-digit auto-submit ever sent an OTP): say why when it can't.
      if (!PHONE_REGEX.test(number)) {
        setError(number ? error || "Enter valid phone number" : "Enter your 10-digit mobile number");
        setSuccess("");
        return;
      }
      setError(""); setSuccess(""); setLoading(true); setDisabled(false);
      try {
        // Sends back the previous attempt's user_id, when there is one, so
        // the backend can correct that pending (unverified) row's phone
        // instead of leaving it behind as an orphan and inserting a new one.
        const res = await authApi.loginUser({
          phone: number,
          user_id: userId || undefined,
        });
        const { message, status } = res?.data;
        setIsNewUser(res?.data?.data?.is_new_user || false);
        // The backend only echoes `user_id` back for a genuinely new signup
        // — an update to an already-known pending row returns none. Fall
        // back to the id already held instead of blanking it out.
        const nextUserId = res?.data?.data?.user_id || userId;
        setUserId(nextUserId);
        if (nextUserId) {
          safeSetItem(PENDING_USER_ID_KEY, nextUserId);
        }
        if (status !== "success") {
          setLoading(false); setDisabled(true);
          trackVerificationFailed(onEvent, number, "invalid_request", isResend);
          setError(message);
          return;
        }

        // Fire-and-forget — neither result is used to decide what the OTP
        // screen shows (the success message above already came from
        // loginUser), so there's no reason to make the user wait out 2 more
        // sequential round trips before seeing the OTP input. Matches the
        // same fix already applied in login-screen.tsx.
        if (isResend) {
          resendCountRef.current += 1;
          trackVerificationResent(onEvent, number, resendCountRef.current);
          // CC-54: a new OTP is on its way, so the old code must not stay in
          // the field, and the input is remounted (+ refocused) so the
          // keyboard's one-time-code chip offers the NEW SMS, not the old one.
          setOtp("");
          setOtpFieldKey((k) => k + 1);
        } else {
          resendCountRef.current = 0;
          trackVerificationSent(onEvent, number, { source: "onboarding_steps" });
        }
        // Brand-new signup only — same reasoning as login-screen.tsx.
        if (res?.data?.data?.is_new_user && res?.data?.data?.user_id) {
          onIdentify?.(res.data.data.user_id);
        }
        authApi.createCourse({ phone: number, course_name: courseName!.toLowerCase() ?? "htet" }).catch(() => {});

        setSuccess(message); setLoading(false); setDisabled(true);
        setStep("otp"); startTimer();
      } catch (err) {
        // The OTP was not sent (CC-87/D4): say why, and record it.
        const reason = getAuthFailureReason(err);
        trackVerificationFailed(onEvent, number, reason, isResend);
        setLoading(false); setDisabled(true);
        setError(
          reason === "too_many_attempts"
            ? "Too many attempts. Please wait a minute and try again."
            : reason === "network_error" || reason === "timeout"
              ? "No internet connection."
              : "Login failed",
        );
      }
    };

    const startTimer = () => { setTimer(30); setCanResend(false); };

    useEffect(() => {
      if (step !== "otp") return;
      if (timer <= 0) { setCanResend(true); return; }
      const interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
      return () => clearInterval(interval);
    }, [timer, step]);

    const handleResend = async () => { if (!canResend) return; await handleLogin(phone, true); startTimer(); };
    const handleEdit = () => { setStep("input"); setError(""); setSuccess(""); };

    const handleVerify = async (autoOtp?: string) => {
      if (isVerifyingRef.current) return;
      const finalOtp = autoOtp || otp;
      if (!finalOtp || finalOtp.length !== OTP_LENGTH) { setError("Enter valid OTP"); return; }
      isVerifyingRef.current = true;
      setError(""); setLoading(true); setDisabled(false);
      // One Authentication Outcome per attempt (see otp-screen.tsx).
      let outcomeTracked = false;
      try {
        // The language of the page the student is on (CC-89), like every
        // other login screen. It read localStorage "locale", which nothing
        // writes: always "" → `?lang=` empty → English onboarding even for a
        // Hindi or Marathi signup.
        const lang = getCurrentLocale();
        const course = safeGetItem("course");
        const res = await authApi.verifyOtp({ phone, otp: finalOtp });
        const { data, status } = res.data;
        if (status !== "success") throw new Error("Verification failed");
        setToken(data.token);
        if (userId) onIdentify?.(userId);
        trackAuthSuccess(onEvent);
        outcomeTracked = true;
        // Verified now — no longer a "pending" row a future refresh should
        // try to reuse/update.
        safeRemoveItem(PENDING_USER_ID_KEY);
        identifyClarityUser({ userId, phone });
        // See otp-screen.tsx's comment above the same pattern: Lead can only
        // pick up phone/external_id on the app side's first Pixel init(), so
        // it's minted here as a one-time registration-occurrence token and
        // threaded through the redirect instead of fired on this pixel.
        const leadId = isNewUser ? createLeadId() : undefined;
        const redirectUrl = buildPostVerifyRedirectUrl({
          baseUrl: redirectBaseUrl,
          token: data.token,
          hasCourse: data.has_course,
          userType: isNewUser ? "new" : "old",
          lang,
          course,
          leadId,
        });
        setLoading(true); setDisabled(false);
        // Optional app hook (landing: send the queued Authentication Outcome
        // first), bounded and never rejecting; awaited inside the try so
        // isVerifyingRef blocks a second verify meanwhile. No hook = as before.
        if (beforeRedirect) await runBeforeRedirect(beforeRedirect);
        window.location.replace(redirectUrl);
      } catch (err) {
        const reason = getAuthFailureReason(err);
        if (!outcomeTracked) trackAuthFailure(onEvent, reason);
        console.error(err);
        // Was "Invalid OTP" for every failure, network and server included (CC-87).
        if (reason === "incorrect_otp" || reason === "otp_expired") {
          setError(reason === "otp_expired" ? "This OTP has expired. Tap Resend OTP to get a new one." : "Invalid OTP");
          if (reason === "otp_expired") { setTimer(0); setCanResend(true); }
          // Most often the keyboard chip's code from a previous login — clear
          // it and remount the input (see otpFieldKey in otp-screen.tsx).
          setOtp("");
          setOtpFieldKey((k) => k + 1);
        } else if (reason === "too_many_attempts") {
          setError("Too many attempts. Please wait a minute and try again.");
        } else if (reason === "server_error") {
          setError("Server error. Please try again.");
        } else if (reason === "network_error" || reason === "timeout") {
          setError("No internet connection.");
        } else {
          setError("Something went wrong. Please try again.");
        }
        // The finally below used to leave `loading` true after a failure,
        // so the button kept spinning.
        setLoading(false); setDisabled(true);
      } finally {
        isVerifyingRef.current = false;
      }
    };

    // No WebOTP call — see otp-screen.tsx: the keyboard's OTP chip
    // (autoComplete="one-time-code") fills the input instead.

    return (
      <>
        <AnimatePresence mode="wait">
          {step === "input" && (
            <motion.div key="input" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3 }} className="flex flex-col gap-5 px-6">
              <div className="space-y-2">
                <div className="flex gap-3 items-center">
                  <Image src="/images/indian-flage.webp" alt="" width={24} height={24} priority unoptimized />
                  <label htmlFor="inline-phone" className="body-small font-semibold text-gray-500">Mobile or WhatsApp Number</label>
                </div>
                <div className="flex gap-2">
                  <div className="w-full flex items-center gap-2">
                    {/* A label, so tapping "+91" focuses the number field (CC-84). */}
                    <label htmlFor="inline-phone" className="h-[48px] w-[85px] px-4 flex gap-1 items-center justify-center bg-[var(--color-gray-blue)]/12 cursor-text">
                      <WhatsappIcon color="var(--color-text-gray-subtle)" size={24} />
                      <span className="body-large">+91</span>
                    </label>
                    <div className="max-w-[300px] h-[48px]">
                      <MainInput id="inline-phone" autoComplete="tel-national" normalizeValue={normalizeIndianMobileInput} focusOnTap value={phone} placeholder="10 digit number" inputType="phone" error={error} maxLength={10} className="h-full sm:max-w-[300px] sm:min-w-[300px]" inputClassName="body-large !font-semibold text-[var(--color-text-gray-normal)]" onChange={(e) => validatePhone(e.target.value)} />
                    </div>
                  </div>
                </div>
                {(error || success) && <p className={`text-sm ${error ? "text-red-500" : "text-green-500"}`}>{error || success}</p>}
                <Text as="p" variant="body-small" color="gray-muted" className="text-center">
                  <em>Used only for login &amp; exam updates. No spam. OTP will be sent via SMS &amp; WhatsApp.</em>
                </Text>
                <div className="w-full justify-center">
                  <SubmitButton showIcon={false} fullWidth text="Get my selection plan" disabled={loading} loading={loading} onClick={() => handleLogin()} />
                </div>
              </div>
            </motion.div>
          )}

          {step === "otp" && (
            <motion.div key="otp" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3 }} className="flex flex-col gap-5 px-6 items-center text-center">
              <Text variant="heading-medium" weight="semibold">Verify your number</Text>
              <Text as="p" variant="body-small" color="gray-muted">
                OTP sent to <span data-clarity-mask="True">+91 {phone}</span>{" "}
                <span className="text-blue-600 text-sm underline cursor-pointer" onClick={handleEdit}>edit</span>
              </Text>
              <div className="w-[240px]">
                <p className="body-small !font-semibold text-[var(--color-text-gray-subtle)] mb-1">4-digit OTP</p>
                <div className="w-full">
                  <MainInput key={otpFieldKey} name={`otp-${otpFieldKey}`} id={`inline-otp-${otpFieldKey}`} ref={otpInputRef} error={error} showError={false} value={otp} placeholder="4 digit OTP" onChange={(e) => { const val = e.target.value.replace(/\D/g, ""); setOtp(val); if (val.length === OTP_LENGTH) handleVerify(val); }} inputType="phone" maxLength={4} autoComplete="one-time-code" className="w-full" />
                </div>
                {error && <p className={`text-sm w-full text-left max-w-[335px] ${error ? "text-red-600" : "text-green-600"}`}>{error}</p>}
                <Text as="p" variant="body-small" color="gray-muted" className="text-center mt-2">
                  <em>Sent via SMS and WhatsApp</em>
                </Text>
              </div>
              <div className="text-sm">
                {canResend ? (
                  <button onClick={handleResend} className="text-blue-600">Resend OTP</button>
                ) : (
                  <>Resend in {timer}s</>
                )}
              </div>
              <div className="w-full justify-center">
                <SubmitButton showIcon={false} fullWidth text="Continue" disabled={disabled} loading={loading} onClick={() => {}} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col items-center gap-1 px-6">
          <div className="px-3 py-1 text-blue-600 border border-blue-500 rounded-full text-sm font-semibold">3-day FREE Trial</div>
          <div className="flex items-center gap-1 text-sm text-gray-500">
            <FireIcon size={14} />No card or payment required
          </div>
        </div>
        <div className="flex flex-col items-center gap-1 px-6 text-center">
          <div className="flex items-center gap-1 text-sm text-gray-500">
            Trusted by 10,000+ students to clear TET exams across India
          </div>
        </div>
        <div className="flex flex-col items-center gap-1 px-6 text-center">
          <div className="text-sm text-gray-500">
            By Signing Up, I agree to{" "}
            <span className="text-blue-600 underline cursor-pointer">Terms &amp; Conditions</span>
            {" "}and{" "}
            <span className="text-blue-600 underline cursor-pointer">Privacy Policy</span>
          </div>
        </div>
      </>
    );
  }

  return InlineAuthFlow;
}
