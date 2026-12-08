import type { ComponentType } from "react";
import { UsersRound } from "lucide-react";
import { CalendarIcon, EmailIcon, PhoneIcon, ProfileIcon } from "@/components/ui/icons";
import type { Mode } from "@/store/modal/useModalStore";

/**
 * Profile > Personal Details: the field list, validation and the per-field
 * edit-sheet modes, shared by the read-only rows (`ProfileCard`) and the
 * edit sheets (`ProfileEditSheets`).
 */

export type Profile = {
  name: string;
  gender: string;
  dob: string;
  email: string;
  phone?: string | number;
};

/**
 * `icon` drives the rows and the sheets' input chips (approved design, client
 * 2026-12-06). Calendar / Email / Phone are exact, Name reuses ProfileIcon, and
 * Gender falls back to lucide (the icon ladder's last step) since no gender
 * glyph exists.
 */
export const FIELD_CONFIG = [
  { key: "name",   placeholder: "John Doe",         icon: ProfileIcon  },
  { key: "gender", placeholder: "Select gender",    icon: UsersRound   },
  { key: "dob",    placeholder: "YYYY-MM-DD",       icon: CalendarIcon },
  { key: "email",  placeholder: "john@example.com", icon: EmailIcon    },
  { key: "phone",  placeholder: "1234567890",       icon: PhoneIcon    },
] as const satisfies readonly {
  key: keyof Profile;
  placeholder: string;
  icon: ComponentType<{ size?: number; color?: string }>;
}[];

/** The five fields the "Profile N% complete" card counts. */
export const COMPLETION_KEYS: readonly (keyof Profile)[] = ["name", "gender", "dob", "email", "phone"];

export const GENDER_OPTIONS = ["male", "female", "other"] as const;

/** Fields that can be edited, each in its own sheet. Phone is locked (used to log in). */
export type EditableField = "name" | "gender" | "dob" | "email";

export const FIELD_MODE = {
  name: "profile-edit-name",
  gender: "profile-edit-gender",
  dob: "profile-edit-dob",
  email: "profile-edit-email",
} as const satisfies Record<EditableField, Mode>;

/** The header "Edit Details" sheet: every field in one form. */
export const ALL_FIELDS_MODE = "profile-edit-all" as const satisfies Mode;

/** Every profile edit sheet; only one is ever open. */
export const EDIT_MODES: readonly Mode[] = [...Object.values(FIELD_MODE), ALL_FIELDS_MODE];

export const isFilled = (v: unknown) => String(v ?? "").trim() !== "";

/** Page language -> Intl locale for dates. */
export const DATE_LOCALES: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };

/** "1995-08-14" -> "14 Aug 1995" in the page language; anything unparseable unchanged. */
export function formatDob(value: string, locale: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return value;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat(DATE_LOCALES[locale] ?? "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export function formatDOBInput(value: string) {
  const digits = value.replace(/\D/g, "");
  const year = digits.slice(0, 4);
  let month = digits.slice(4, 6);
  let day   = digits.slice(6, 8);

  if (month.length === 1 && Number(month) > 1) month = "0" + month;
  if (day.length === 1   && Number(day)   > 3) day   = "0" + day;

  let result = year;
  if (month) result += `-${month}`;
  if (day)   result += `-${day}`;

  return result.slice(0, 10);
}

/* =======================
   Validation — mirrors the backend profile rules (2026-12-08).
   ONE source for every sheet (per-field and all-fields).
======================= */

/** Keys under `profile.personalDetails.errors`. */
export type ProfileErrorCode =
  | "nameEmpty"
  | "nameLength"
  | "nameChars"
  | "emailRequired"
  | "emailInvalid"
  | "dobEmpty"
  | "dobFormat"
  | "dobInvalid"
  | "dobPast"
  | "dobMinAge"
  | "dobRange";

export const NAME_MIN = 2;
export const NAME_MAX = 60;
export const EMAIL_MAX = 255;
export const DOB_MIN_AGE = 18;
export const DOB_MAX_AGE = 100;

/** Starts with a letter; then letters/marks, spaces, dot, apostrophes (' ’), hyphen. */
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'’\-]*$/u;
const LETTER_RE = /\p{L}/gu;
/** URLs pass NAME_RE (letters + dots), so reject a "www." or a common-TLD ending explicitly. */
const NAME_URL_RE = /(^|[\s.])www\.|\.(com|in|net|org|co|io|info|xyz|me|app|site)(?=$|[\s.])/iu;
/**
 * local@domain.tld, at least as strict as the server (`email:rfc,filter`):
 * local part = RFC atext in dot-separated runs (no leading / trailing / double
 * dot, no spaces); domain = labels of a-z 0-9 '-' not starting or ending with
 * '-', then a letters-only TLD of 2+. Tested on the lower-cased value.
 */
const EMAIL_RE =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

/** The value as it is compared and sent: name trimmed + inner spaces collapsed, email trimmed + lower-case, gender lower-case. */
export function normaliseField(field: keyof Profile, value: unknown): string {
  const s = String(value ?? "");
  if (field === "name") return s.trim().replace(/\s+/g, " ");
  if (field === "email") return s.trim().toLowerCase();
  if (field === "gender") return s.trim().toLowerCase();
  return s.trim();
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Local (not UTC) YYYY-MM-DD, so the date never shifts a day around midnight IST. */
export function localDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** `years` before `from`, local date; 29 Feb falls back to 28 Feb. */
function yearsBefore(from: Date, years: number): string {
  const y = from.getFullYear() - years;
  const m = from.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  return localDateString(new Date(y, m, Math.min(from.getDate(), lastDay)));
}

/** Allowed DOB range for the wheel picker and the validation: age 18–100 (exactly 18 today is allowed), local dates. */
export function dobBounds(now: Date = new Date()) {
  return {
    today: localDateString(now),
    min: yearsBefore(now, DOB_MAX_AGE),
    max: yearsBefore(now, DOB_MIN_AGE),
  };
}

function nameError(raw: string): ProfileErrorCode | undefined {
  const v = normaliseField("name", raw);
  if (!v) return "nameEmpty";
  const len = [...v].length;
  if (len < NAME_MIN || len > NAME_MAX) return "nameLength";
  if (!NAME_RE.test(v) || NAME_URL_RE.test(v)) return "nameChars";
  if ((v.match(LETTER_RE) ?? []).length < NAME_MIN) return "nameLength";
  return undefined;
}

/** The server's own domain rule, verbatim (backend profile validation, 2026-12-08). */
const SERVER_EMAIL_RE = /^[^\s@]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

function emailError(raw: string): ProfileErrorCode | undefined {
  const v = normaliseField("email", raw);
  if (!v) return "emailRequired";
  if (v.length > EMAIL_MAX || !EMAIL_RE.test(v) || !SERVER_EMAIL_RE.test(v)) return "emailInvalid";
  return undefined;
}

function dobError(raw: string, now: Date): ProfileErrorCode | undefined {
  const v = String(raw ?? "").trim();
  if (!v) return "dobEmpty";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return "dobFormat";
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return "dobInvalid";
  const { today, min, max } = dobBounds(now);
  if (v >= today) return "dobPast";
  if (v > max) return "dobMinAge";
  if (v < min) return "dobRange";
  return undefined;
}

/**
 * Same rules as the server. A blank name / email / DOB is an error here: the
 * sheets only check fields the user is editing, and an empty save makes no
 * sense (the server ignores a blank DOB). Gender can only be picked from
 * GENDER_OPTIONS. Phone is locked and never validated.
 */
export function validate(draft: Profile, now: Date = new Date()): Partial<Record<keyof Profile, ProfileErrorCode>> {
  const errs: Partial<Record<keyof Profile, ProfileErrorCode>> = {};
  const name = nameError(draft.name);
  if (name) errs.name = name;
  const email = emailError(draft.email);
  if (email) errs.email = email;
  const dob = dobError(draft.dob, now);
  if (dob) errs.dob = dob;
  return errs;
}
