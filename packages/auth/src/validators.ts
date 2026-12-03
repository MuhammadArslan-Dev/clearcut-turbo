import { INDIAN_MOBILE_REGEX } from "@clearcut/validation/common/phone-regex";

export { INDIAN_MOBILE_REGEX };
export const INDIAN_MOBILE_FIRST_DIGIT_REGEX = /^[6-9]$/;

/**
 * A run of this many identical digits in a row marks a number as fake
 * (9000000000, 9999999990, 6000000001). Eight, not fewer: a run of 8 leaves
 * only 2 free digits, which no real SIM series uses, while "VIP" numbers
 * with 6-7 zeros in a row (98100 00000) are sold and used. A missed fake
 * costs one SMS that nobody can verify; a wrongly rejected real number is
 * a lost signup with no way past the form (phase 152).
 */
export const FAKE_RUN_LENGTH = 8;

/**
 * Detects clearly fake mobile numbers on a full 10-digit string, used by
 * /start and the shared login modal (login-screen.tsx). The OTP is the real
 * check; this only stops obvious keyboard-mash numbers before an SMS is sent.
 *
 * Fake when ANY of these holds:
 *  1. All identical digits              e.g. 9999999999
 *  2. A run of 8+ identical digits      e.g. 9000000000, 7777777771
 *  3. Straight ascending sequence       e.g. 6789012345 (steps of +1, mod 10)
 *  4. Straight descending sequence      e.g. 9876543210 (steps of -1, mod 10)
 *  5. Two digits alternating throughout e.g. 9898989898
 *
 * Phase 152: the old rule also rejected ANY number with one digit 5+ times
 * anywhere (or 4+ zeros after the first digit plus another pattern). About
 * 1.5% of random real numbers and many "fancy" ones (9810009000,
 * 9999012345) were blocked with no way past; Clarity showed a user retry
 * four times and leave.
 */
export function isFakeMobileNumber(value: string): boolean {
  if (value.length !== 10) return false;

  const digits = value.split("").map(Number);

  const allIdentical = digits.every((d) => d === digits[0]);
  if (allIdentical) return true;

  let run = 1;
  for (let i = 1; i < digits.length; i++) {
    run = digits[i] === digits[i - 1] ? run + 1 : 1;
    if (run >= FAKE_RUN_LENGTH) return true;
  }

  let ascending = true;
  for (let i = 1; i < digits.length; i++) {
    if ((digits[i - 1] + 1) % 10 !== digits[i]) {
      ascending = false;
      break;
    }
  }

  let descending = true;
  for (let i = 1; i < digits.length; i++) {
    if ((digits[i - 1] + 9) % 10 !== digits[i]) {
      descending = false;
      break;
    }
  }

  let alternatingPairs = digits[0] !== digits[1];
  if (alternatingPairs) {
    for (let i = 2; i < digits.length; i++) {
      if (digits[i] !== digits[i - 2]) {
        alternatingPairs = false;
        break;
      }
    }
  }

  return ascending || descending || alternatingPairs;
}

/**
 * Cleans what a student types or pastes into a 10-digit mobile field
 * (CC-84): keeps digits only, drops leading zeros ("09876…", "0091…") and a
 * "+91"/"91" country code when the number is longer than 10 digits, then
 * keeps the first 10 digits. "+91 98765 43210" → "9876543210".
 *
 * "91" is only dropped beyond 10 digits: "9198765432" is itself a valid
 * 10-digit mobile number. The field must not also carry an HTML maxLength,
 * or the browser cuts a paste to its first 10 characters before this runs.
 */
export function normalizeIndianMobileInput(value: string): string {
  let digits = value.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2);
  return digits.slice(0, 10);
}

/**
 * Why a phone number cannot be submitted, as a fixed analytics vocabulary (`validation_error` on
 * `Authentication Form Interacted`), or null when it is a valid, real-looking 10-digit Indian mobile number.
 * Same rules and order as the login screens' validatePhone / handleLogin. Expects the normalized digits
 * (normalizeIndianMobileInput), so "too long" cannot happen.
 */
export type PhoneValidationError =
  | "empty"
  | "invalid_prefix"
  | "country_code"
  | "too_short"
  | "fake_number"
  | "invalid";

export function getPhoneValidationError(digits: string): PhoneValidationError | null {
  if (!digits.length) return "empty";
  if (!INDIAN_MOBILE_FIRST_DIGIT_REGEX.test(digits[0])) return "invalid_prefix";
  if (digits.length < 10 && digits.startsWith("91") && (digits.length === 2 || /^[6-9]$/.test(digits[2]))) {
    return "country_code";
  }
  if (digits.length < 10) return "too_short";
  if (!INDIAN_MOBILE_REGEX.test(digits)) return "invalid";
  if (isFakeMobileNumber(digits)) return "fake_number";
  return null;
}
