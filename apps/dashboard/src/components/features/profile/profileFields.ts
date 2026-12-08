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

/** Keys under `profile.personalDetails.errors` (en text = the old hard-coded messages). */
export type ProfileErrorCode =
  | "nameRequired"
  | "emailRequired"
  | "emailInvalid"
  | "dobFormat"
  | "dobInvalid"
  | "dobPast";

/** Same rules as the old all-fields form, returned as translation keys. */
export function validate(draft: Profile): Partial<Record<keyof Profile, ProfileErrorCode>> {
  const errs: Partial<Record<keyof Profile, ProfileErrorCode>> = {};

  if (!draft.name?.trim()) {
    errs.name = "nameRequired";
  }

  if (!draft.email?.trim()) {
    errs.email = "emailRequired";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
    errs.email = "emailInvalid";
  }

  if (draft.dob) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dob)) {
      errs.dob = "dobFormat";
    } else {
      const parsed = new Date(draft.dob);
      const today  = new Date();
      today.setHours(0, 0, 0, 0);
      if (isNaN(parsed.getTime())) {
        errs.dob = "dobInvalid";
      } else if (parsed >= today) {
        errs.dob = "dobPast";
      }
    }
  }

  return errs;
}
