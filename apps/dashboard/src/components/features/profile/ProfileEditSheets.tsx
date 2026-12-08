"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { useTranslations } from "next-intl";
import { AlertCircle, Circle, CircleCheck, Loader2, UserRound, UsersRound } from "lucide-react";
import { Input } from "@clearcut/ui/input";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useModalStore } from "@/store/modal/useModalStore";
import { CrossIcon } from "@/components/ui/icons";
import { cta } from "@/components/features/referral/cta";
import { BottomSheet } from "../Sheets/BottomSheet";
import { Modal } from "../Sheets/Modal";
import {
  EDIT_MODES,
  FIELD_CONFIG,
  FIELD_MODE,
  GENDER_OPTIONS,
  formatDOBInput,
  validate,
  type EditableField,
  type Profile,
} from "./profileFields";

/**
 * Profile > Personal Details: one small edit sheet PER FIELD, on the same page
 * (client feedback 2026-12-08 — no separate "Edit details" screen any more).
 * Phone: the existing `BottomSheet`; desktop: the existing `Modal` — same
 * switch as `AccountDeleteSheet`. Which sheet is open lives in the shared
 * modal stack (`profile-edit-<field>` modes), so opening one adds no history
 * entry and no URL param. Saving goes through ProfileWrap's `handleEdit`
 * (throws on failure, so the sheet stays open and shows the error).
 */

type Errors = Partial<Record<keyof Profile, string>>;

type SheetsProps = {
  profile?: Profile;
  onEdit?: (updated: Profile) => Promise<void> | void;
  errors?: Errors;
  serverError?: string | null;
  clearErrors?: (field?: keyof Profile) => void;
};

const FIELDS = Object.keys(FIELD_MODE) as EditableField[];

export default function ProfileEditSheets({ profile, onEdit, errors, serverError, clearErrors }: SheetsProps) {
  const isMobile = useIsMobile();
  const stack = useModalStore((s) => s.stack);
  const closeModal = useModalStore((s) => s.closeModal);
  const active = stack[stack.length - 1];
  const field = FIELDS.find((f) => FIELD_MODE[f] === active) ?? null;

  /* Leaving the page (back button, another tab) must not leave a sheet in the
     stack that would pop up again the next time the page mounts. */
  useEffect(
    () => () => {
      const { closeModal: close } = useModalStore.getState();
      EDIT_MODES.forEach((m) => close(m));
    },
    [],
  );

  /* Phone / browser back closes the open sheet instead of leaving the page (the
     phone back gesture is how people dismiss a sheet). Opening a sheet pushes one
     same-URL history entry; back pops it and we close the sheet. If the sheet is
     closed another way (X, overlay, Save, Esc) we pop our own entry again — only
     when it is still the current one, so a real navigation is never undone. */
  const sheetOpen = field !== null;
  useEffect(() => {
    if (!sheetOpen || typeof window === "undefined") return;
    const MARK = "profileEditSheet";
    window.history.pushState({ ...(window.history.state ?? {}), [MARK]: true }, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      const { closeModal: close } = useModalStore.getState();
      EDIT_MODES.forEach((m) => close(m));
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      if (!popped && window.history.state?.[MARK]) window.history.back();
    };
  }, [sheetOpen]);

  const handleClose = useCallback(() => {
    if (field) closeModal(FIELD_MODE[field]);
    clearErrors?.();
  }, [field, closeModal, clearErrors]);

  const Container = isMobile ? BottomSheet : Modal;

  return (
    <AnimatePresence>
      {field && profile && (
        <Container
          key={FIELD_MODE[field]}
          isOpen
          onClose={handleClose}
          maxWidth={isMobile ? "max-w-full" : "max-w-[440px] mx-4 !rounded-2xl"}
        >
          <FieldSheetBody
            field={field}
            profile={profile}
            onEdit={onEdit}
            errors={errors}
            serverError={serverError}
            clearErrors={clearErrors}
            onClose={handleClose}
            onSaved={() => closeModal(FIELD_MODE[field])}
            isMobile={isMobile}
          />
        </Container>
      )}
    </AnimatePresence>
  );
}

/* =======================
   One field's sheet
======================= */

const TITLE_KEY: Record<EditableField, string> = {
  name: "nameTitle",
  gender: "genderTitle",
  dob: "dobTitle",
  email: "emailTitle",
};

const SUBTITLE_KEY: Partial<Record<EditableField, string>> = {
  name: "nameSubtitle",
  dob: "dobSubtitle",
  email: "emailSubtitle",
};

/** Comparable form of a value: gender ignores case, text ignores outer spaces. */
const norm = (field: EditableField, v: unknown) => {
  const s = String(v ?? "").trim();
  return field === "gender" ? s.toLowerCase() : s;
};

function FieldSheetBody({
  field,
  profile,
  onEdit,
  errors,
  serverError,
  clearErrors,
  onClose,
  onSaved,
  isMobile,
}: SheetsProps & {
  field: EditableField;
  profile: Profile;
  onClose: () => void;
  onSaved: () => void;
  isMobile: boolean;
}) {
  const profileT = useTranslations("profile");
  const t = useTranslations();
  const [value, setValue] = useState(() => String(profile[field] ?? ""));
  const [touched, setTouched] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  /** Set synchronously so a double tap on Save sends ONE request. */
  const savingRef = useRef(false);

  const changed = norm(field, value) !== norm(field, profile[field]);
  const sendValue = field === "name" || field === "email" ? value.trim() : value;
  const localCode = validate({ ...profile, [field]: sendValue })[field];
  const valid = !localCode;

  const serverFieldError = errors?.[field];
  /** A 422 on another field (the whole profile is sent) still has to be visible. */
  const otherFieldError = Object.entries(errors ?? {}).find(([k, v]) => k !== field && v)?.[1];
  const fieldError =
    serverFieldError ?? (touched && localCode ? profileT(`personalDetails.errors.${localCode}`) : undefined);
  const topError = serverError ?? otherFieldError ?? null;

  const onChange = (next: string) => {
    setValue(field === "dob" ? formatDOBInput(next) : next);
    clearErrors?.(field);
  };

  const handleSave = async () => {
    if (savingRef.current || !changed || !onEdit) return;
    if (!valid) {
      setTouched(true);
      return;
    }
    savingRef.current = true;
    setIsSaving(true);
    try {
      await onEdit({ ...profile, [field]: sendValue });
      onSaved();
    } catch {
      // ProfileWrap put the message into `errors` / `serverError`; stay open.
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const titleId = `pd-sheet-title-${field}`;
  const errorId = `pd-sheet-error-${field}`;
  const subtitleKey = SUBTITLE_KEY[field];
  /* Looks disabled until changed and valid; stays tappable when changed but
     invalid, so a tap shows why instead of doing nothing (DEVELOPMENT_RULES 3.1). */
  const saveLooksEnabled = changed && valid && !isSaving;

  return (
    <form
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
      className="flex flex-col bg-white"
    >
      {/* Header: drag-handle look (phone), title, subtitle, close chip. */}
      <div className="px-5 pt-2 md:pt-5">
        {isMobile && (
          <span aria-hidden="true" className="mx-auto mb-3 block h-1 w-10 rounded-full bg-[var(--border-gray-subtle)]" />
        )}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="heading-large !font-bold text-surface-gray-normal">
              {profileT(`personalDetails.sheet.${TITLE_KEY[field]}`)}
            </h2>
            {subtitleKey && (
              <p className="mt-1 body-medium text-surface-gray-muted">
                {profileT(`personalDetails.sheet.${subtitleKey}`)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={profileT("personalDetails.sheet.close")}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--background-gray-subtle)] hover:bg-[var(--color-primary-bg-soft)]"
          >
            <CrossIcon size={20} color="var(--color-surface-gray-normal)" />
          </button>
        </div>
      </div>

      <div className="px-5 pt-4">
        {topError && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[var(--color-danger-bg-soft)] px-4 py-3 body-small text-[var(--color-danger)]">
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{topError}</span>
          </div>
        )}

        {field === "gender" ? (
          <GenderOptions
            value={value}
            labelledBy={titleId}
            hasError={Boolean(fieldError)}
            onSelect={(opt) => onChange(opt)}
            label={(opt) => profileT(`personalDetails.genderValue.${opt}`)}
          />
        ) : (
          <FieldInput
            field={field}
            value={value}
            onChange={onChange}
            onBlur={() => setTouched(true)}
            labelledBy={titleId}
            error={fieldError}
            errorId={errorId}
            autoFocus={!isMobile}
            clearLabel={profileT("personalDetails.sheet.clear")}
          />
        )}

        {fieldError ? (
          <p id={errorId} role="alert" className="mt-1.5 flex items-center gap-1.5 body-small !font-semibold text-[var(--color-danger)]">
            <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
            {fieldError}
          </p>
        ) : (
          field === "name" && (
            <p className="mt-1.5 body-small text-surface-gray-muted">{profileT("personalDetails.sheet.nameHelper")}</p>
          )
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 px-5 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))] md:flex-row md:pb-5">
        {!isMobile && (
          <button type="button" onClick={onClose} disabled={isSaving} className={`${cta("outline")} md:flex-1`}>
            {t("actions.cancel")}
          </button>
        )}
        <button
          type="submit"
          disabled={!changed || isSaving}
          aria-disabled={!saveLooksEnabled || undefined}
          className={`${cta(saveLooksEnabled ? "brand" : "disabled")} disabled:!opacity-100 md:flex-1`}
        >
          {isSaving && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
          {profileT("personalDetails.saveChanges")}
        </button>
      </div>
    </form>
  );
}

/* =======================
   Field UIs
======================= */

function FieldInput({
  field,
  value,
  onChange,
  onBlur,
  labelledBy,
  error,
  errorId,
  autoFocus,
  clearLabel,
}: {
  field: Exclude<EditableField, "gender">;
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  labelledBy: string;
  error?: string;
  errorId: string;
  autoFocus: boolean;
  clearLabel: string;
}) {
  const config = FIELD_CONFIG.find((f) => f.key === field)!;
  const Icon = config.icon;
  const inputRef = useRef<HTMLInputElement>(null);
  const clearable = field !== "dob" && value !== "";

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg bg-[var(--color-primary-bg-soft)]"
      >
        <Icon size={17} color="var(--color-brand)" />
      </span>
      <Input
        ref={inputRef}
        type={field === "dob" ? "date" : field === "email" ? "email" : "text"}
        inputMode={field === "email" ? "email" : undefined}
        autoComplete={field === "name" ? "name" : field === "email" ? "email" : "bday"}
        autoFocus={autoFocus}
        max={field === "dob" ? new Date().toISOString().slice(0, 10) : undefined}
        value={value}
        placeholder={field === "dob" ? undefined : config.placeholder}
        aria-labelledby={labelledBy}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className={`!h-12 !rounded-xl !pl-12 !text-base !font-semibold text-surface-gray-normal ${
          clearable ? "!pr-11" : ""
        } ${
          error
            ? "!border-[var(--color-danger)] !bg-[var(--color-danger-bg-soft)]"
            : "!border-[var(--border-gray-subtle)] bg-white focus-visible:!border-brand focus-visible:!ring-[var(--color-primary-bg-soft)]"
        }`}
      />
      {clearable && (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--background-gray-subtle)]"
        >
          <CrossIcon size={18} color="var(--color-surface-gray-muted)" />
        </button>
      )}
    </div>
  );
}

function GenderOptions({
  value,
  labelledBy,
  hasError,
  onSelect,
  label,
}: {
  value: string;
  labelledBy: string;
  hasError: boolean;
  onSelect: (opt: (typeof GENDER_OPTIONS)[number]) => void;
  label: (opt: (typeof GENDER_OPTIONS)[number]) => string;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-col gap-2.5">
      {GENDER_OPTIONS.map((opt) => {
        const on = value.toLowerCase() === opt;
        const Icon = opt === "other" ? UsersRound : UserRound;
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(opt)}
            className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-4 body-large !font-bold transition-colors ${
              on
                ? "border-brand bg-brand text-white"
                : hasError
                  ? "border-[var(--color-danger)] bg-white text-surface-gray-normal"
                  : "border-[var(--border-gray-subtle)] bg-white text-surface-gray-normal hover:border-brand"
            }`}
          >
            <Icon size={20} aria-hidden="true" className={on ? "text-white" : "text-surface-gray-muted"} />
            <span className="flex-1 text-left">{label(opt)}</span>
            {on ? (
              <CircleCheck size={22} aria-hidden="true" className="text-white" />
            ) : (
              <Circle size={22} aria-hidden="true" className="text-[var(--border-gray-subtle)]" />
            )}
          </button>
        );
      })}
    </div>
  );
}
