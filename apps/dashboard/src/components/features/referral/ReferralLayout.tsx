"use client";

import React from "react";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";
import { ArrowIcon } from "@/components/ui/icons";
import { Link, useRouter } from "@/i18n/navigation";

/**
 * Phase 163: frame of the referral screens. Phones: a white app bar with
 * back + title (design 2A / 3A / 4A); desktop: breadcrumb "Profile > Refer &
 * earn [> page]" (design 7A). The content scrolls; `footer` stays at the
 * bottom on phones (share buttons / unlock button).
 */
export default function ReferralLayout({
  title,
  backHref,
  crumbs = [],
  footer,
  children,
}: {
  title: string;
  backHref: string;
  /** Extra breadcrumb steps after "Profile > Refer & earn" (desktop). */
  crumbs?: { label: string; href?: string }[];
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const t = useTranslations("Referral");
  const profileT = useTranslations("profileMenu");

  return (
    <div className="flex h-dvh w-full min-w-0 flex-col bg-[var(--background-gray-subtle)]">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-[var(--border-gray-subtle)] bg-white px-2 py-2 md:hidden">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? router.back() : router.push(backHref))}
          className="flex h-10 w-10 items-center justify-center rounded-full"
          aria-label={t("backLabel")}
        >
          <ArrowIcon />
        </button>
        <h1 className="min-w-0 flex-1 truncate heading-medium !font-bold text-surface-gray-normal">{title}</h1>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <nav aria-label="breadcrumb" className="mx-auto hidden max-w-[1100px] items-center gap-1.5 px-6 pt-6 body-small text-surface-gray-muted md:flex">
          <Link href="/dashboard/profile" className="hover:text-brand">
            {profileT("heading.title")}
          </Link>
          <ChevronRight size={14} aria-hidden="true" />
          {crumbs.length ? (
            <Link href="/dashboard/referral" className="hover:text-brand">
              {t("title")}
            </Link>
          ) : (
            <span className="!font-semibold text-surface-gray-normal">{t("title")}</span>
          )}
          {crumbs.map((c, i) => (
            <React.Fragment key={c.label}>
              <ChevronRight size={14} aria-hidden="true" />
              {c.href && i < crumbs.length - 1 ? (
                <Link href={c.href} className="hover:text-brand">
                  {c.label}
                </Link>
              ) : (
                <span className="!font-semibold text-surface-gray-normal">{c.label}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
        {children}
      </main>

      {footer && (
        <div className="border-t border-[var(--border-gray-subtle)] bg-white px-4 pt-3 pb-4 shadow-[0_-10px_20px_-16px_var(--color-text-gray-subtle)] md:hidden">
          {footer}
        </div>
      )}
    </div>
  );
}
