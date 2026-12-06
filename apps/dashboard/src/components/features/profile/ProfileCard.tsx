import React, { ComponentType, memo, useEffect, useMemo, useRef, useState } from "react";
import { useQueryParams } from "@/hooks/useQueryParams/useQueryParam";
import { Input } from "@clearcut/ui/input";
import Skeleton from "@clearcut/ui/skeleton";
import { PencilLineIcon, Check, AlertCircle, UsersRound, Plus, ChevronRight, Loader2 } from "lucide-react";
import { cta } from "@/components/features/referral/cta";
import { CalendarIcon, EmailIcon, LockIcon, PhoneIcon, ProfileIcon, TrashIcon } from "@/components/ui/icons";
import { useLocale, useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics/browser";
import { useModalStore } from "@/store/modal/useModalStore";
import ProgressBar from "@/components/ui/ProgressBar";

/* =======================
   Types
======================= */

export type Profile = {
  name: string;
  gender: string;
  dob: string;
  email: string;
  phone?: string | number;
};

type ProfileCardProps = {
  profile?: Profile;
  loading?: boolean;
  onEdit?: (updatedProfile: Profile) => Promise<void> | void;
  errors?: Partial<Record<keyof Profile, string>>;
  clearErrors?: (field?: keyof Profile) => void;
  serverError?: string | null;
};

/* =======================
   Config
======================= */

/**
 * `icon` drives the read-only rows of the approved design (client 2026-12-06);
 * the edit form ignores it. Icons are the closest existing ones — Calendar /
 * Email / Phone are exact, Name reuses ProfileIcon, and Gender falls back to
 * lucide (the icon ladder's last step) since no gender glyph exists.
 */
const FIELD_CONFIG = [
  { key: "name",   label: "Name",          required: true,  placeholder: "John Doe",         icon: ProfileIcon  },
  { key: "gender", label: "Gender",         required: true,  placeholder: "Select gender",    icon: UsersRound   },
  { key: "dob",    label: "Date of birth",  required: true,  placeholder: "YYYY-MM-DD",       icon: CalendarIcon },
  { key: "email",  label: "Email",          required: true,  placeholder: "john@example.com", icon: EmailIcon    },
  { key: "phone",  label: "Phone",          required: false, placeholder: "1234567890",       icon: PhoneIcon    },
] as const satisfies readonly {
  key: keyof Profile;
  label: string;
  required: boolean;
  placeholder: string;
  icon: ComponentType<{ size?: number; color?: string }>;
}[];

/** The five fields the "Profile N% complete" card counts. */
const COMPLETION_KEYS: readonly (keyof Profile)[] = ["name", "gender", "dob", "email", "phone"];

/* =======================
   Helpers
======================= */

function formatDOBInput(value: string) {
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

function isEqual(a: Profile, b: Profile) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function validate(draft: Profile): Partial<Record<keyof Profile, string>> {
  const errs: Partial<Record<keyof Profile, string>> = {};

  if (!draft.name?.trim()) {
    errs.name = "Name is required.";
  }

  if (!draft.email?.trim()) {
    errs.email = "Email is required.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) {
    errs.email = "Please enter a valid email address.";
  }

  if (draft.dob) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dob)) {
      errs.dob = "Date must be in YYYY-MM-DD format.";
    } else {
      const parsed = new Date(draft.dob);
      const today  = new Date();
      today.setHours(0, 0, 0, 0);
      if (isNaN(parsed.getTime())) {
        errs.dob = "Please enter a valid date.";
      } else if (parsed >= today) {
        errs.dob = "Date of birth must be in the past.";
      }
    }
  }

  return errs;
}

/** "Rohit Kumar" -> "RK"; one word -> its first letter; no name -> "". */
function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => Array.from(w)[0] ?? "")
    .join("")
    .toUpperCase();
}

/** "+919988776655" / "9988776655" -> "+91 99887 76655"; anything else unchanged. */
function formatPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return local.length === 10 ? `+91 ${local.slice(0, 5)} ${local.slice(5)}` : raw;
}

const isFilled = (v: unknown) => String(v ?? "").trim() !== "";

const DATE_LOCALES: Record<string, string> = { en: "en-GB", hi: "hi-IN", mr: "mr-IN" };

/** "1995-08-14" -> "14 Aug 1995" in the page language; anything unparseable unchanged. */
function formatDob(value: string, locale: string) {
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

/* =======================
   Component
======================= */

const GENDER_OPTIONS = ["male", "female", "other"] as const;

function ProfileCard({
  profile,
  loading = false,
  onEdit,
  errors,
  clearErrors,
  serverError,
}: ProfileCardProps) {
  /* Edit mode lives in the URL (?edit=all|name|gender|dob|email), so the phone /
     browser back button closes the form instead of leaving the page. */
  const { get: getParam, set: setParams } = useQueryParams();
  const editParam = getParam("edit");
  const isEditing = Boolean(editParam);
  /** This page pushed the ?edit= entry, so closing can go back to it. */
  const pushedEditRef = useRef(false);
  const [isSaving,    setIsSaving]    = useState(false);
  const [draft,       setDraft]       = useState<Profile | null>(profile ?? null);
  const [localErrors, setLocalErrors] = useState<Partial<Record<keyof Profile, string>>>({});
  /** Field the edit form should focus when it opens from a row's Add / Edit. */
  const focusField: keyof Profile | null =
    editParam && editParam !== "all" && FIELD_CONFIG.some((f) => f.key === editParam)
      ? (editParam as keyof Profile)
      : null;
  const { open } = useModalStore();
  const profileT = useTranslations("profile");
  const t        = useTranslations();
  const locale   = useLocale();

  /* Sync profile → draft only when NOT editing */
  useEffect(() => {
    if (profile) setDraft(profile);
  }, [profile]);

  const isDirty = useMemo(() => {
    if (!profile || !draft) return false;
    return !isEqual(profile, draft);
  }, [profile, draft]);

  /* Focus the tapped field once the form has rendered. */
  useEffect(() => {
    if (!isEditing || !focusField) return;
    const el = document
      .getElementById(`pd-field-${focusField}`)
      ?.querySelector<HTMLElement>("input:not([readonly]), button");
    el?.focus();
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [isEditing, focusField]);

  /* Leaving the form (back, or a refresh straight into ?edit=) drops unsaved input. */
  useEffect(() => {
    if (!isEditing && profile) {
      setDraft(profile);
      setLocalErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing]);

  const closeEdit = () => {
    if (pushedEditRef.current) {
      pushedEditRef.current = false;
      window.history.back();
    } else {
      setParams({ edit: null }, { replace: true });
    }
  };

  if (loading) return <ProfileCardSkeleton />;
  if (!draft)  return null;

  /* Header, completion and rows show the SAVED profile, not the draft. */
  const saved = profile ?? draft;

  /* Merged errors: server-side field errors take precedence over local ones */
  const mergedErrors: Partial<Record<keyof Profile, string>> = {
    ...localErrors,
    ...errors,
  };

  const genderLabel = (value: string) => {
    const v = value.toLowerCase();
    return (GENDER_OPTIONS as readonly string[]).includes(v)
      ? profileT(`personalDetails.genderValue.${v}`)
      : value.charAt(0).toUpperCase() + value.slice(1);
  };

  const missing = COMPLETION_KEYS.filter((k) => !isFilled(saved[k]));
  const percent = Math.round(((COMPLETION_KEYS.length - missing.length) / COMPLETION_KEYS.length) * 100);
  const missingText = new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(
    missing.map((k) => profileT(`personalDetails.missing.${k}`)),
  );

  const name = String(saved.name ?? "").trim();
  const initials = initialsOf(name);
  const phone = isFilled(saved.phone) ? formatPhone(String(saved.phone)) : "";

  const handleChange = (key: keyof Profile, value: string) => {
    let formattedValue = value;
    if (key === "dob") formattedValue = formatDOBInput(value);

    setDraft((prev) => (prev ? { ...prev, [key]: formattedValue } : prev));

    // clear both local and server errors for this field
    setLocalErrors((prev) => { const n = { ...prev }; delete n[key]; return n; });
    clearErrors?.(key);
  };

  // Joy's Select passed (event, value); the shared Select passes the value only.
  // The null guard is kept because the shared Select's contract still allows an
  // empty string for "no selection", and clearing must not write `null` into the
  // draft. Behaviour is otherwise unchanged.
  const handleGenderChange = (value: string | null) => {
    if (value === null) return;
    setDraft((prev) => (prev ? { ...prev, gender: value } : prev));
    setLocalErrors((prev) => { const n = { ...prev }; delete n.gender; return n; });
    clearErrors?.("gender");
  };

  const handleSave = async () => {
    if (!draft || !profile || !onEdit) return;
    if (!isDirty) {
      closeEdit();
      return;
    }

    // Client-side validation first
    const validationErrors = validate(draft);
    if (Object.keys(validationErrors).length > 0) {
      setLocalErrors(validationErrors);
      return;
    }

    try {
      setIsSaving(true);
      await onEdit(draft);
      setLocalErrors({});
      closeEdit();
      await trackEvent("Profile Updated", {
        updated_fields: Object.keys(draft).filter(
          (k) => (draft as Record<string, unknown>)[k] !== (profile as Record<string, unknown>)[k],
        ),
      });
    } catch {
      // Errors are surfaced via `errors` / `serverError` props from ProfileWrap.
      // Stay in edit mode so the user can fix and retry.
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setDraft(profile ?? null);
    setLocalErrors({});
    clearErrors?.();
    closeEdit();
  };

  /** Same edit form as before; a row's Add / Edit also focuses its field. */
  const startEdit = (field?: keyof Profile) => {
    void trackEvent("Profile Edit Started", { section_edited: "personal_details" });
    pushedEditRef.current = true;
    setParams({ edit: field ?? "all" }, { replace: false });
  };

  const editDetailsButton = (className: string) => (
    <button
      type="button"
      onClick={() => startEdit()}
      className={`items-center gap-1.5 rounded-full bg-white px-3.5 min-h-9 body-small !font-bold text-brand shadow-sm active:bg-[var(--color-primary-bg-soft)] ${className}`}
    >
      <PencilLineIcon size={15} aria-hidden="true" />
      {t("actions.editDetails")}
    </button>
  );

  return (
    <div className="w-full pb-6">
      {!isEditing && (
        <>
      {/* ===== Identity header: deep blue, edge to edge under the phone app bar ===== */}
      <section
        className={`relative -mx-3 overflow-hidden bg-[var(--color-brand-dark)] px-4 pt-4 text-white md:mx-0 md:rounded-2xl md:px-6 md:py-5 ${
          !isEditing && percent < 100 ? "pb-12" : "pb-5"
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_80%_30%,var(--color-brand)_0%,transparent_55%)] opacity-70 [mask-image:linear-gradient(to_bottom,transparent,black_72px)] md:[mask-image:none]"
        />
        <div className="relative flex items-center gap-4">
          <span
            className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-white text-[var(--color-brand-dark)] md:h-20 md:w-20"
            aria-hidden="true"
          >
            {initials ? (
              <span className="heading-xlarge !font-extrabold">{initials}</span>
            ) : (
              <ProfileIcon size={40} variant="person" color="var(--color-brand-dark)" />
            )}
          </span>

          <div className="min-w-0 flex-1">
            <p className="heading-large !font-bold truncate text-white">
              {name || profileT("personalDetails.notAdded")}
            </p>
            {phone && (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="body-medium !font-semibold text-white/90">{phone}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success)] px-2 py-0.5 body-xsmall !font-bold text-white">
                  <Check size={12} strokeWidth={3} aria-hidden="true" />
                  {profileT("personalDetails.verified")}
                </span>
              </p>
            )}
            {!isEditing && editDetailsButton("mt-2.5 inline-flex md:hidden")}
          </div>

          {!isEditing && editDetailsButton("hidden md:inline-flex")}
        </div>
      </section>
        </>
      )}

      {/* ===== Completion: overlaps the header bottom on phones ===== */}
      {!isEditing && percent < 100 && (
        <div className="relative -mt-8 rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-4 shadow-sm md:mt-3 md:shadow-none">
          <p className="heading-medium !font-bold text-surface-gray-normal">
            {profileT.rich("personalDetails.completeTitle", {
              percent,
              g: (chunks) => <span className="text-[var(--color-success)]">{chunks}</span>,
            })}
          </p>
          <div className="mt-2">
            <ProgressBar
              completed={COMPLETION_KEYS.length - missing.length}
              total={COMPLETION_KEYS.length}
              height={8}
              color="var(--color-success)"
              backgroundColor="var(--color-background-gray-subtle)"
              showLabel={false}
            />
          </div>
          <p className="mt-2 body-small text-surface-gray-muted">
            {profileT("personalDetails.missingLine", { fields: missingText })}
          </p>
        </div>
      )}

      {/* Edit form intro (the phone app bar says "Edit details"). */}
      {isEditing && (
        <p className="pt-4 body-small text-surface-gray-muted md:pt-0">{profileT("personalDetails.editIntro")}</p>
      )}

      {/* ===== Basic information ===== */}
      {!isEditing && (
      <div className="mt-5">
        <span className="inline-flex items-center rounded-full bg-[var(--color-highlight-yellow-bg)] px-3 py-1 body-small !font-bold uppercase tracking-wide text-[var(--color-highlight-yellow-text)]">
          {profileT("personalDetails.basicInfo")}
        </span>
        <p className="mt-1.5 body-small text-surface-gray-muted">
          {profileT("personalDetails.basicInfoSubtitle")}
        </p>
      </div>
      )}

      {!isEditing ? (
        <ul className="mt-3 divide-y divide-[var(--border-gray-subtle)] rounded-2xl border border-[var(--border-gray-subtle)] bg-white">
          {FIELD_CONFIG.map(({ key, icon: Icon }) => {
            const value = String(saved[key] ?? "").trim();
            const shown = !value
              ? ""
              : key === "gender"
                ? genderLabel(value)
                : key === "phone"
                  ? phone
                  : key === "dob"
                    ? formatDob(value, locale)
                    : value;

            return (
              <li key={key} className="flex items-center gap-3 px-4 py-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-bg-soft)]">
                  <Icon size={20} color="var(--color-brand)" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="body-xsmall !font-semibold block uppercase tracking-wide text-surface-gray-muted">
                    {profileT(`personalDetails.${key}`)}
                  </span>
                  {shown ? (
                    <span className="body-large !font-bold block truncate text-surface-gray-normal" title={shown}>
                      {shown}
                    </span>
                  ) : (
                    <span className="body-medium block italic text-surface-gray-muted">
                      {profileT("personalDetails.notAdded")}
                    </span>
                  )}
                  {key === "phone" && (
                    <span className="mt-0.5 flex items-center gap-1 body-xsmall text-surface-gray-muted">
                      <LockIcon size={12} variant="outline" color="var(--color-surface-gray-muted)" />
                      {profileT("personalDetails.usedToLogin")}
                    </span>
                  )}
                </span>

                {key !== "phone" &&
                  (value ? (
                    <button
                      type="button"
                      onClick={() => startEdit(key)}
                      className="shrink-0 rounded-full px-3 min-h-9 body-small !font-bold text-brand hover:bg-[var(--color-primary-bg-soft)]"
                    >
                      {profileT("personalDetails.edit")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEdit(key)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-brand bg-white px-3 min-h-8 body-small !font-bold text-brand hover:bg-[var(--color-primary-bg-soft)]"
                    >
                      <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                      {profileT("personalDetails.add")}
                    </button>
                  ))}
              </li>
            );
          })}
        </ul>
      ) : (
        /* Edit form (approved design, client 2026-12-06): big inputs with an icon
           chip, gender as three pills, native date picker, locked phone, sticky
           Save on phones. Same draft / validation / save path as before. */
        /* Phone: the column fills the screen so Save sits at the very bottom even
           when the form is short (client 2026-12-06). */
        <div className="mt-3 flex min-h-[calc(100dvh-7.5rem)] flex-col md:min-h-0">
          <div className="mb-4 rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-4 md:mb-0 md:p-5">
            {serverError && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[var(--color-danger-bg-soft)] px-4 py-3 body-small text-[var(--color-danger)]">
                <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <div className="flex flex-col gap-5">
              {FIELD_CONFIG.map(({ key, placeholder, icon: Icon }) => {
                const value = String(draft[key] ?? "");
                const error = mergedErrors[key];
                const labelId = `pd-label-${key}`;
                const errorId = `pd-error-${key}`;

                return (
                  <div key={key} id={`pd-field-${key}`}>
                    <p id={labelId} className="mb-1.5 body-medium !font-bold text-surface-gray-normal">
                      {profileT(`personalDetails.${key}`)}
                    </p>

                    {key === "gender" ? (
                      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-3 gap-2">
                        {GENDER_OPTIONS.map((opt) => {
                          const on = draft.gender?.toLowerCase() === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              onClick={() => handleGenderChange(opt)}
                              className={`inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border-[1.5px] px-2 body-medium !font-bold transition-colors ${
                                on
                                  ? "border-brand bg-brand text-white"
                                  : error
                                    ? "border-[var(--color-danger)] bg-white text-surface-gray-normal"
                                    : "border-[var(--border-gray-subtle)] bg-white text-surface-gray-normal hover:border-brand"
                              }`}
                            >
                              {on && <Check size={16} strokeWidth={3} aria-hidden="true" />}
                              {genderLabel(opt)}
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="relative">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 left-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-[var(--color-primary-bg-soft)]"
                        >
                          <Icon size={17} color="var(--color-brand)" />
                        </span>
                        <Input
                          readOnly={key === "phone"}
                          type={key === "dob" ? "date" : key === "email" ? "email" : "text"}
                          inputMode={key === "email" ? "email" : undefined}
                          autoComplete={key === "name" ? "name" : key === "email" ? "email" : key === "dob" ? "bday" : undefined}
                          max={key === "dob" ? new Date().toISOString().slice(0, 10) : undefined}
                          value={key === "phone" ? phone || value : value}
                          placeholder={key === "dob" ? undefined : placeholder}
                          aria-labelledby={labelId}
                          aria-invalid={Boolean(error) || undefined}
                          aria-describedby={error ? errorId : undefined}
                          onChange={(e) => handleChange(key, e.target.value)}
                          className={`!h-12 !rounded-xl !pl-12 !text-base !font-semibold text-surface-gray-normal ${
                            key === "phone"
                              ? "!border-transparent !bg-[var(--background-gray-subtle)] !pr-10 text-surface-gray-muted"
                              : "!border-[var(--border-gray-subtle)] bg-white focus-visible:!border-brand focus-visible:!ring-[var(--color-primary-bg-soft)]"
                          }`}
                        />
                        {key === "phone" && (
                          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
                            <LockIcon size={16} variant="outline" color="var(--color-surface-gray-muted)" />
                          </span>
                        )}
                      </div>
                    )}

                    {key === "phone" && (
                      <p className="mt-1.5 body-xsmall text-surface-gray-muted">{profileT("personalDetails.phoneLocked")}</p>
                    )}
                    {error && (
                      <p id={errorId} role="alert" className="mt-1.5 flex items-center gap-1.5 body-small !font-semibold text-[var(--color-danger)]">
                        <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop: actions at the bottom of the card. */}
            <div className="mt-6 hidden justify-end gap-2 md:flex">
              <button type="button" onClick={handleCancel} disabled={isSaving} className={cta("outline", "lg", false)}>
                {t("actions.cancel")}
              </button>
              <button type="button" onClick={handleSave} disabled={!isDirty || isSaving} className={cta(!isDirty || isSaving ? "disabled" : "brand", "lg", false)}>
                {isSaving ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
                {profileT("personalDetails.saveChanges")}
              </button>
            </div>
          </div>

          {/* Phone: sticky Save / Cancel at the bottom (approved design). */}
          <div className="sticky bottom-0 z-10 -mx-3 -mb-6 mt-auto border-t border-[var(--border-gray-subtle)] bg-white px-4 pt-3 pb-3 md:hidden">
            <button type="button" onClick={handleSave} disabled={!isDirty || isSaving} className={cta(!isDirty || isSaving ? "disabled" : "brand")}>
              {isSaving && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
              {profileT("personalDetails.saveChanges")}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              disabled={isSaving}
              className="mt-1 min-h-11 w-full cursor-pointer rounded-full body-medium !font-bold text-surface-gray-muted hover:bg-[var(--background-gray-subtle)]"
            >
              {t("actions.cancel")}
            </button>
          </div>
        </div>
      )}

      {/* ===== Delete account: the existing two-step sheet ===== */}
      {!isEditing && (
        <button
          type="button"
          onClick={() => open("account-delete")}
          className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-[var(--border-gray-subtle)] bg-white px-4 py-3.5 text-left hover:bg-[var(--color-danger-bg-soft)]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-danger-bg-soft)]">
            <TrashIcon size={20} color="var(--color-danger)" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="body-large !font-bold block text-[var(--color-danger)]">
              {t("actions.deleteAccount")}
            </span>
            <span className="body-small block text-surface-gray-muted">
              {profileT("personalDetails.deleteSubtitle")}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 text-surface-gray-muted" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* =======================
   Skeleton
======================= */

function ProfileCardSkeleton() {
  return (
    <div className="w-full pb-6">
      <div className="-mx-3 flex items-center gap-4 bg-[var(--color-brand-dark)] px-4 pt-4 pb-12 md:mx-0 md:rounded-2xl md:px-6 md:py-5">
        <span className="h-[76px] w-[76px] shrink-0 rounded-full bg-white/20 md:h-20 md:w-20" />
        <span className="flex-1 space-y-2">
          <span className="block h-5 w-2/5 rounded bg-white/20" />
          <span className="block h-4 w-1/2 rounded bg-white/20" />
        </span>
      </div>
      <div className="relative -mt-8 space-y-2 rounded-2xl border border-[var(--border-gray-subtle)] bg-white p-4 md:mt-3">
        <Skeleton variant="rectangular" width={"45%"} height={18} />
        <Skeleton variant="rectangular" width={"100%"} height={8} />
      </div>
      <div className="mt-5 space-y-2">
        <Skeleton variant="rectangular" width={140} height={24} />
      </div>
      <div className="mt-3 divide-y divide-[var(--border-gray-subtle)] rounded-2xl border border-[var(--border-gray-subtle)] bg-white">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <Skeleton variant="rectangular" width={40} height={40} />
            <span className="flex-1 space-y-1.5">
              <Skeleton variant="rectangular" width={"25%"} height={12} />
              <Skeleton variant="rectangular" width={"50%"} height={18} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(ProfileCard);
