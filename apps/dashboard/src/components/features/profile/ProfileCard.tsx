import React, { memo } from "react";
import Skeleton from "@clearcut/ui/skeleton";
import { PencilLineIcon, Check, Plus, ChevronRight } from "lucide-react";
import { LockIcon, ProfileIcon, TrashIcon } from "@/components/ui/icons";
import { useLocale, useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics/browser";
import { useModalStore } from "@/store/modal/useModalStore";
import ProgressBar from "@/components/ui/ProgressBar";
import { formatPhone, initialsOf } from "./identity";
import {
  COMPLETION_KEYS,
  EDIT_MODES,
  FIELD_CONFIG,
  FIELD_MODE,
  GENDER_OPTIONS,
  NEXT_FIELD_ORDER,
  isFilled,
  type EditableField,
  type Profile,
} from "./profileFields";

export type { Profile } from "./profileFields";

/* =======================
   Types
======================= */

type ProfileCardProps = {
  profile?: Profile;
  loading?: boolean;
};

/* =======================
   Helpers
======================= */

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

/**
 * Read-only Personal Details (approved design, client 2026-12-06). Editing
 * happens on this same page, one field per sheet (`ProfileEditSheets`,
 * mounted by ProfileWrap) — a row's Edit / + Add opens that field's sheet.
 */
function ProfileCard({ profile, loading = false }: ProfileCardProps) {
  const open = useModalStore((s) => s.open);
  const closeModal = useModalStore((s) => s.closeModal);
  const profileT = useTranslations("profile");
  const t        = useTranslations();
  const locale   = useLocale();

  if (loading) return <ProfileCardSkeleton />;
  if (!profile) return null;

  const saved = profile;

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

  /** Opens that field's sheet (one at a time; no history entry, no URL param). */
  const openField = (field: EditableField) => {
    EDIT_MODES.forEach((m) => closeModal(m));
    open(FIELD_MODE[field]);
    void trackEvent("Profile Edit Started", { section_edited: "personal_details" });
  };

  /** Header "Edit Details": the next field still to fill, else Name. */
  const openNextField = () => openField(NEXT_FIELD_ORDER.find((k) => !isFilled(saved[k])) ?? "name");

  const editDetailsButton = (className: string) => (
    <button
      type="button"
      onClick={openNextField}
      className={`items-center gap-1.5 rounded-full bg-white px-3.5 min-h-9 body-small !font-bold text-brand shadow-sm active:bg-[var(--color-primary-bg-soft)] ${className}`}
    >
      <PencilLineIcon size={15} aria-hidden="true" />
      {t("actions.editDetails")}
    </button>
  );

  return (
    <div className="w-full pb-6">
      {/* ===== Identity header: deep blue, edge to edge under the phone app bar ===== */}
      <section
        className={`relative -mx-3 overflow-hidden bg-[var(--color-brand-dark)] px-4 pt-4 text-white md:mx-0 md:rounded-2xl md:px-6 md:py-5 ${
          percent < 100 ? "pb-12" : "pb-5"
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
            {editDetailsButton("mt-2.5 inline-flex md:hidden")}
          </div>

          {editDetailsButton("hidden md:inline-flex")}
        </div>
      </section>

      {/* ===== Completion: overlaps the header bottom on phones ===== */}
      {percent < 100 && (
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

      {/* ===== Basic information ===== */}
      <div className="mt-5">
        <span className="inline-flex items-center rounded-full bg-[var(--color-highlight-yellow-bg)] px-3 py-1 body-small !font-bold uppercase tracking-wide text-[var(--color-highlight-yellow-text)]">
          {profileT("personalDetails.basicInfo")}
        </span>
        <p className="mt-1.5 body-small text-surface-gray-muted">
          {profileT("personalDetails.basicInfoSubtitle")}
        </p>
      </div>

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
                    onClick={() => openField(key)}
                    className="shrink-0 rounded-full px-3 min-h-9 body-small !font-bold text-brand hover:bg-[var(--color-primary-bg-soft)]"
                  >
                    {profileT("personalDetails.edit")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openField(key)}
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

      {/* ===== Delete account: the existing two-step sheet ===== */}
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
