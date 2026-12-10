"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Check, ChevronDown, Loader2, UserRound, UsersRound } from "lucide-react";
import { Input } from "@clearcut/ui/input";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useModalStore } from "@/store/modal/useModalStore";
import { CalendarIcon, CrossIcon, LockIcon } from "@/components/ui/icons";
import { cta } from "@/components/features/referral/cta";
import { BottomSheet } from "../Sheets/BottomSheet";
import { Modal } from "../Sheets/Modal";
import { formatPhone } from "./identity";
import DobWheelPicker, { defaultDob } from "./DobWheelPicker";
import {
  ALL_FIELDS_MODE,
  EDIT_MODES,
  FIELD_CONFIG,
  FIELD_MODE,
  GENDER_OPTIONS,
  dobBounds,
  formatDOBInput,
  formatDob,
  isFilled,
  normaliseField,
  validate,
  type EditableField,
  type Profile,
} from "./profileFields";

/**
 * Profile > Personal Details edit sheets, on the same page (client feedback
 * 2026-12-08 — no separate "Edit details" screen any more):
 * - one small sheet PER FIELD, opened by a row's Edit / + Add;
 * - one "Edit details" sheet with ALL fields, opened by the header button.
 * Phone: the existing `BottomSheet`; desktop: the existing `Modal` — same
 * switch as `AccountDeleteSheet`. Which sheet is open lives in the shared
 * modal stack (`profile-edit-*` modes; only one at a time). Saving goes
 * through ProfileWrap's `handleEdit` (throws on failure, so the sheet stays
 * open and shows the error).
 */

type Errors = Partial<Record<keyof Profile, string>>;

type SheetsProps = {
  profile?: Profile;
  onEdit?: (updated: Profile) => Promise<void> | void;
  errors?: Errors;
  serverError?: string | null;
  clearErrors?: (field?: keyof Profile) => void;
};

type Sheet = EditableField | "all";

const FIELDS = Object.keys(FIELD_MODE) as EditableField[];

const modeOf = (sheet: Sheet) => (sheet === "all" ? ALL_FIELDS_MODE : FIELD_MODE[sheet]);

export default function ProfileEditSheets({ profile, onEdit, errors, serverError, clearErrors }: SheetsProps) {
  const isMobile = useIsMobile();
  const stack = useModalStore((s) => s.stack);
  const closeModal = useModalStore((s) => s.closeModal);
  const active = stack[stack.length - 1];
  const sheet: Sheet | null =
    active === ALL_FIELDS_MODE ? "all" : (FIELDS.find((f) => FIELD_MODE[f] === active) ?? null);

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
     when it is still the current one, so a real navigation is never undone.
     Keyed on "any profile sheet open" (per-field OR all-fields), so switching
     from one sheet straight to another keeps the single entry instead of
     pushing a second one. */
  const sheetOpen = sheet !== null;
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
    if (sheet) closeModal(modeOf(sheet));
    clearErrors?.();
  }, [sheet, closeModal, clearErrors]);

  const Container = isMobile ? BottomSheet : Modal;
  const shared = { profile: profile!, onEdit, errors, serverError, clearErrors, onClose: handleClose, isMobile };

  return (
    <AnimatePresence>
      {sheet && profile && (
        <Container
          key={modeOf(sheet)}
          isOpen
          onClose={handleClose}
          maxWidth={
            isMobile ? "max-w-full" : `${sheet === "all" ? "max-w-[480px]" : "max-w-[440px]"} mx-4 !rounded-2xl`
          }
        >
          {sheet === "all" ? (
            <AllFieldsSheetBody {...shared} onSaved={() => closeModal(ALL_FIELDS_MODE)} />
          ) : (
            <FieldSheetBody {...shared} field={sheet} onSaved={() => closeModal(FIELD_MODE[sheet])} />
          )}
        </Container>
      )}
    </AnimatePresence>
  );
}

/* =======================
   Shared bits
======================= */

type BodyProps = Omit<SheetsProps, "profile"> & {
  profile: Profile;
  onClose: () => void;
  onSaved: () => void;
  isMobile: boolean;
};

/** Compared AND sent in the normalised form (profileFields: the one source of the rules). */
const norm = (field: EditableField, v: unknown) => normaliseField(field, v);
const toSend = (field: EditableField, v: string) => normaliseField(field, v);

function SheetHeader({
  titleId,
  title,
  subtitle,
  onClose,
  isMobile,
}: {
  titleId: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
  isMobile: boolean;
}) {
  const profileT = useTranslations("profile");
  return (
    <div className="shrink-0 px-5 pt-2 md:pt-5">
      {isMobile && (
        <span aria-hidden="true" className="mx-auto mb-3 block h-1 w-10 rounded-full bg-[var(--border-gray-subtle)]" />
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className="heading-large !font-bold text-surface-gray-normal">
            {title}
          </h2>
          {subtitle && <p className="mt-1 body-medium text-surface-gray-muted">{subtitle}</p>}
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
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-xl bg-[var(--color-danger-bg-soft)] px-4 py-3 body-small text-[var(--color-danger)]">
      <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} role="alert" className="mt-1.5 flex items-center gap-1.5 body-small !font-semibold text-[var(--color-danger)]">
      <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
      {message}
    </p>
  );
}

/**
 * Footer: full-width blue Save (+ outlined Cancel on desktop). Save looks
 * disabled until there is a valid change, but stays tappable when changed and
 * invalid so the tap shows why (DEVELOPMENT_RULES 3.1: no dead submit taps).
 */
function SheetFooter({
  changed,
  valid,
  isSaving,
  onClose,
  isMobile,
  className = "",
}: {
  changed: boolean;
  valid: boolean;
  isSaving: boolean;
  onClose: () => void;
  isMobile: boolean;
  className?: string;
}) {
  const profileT = useTranslations("profile");
  const t = useTranslations();
  const looksEnabled = changed && valid && !isSaving;
  return (
    <div
      className={`flex shrink-0 flex-col gap-2 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:flex-row md:pb-5 ${className}`}
    >
      <button
        type="submit"
        disabled={!changed || isSaving}
        aria-disabled={!looksEnabled || undefined}
        className={`${cta(looksEnabled ? "brand" : "disabled")} disabled:!opacity-100 md:flex-1`}
      >
        {isSaving && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
        {profileT("personalDetails.saveChanges")}
      </button>
      {!isMobile && (
        <button type="button" onClick={onClose} disabled={isSaving} className={`${cta("outline")} md:flex-1`}>
          {t("actions.cancel")}
        </button>
      )}
    </div>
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
}: BodyProps & { field: EditableField }) {
  const profileT = useTranslations("profile");
  const [value, setValue] = useState(() => String(profile[field] ?? ""));
  const [touched, setTouched] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  /** Set synchronously so a double tap on Save sends ONE request. */
  const savingRef = useRef(false);

  const changed = norm(field, value) !== norm(field, profile[field]);
  const sendValue = toSend(field, value);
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
    if (field === "dob") setTouched(true); // the wheel has no blur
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
      <SheetHeader
        titleId={titleId}
        title={profileT(`personalDetails.sheet.${TITLE_KEY[field]}`)}
        subtitle={subtitleKey ? profileT(`personalDetails.sheet.${subtitleKey}`) : undefined}
        onClose={onClose}
        isMobile={isMobile}
      />

      <div className="px-5 pt-4">
        {topError && <ErrorBanner message={topError} />}

        {field === "gender" ? (
          <GenderOptions
            value={value}
            labelledBy={titleId}
            hasError={Boolean(fieldError)}
            onSelect={(opt) => onChange(opt)}
            label={(opt) => profileT(`personalDetails.genderValue.${opt}`)}
          />
        ) : field === "dob" ? (
          <DobField
            value={value}
            savedValue={String(profile.dob ?? "")}
            onChange={onChange}
            labelledBy={titleId}
            error={fieldError}
            errorId={errorId}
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

        {fieldError && field !== "dob" ? (
          <FieldError id={errorId} message={fieldError} />
        ) : (
          field === "name" && (
            <p className="mt-1.5 body-small text-surface-gray-muted">{profileT("personalDetails.sheet.nameHelper")}</p>
          )
        )}
      </div>

      <SheetFooter changed={changed} valid={valid} isSaving={isSaving} onClose={onClose} isMobile={isMobile} className="pt-5" />
    </form>
  );
}

/* =======================
   All fields in one sheet (header "Edit Details")
======================= */

type Draft = Record<EditableField, string>;

function AllFieldsSheetBody({
  profile,
  onEdit,
  errors,
  serverError,
  clearErrors,
  onClose,
  onSaved,
  isMobile,
}: BodyProps) {
  const profileT = useTranslations("profile");
  const [draft, setDraft] = useState<Draft>(() => ({
    name: String(profile.name ?? ""),
    gender: String(profile.gender ?? ""),
    dob: String(profile.dob ?? ""),
    email: String(profile.email ?? ""),
  }));
  const [touched, setTouched] = useState<Partial<Record<EditableField, boolean>>>({});
  /** Date of birth wheel, expanded inline under its row (one wheel, collapsible). */
  const [dobOpen, setDobOpen] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const wheelRef = useRef<HTMLDivElement>(null);

  /* Opening the wheel scrolls the sheet body (not the page) so it is fully visible. */
  useEffect(() => {
    if (!dobOpen) return;
    const body = bodyRef.current;
    const wheel = wheelRef.current;
    if (!body || !wheel) return;
    const gap = wheel.getBoundingClientRect().bottom - body.getBoundingClientRect().bottom;
    if (gap > 0) body.scrollBy({ top: gap + 16, behavior: "smooth" });
  }, [dobOpen]);
  const [submitted, setSubmitted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  /** Set synchronously so a double tap on Save sends ONE request. */
  const savingRef = useRef(false);

  const changedFields = FIELDS.filter((f) => norm(f, draft[f]) !== norm(f, profile[f]));
  const changed = changedFields.length > 0;
  /** Only the changed fields are replaced, so an untouched value is sent exactly as stored. */
  const updates: Partial<Profile> = Object.fromEntries(changedFields.map((f) => [f, toSend(f, draft[f])]));
  const codes = validate({ ...profile, ...updates });
  /* Only fields the user can fix here block the save; an old bad stored value
     in an untouched field is still validated by the server as before. */
  const valid = changedFields.every((f) => !codes[f]);

  const errorFor = (f: EditableField) => {
    if (errors?.[f]) return errors[f];
    const code = codes[f];
    return code && changedFields.includes(f) && (touched[f] || submitted)
      ? profileT(`personalDetails.errors.${code}`)
      : undefined;
  };
  /** 422s on a field this sheet doesn't edit (e.g. phone) go in the banner. */
  const otherFieldError = Object.entries(errors ?? {}).find(
    ([k, v]) => !(FIELDS as string[]).includes(k) && v,
  )?.[1];
  const topError = serverError ?? otherFieldError ?? null;

  const onChange = (f: EditableField, next: string) => {
    setDraft((d) => ({ ...d, [f]: f === "dob" ? formatDOBInput(next) : next }));
    if (f === "dob") blur("dob"); // the wheel has no blur
    clearErrors?.(f);
  };
  const blur = (f: EditableField) => setTouched((t) => (t[f] ? t : { ...t, [f]: true }));

  const handleSave = async () => {
    if (savingRef.current || !changed || !onEdit) return;
    if (!valid) {
      setSubmitted(true);
      return;
    }
    savingRef.current = true;
    setIsSaving(true);
    try {
      await onEdit({ ...profile, ...updates });
      onSaved();
    } catch {
      // ProfileWrap put the message into `errors` / `serverError`; stay open.
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const titleId = "pd-sheet-title-all";
  const labelId = (f: keyof Profile) => `pd-all-label-${f}`;
  const errorId = (f: keyof Profile) => `pd-all-error-${f}`;
  const phone = isFilled(profile.phone) ? formatPhone(String(profile.phone)) : "";

  const label = (f: keyof Profile) => (
    <p id={labelId(f)} className="mb-1.5 body-medium !font-bold text-surface-gray-normal">
      {profileT(`personalDetails.${f}`)}
    </p>
  );

  const textField = (f: "name" | "email") => {
    const err = errorFor(f);
    return (
      <div>
        {label(f)}
        <FieldInput
          field={f}
          value={draft[f]}
          onChange={(v) => onChange(f, v)}
          onBlur={() => blur(f)}
          labelledBy={labelId(f)}
          error={err}
          errorId={errorId(f)}
          autoFocus={false}
          clearLabel={profileT("personalDetails.sheet.clear")}
        />
        {err && <FieldError id={errorId(f)} message={err} />}
      </div>
    );
  };

  const genderError = errorFor("gender");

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
      className="flex max-h-[90dvh] flex-col bg-white"
    >
      <SheetHeader
        titleId={titleId}
        title={profileT("personalDetails.sheet.allTitle")}
        subtitle={profileT("personalDetails.editIntro")}
        onClose={onClose}
        isMobile={isMobile}
      />

      {/* Scrollable body; the footer below stays visible. */}
      <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-5 pt-4 pb-2">
        {topError && <ErrorBanner message={topError} />}

        <div className="flex flex-col gap-4">
          {textField("name")}

          <div>
            {label("gender")}
            <GenderOptions
              layout="row"
              value={draft.gender}
              labelledBy={labelId("gender")}
              hasError={Boolean(genderError)}
              onSelect={(opt) => onChange("gender", opt)}
              label={(opt) => profileT(`personalDetails.genderValue.${opt}`)}
            />
            {genderError && <FieldError id={errorId("gender")} message={genderError} />}
          </div>

          <div>
            {label("dob")}
            <DobField
              collapsible
              expanded={dobOpen}
              onToggle={() => setDobOpen((o) => !o)}
              value={draft.dob}
              savedValue={String(profile.dob ?? "")}
              onChange={(v) => onChange("dob", v)}
              labelledBy={labelId("dob")}
              error={errorFor("dob")}
              errorId={errorId("dob")}
              wheelRef={wheelRef}
            />
          </div>
          {textField("email")}

          <div>
            {label("phone")}
            <FieldInput
              field="phone"
              value={phone || String(profile.phone ?? "")}
              labelledBy={labelId("phone")}
              errorId={errorId("phone")}
              autoFocus={false}
              clearLabel=""
            />
            <p className="mt-1.5 flex items-center gap-1 body-xsmall text-surface-gray-muted">
              <LockIcon size={12} variant="outline" color="var(--color-surface-gray-muted)" />
              {profileT("personalDetails.phoneLocked")}
            </p>
          </div>
        </div>
      </div>

      <SheetFooter
        changed={changed}
        valid={valid}
        isSaving={isSaving}
        onClose={onClose}
        isMobile={isMobile}
        className="border-t border-[var(--border-gray-subtle)] bg-white"
      />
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
  /** "phone" renders the locked, read-only field. (DOB uses DobField.) */
  field: "name" | "email" | "phone";
  value: string;
  onChange?: (v: string) => void;
  onBlur?: () => void;
  labelledBy: string;
  error?: string;
  errorId: string;
  autoFocus: boolean;
  clearLabel: string;
}) {
  const config = FIELD_CONFIG.find((f) => f.key === field)!;
  const Icon = config.icon;
  const inputRef = useRef<HTMLInputElement>(null);
  const locked = field === "phone";
  const clearable = !locked && value !== "";

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 left-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg ${
          locked ? "" : "bg-[var(--color-primary-bg-soft)]"
        }`}
      >
        {locked ? (
          <LockIcon size={17} variant="outline" color="var(--color-surface-gray-muted)" />
        ) : (
          <Icon size={17} color="var(--color-brand)" />
        )}
      </span>
      <Input
        ref={inputRef}
        readOnly={locked}
        type={field === "email" ? "email" : field === "phone" ? "tel" : "text"}
        inputMode={field === "email" ? "email" : undefined}
        autoComplete={field === "name" ? "name" : field === "email" ? "email" : undefined}
        autoFocus={autoFocus}
        value={value}
        placeholder={locked ? undefined : config.placeholder}
        aria-labelledby={labelledBy}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onChange?.(e.target.value)}
        onBlur={onBlur}
        className={`!h-12 !rounded-xl !pl-12 !text-base !font-semibold ${clearable ? "!pr-11" : ""} ${
          locked
            ? "!border-transparent !bg-[var(--background-gray-subtle)] text-surface-gray-muted"
            : error
              ? "!border-[var(--color-danger)] !bg-[var(--color-danger-bg-soft)] text-surface-gray-normal"
              : "!border-[var(--border-gray-subtle)] bg-white text-surface-gray-normal focus-visible:!border-brand focus-visible:!ring-[var(--color-primary-bg-soft)]"
        }`}
      />
      {clearable && (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={() => {
            onChange?.("");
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

/**
 * Date of birth: a date row ("14 Aug 1995", calendar chip, × back to the saved
 * value) above the wheel picker. Not a text input, so the phone keyboard never
 * opens. `collapsible` (all-fields sheet): the row is a button that expands the
 * wheel inline beneath it.
 */
function DobField({
  value,
  savedValue,
  onChange,
  labelledBy,
  error,
  errorId,
  collapsible = false,
  expanded = true,
  onToggle,
  wheelRef,
}: {
  value: string;
  savedValue: string;
  onChange: (v: string) => void;
  labelledBy: string;
  error?: string;
  errorId: string;
  collapsible?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
  wheelRef?: React.Ref<HTMLDivElement>;
}) {
  const profileT = useTranslations("profile");
  const locale = useLocale();
  /* Local dates (not toISOString/UTC), age 18–100 — the same range validate() enforces. */
  const { min, max } = dobBounds();
  const shown = isFilled(value) ? formatDob(value, locale) : "";
  const revertable = value !== savedValue;
  const wheelId = `${errorId}-wheel`;

  const rowClass = `flex h-12 w-full items-center gap-3 rounded-xl border pl-2 text-left ${revertable ? "pr-11" : "pr-3"} ${
    error
      ? "border-[var(--color-danger)] bg-[var(--color-danger-bg-soft)]"
      : "border-[var(--border-gray-subtle)] bg-white"
  }`;
  const rowContent = (
    <>
      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-bg-soft)]">
        <CalendarIcon size={17} color="var(--color-brand)" />
      </span>
      <span className={`min-w-0 flex-1 truncate ${shown ? "body-large !font-semibold text-surface-gray-normal" : "body-medium text-surface-gray-muted"}`}>
        {shown || profileT("personalDetails.sheet.selectDob")}
      </span>
      {collapsible && !revertable && (
        <ChevronDown
          size={18}
          aria-hidden="true"
          className={`shrink-0 text-surface-gray-muted transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      )}
    </>
  );

  return (
    <div>
      <div className="relative">
        {collapsible ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-controls={wheelId}
            aria-labelledby={labelledBy}
            aria-describedby={error ? errorId : undefined}
            className={`${rowClass} cursor-pointer`}
          >
            {rowContent}
          </button>
        ) : (
          <div className={rowClass} aria-live="polite">
            {rowContent}
          </div>
        )}
        {revertable && (
          <button
            type="button"
            aria-label={profileT("personalDetails.sheet.clear")}
            onClick={() => onChange(savedValue)}
            className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--background-gray-subtle)]"
          >
            <CrossIcon size={18} color="var(--color-surface-gray-muted)" />
          </button>
        )}
      </div>
      {error && <FieldError id={errorId} message={error} />}
      {expanded && (
        <div ref={wheelRef} id={wheelId} role="group" aria-labelledby={labelledBy} className="mt-3">
          <DobWheelPicker
            value={value}
            onChange={onChange}
            min={min}
            max={max}
            fallback={defaultDob(min, max)}
            locale={locale}
            labels={{
              day: profileT("personalDetails.sheet.day"),
              month: profileT("personalDetails.sheet.month"),
              year: profileT("personalDetails.sheet.year"),
            }}
          />
        </div>
      )}
    </div>
  );
}

/** `list`: full-width rows (Gender sheet); `row`: three pills in one row (all-fields sheet). */
function GenderOptions({
  value,
  labelledBy,
  hasError,
  onSelect,
  label,
  layout = "list",
}: {
  value: string;
  labelledBy: string;
  hasError: boolean;
  onSelect: (opt: (typeof GENDER_OPTIONS)[number]) => void;
  label: (opt: (typeof GENDER_OPTIONS)[number]) => string;
  layout?: "list" | "row";
}) {
  const row = layout === "row";
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className={row ? "grid grid-cols-3 gap-2" : "flex flex-col gap-2.5"}>
      {GENDER_OPTIONS.map((opt) => {
        const on = value.toLowerCase() === opt;
        const Icon = opt === "other" ? UsersRound : UserRound;
        // Same selection card as the onboarding language step (white card, soft-blue fill + 2px brand border when
        // selected, round radio with a check) so every "pick one" looks the same across the app.
        const tone = on
          ? "border-2 border-[var(--color-brand)] bg-[var(--color-primary-bg-soft)] text-surface-gray-normal shadow-md"
          : hasError
            ? "border border-[var(--color-danger)] bg-white text-surface-gray-normal"
            : "border border-[var(--surface-border-gray-subtle)] bg-white text-surface-gray-normal hover:border-[var(--color-primary-subtle)]";
        return (
          <button
            key={opt}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(opt)}
            className={
              row
                ? `inline-flex min-h-12 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[8px] px-2 body-medium !font-bold transition ${tone}`
                : `flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-[8px] px-4 py-3 text-left heading-small !font-bold transition ${tone}`
            }
          >
            {row ? (
              <>
                {on ? (
                  <Check size={16} strokeWidth={3} aria-hidden="true" className="shrink-0 text-brand" />
                ) : (
                  <Icon size={16} aria-hidden="true" className="shrink-0 text-surface-gray-muted" />
                )}
                <span className="truncate">{label(opt)}</span>
              </>
            ) : (
              <>
                <Icon size={22} aria-hidden="true" className={on ? "text-brand" : "text-surface-gray-muted"} />
                <span className="min-w-0 flex-1">{label(opt)}</span>
                <span
                  aria-hidden="true"
                  className={`grid size-5 shrink-0 place-items-center rounded-full border-2 ${
                    on ? "border-[var(--color-brand)] bg-[var(--color-brand)] text-white" : "border-[var(--surface-border-gray-subtle)]"
                  }`}
                >
                  {on && <Check size={13} strokeWidth={3.5} />}
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
