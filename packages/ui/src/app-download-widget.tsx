"use client";

import Image from "next/image";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "./button";
import { cn } from "./utils";
import {
  ANDROID_STORE_URL,
  APP_SCHEME,
  openAppDownload,
  useAppDownloadHidden,
  type AppDeepLinkGetter,
} from "./app-download";
import {
  BellIcon,
  BookOpenIcon,
  DownloadIcon,
  GooglePlayIcon,
  PlayCircleIcon,
} from "./icons/app-download-icons";
import studentImage from "./assets/app-download-student.webp";

/**
 * "Get the app" card — the client-approved design (docs/app-download-widget/, 2026-12-06): phone layout below
 * 32rem card width, the wide desktop layout (phone on the right, chips with side icons) from 32rem up. White card,
 * "FREE ON ANDROID" pill, big title, subtitle, three feature chips, "Get the app" pill button and the picture.
 *
 * Like SiteFooter, the package owns layout and behaviour only: every string comes in resolved from the app's own
 * translations, and analytics comes in through `onDownloadClick`. The phone picture ships with the package (static
 * import), so an app needs no `public/` copy.
 *
 * NOTE: the picture (2026-12-24, replaces the 3D phone the client found too busy) is a student holding a phone
 * with the original Clear Cutoff logo, three round icons (play, bell, book) and a download badge. It has no text,
 * so it is the same in every language; `imageAlt` carries the translated description.
 */

export interface AppDownloadChip {
  label: ReactNode;
  /** Defaults by position: video, bell, book (the approved chips). */
  icon?: ReactNode;
}

export interface AppDownloadWidgetProps {
  /** Pill above the title, e.g. "FREE ON ANDROID" (shown upper-case). */
  badge: ReactNode;
  title: ReactNode;
  /** e.g. "1 topic FREE every day - only in the app"; wrap the highlight in <AppDownloadHighlight>. */
  subtitle: ReactNode;
  /** The approved design has three: Video lessons, Test reminders, Free topic daily. */
  chips: AppDownloadChip[];
  buttonLabel: ReactNode;
  /** Translated description of the phone picture. */
  imageAlt: string;
  /** Accessible name of the card (default: none). */
  ariaLabel?: string;
  /** Analytics hook, called once per tap before the visitor is sent away. Errors are swallowed. */
  onDownloadClick?: () => void | Promise<void>;
  playStoreUrl?: string;
  appScheme?: string;
  /** Link that opens the app (install probe + iOS button). Default: the plain app scheme. */
  getDeepLink?: AppDeepLinkGetter;
  /**
   * true (default): the widget hides itself inside the app's WebView and runs the install probe on phones.
   * false: the caller already decided (e.g. it calls useAppDownloadHidden once for several layouts).
   */
  detect?: boolean;
  className?: string;
}

const DEFAULT_CHIP_ICONS = [PlayCircleIcon, BellIcon, BookOpenIcon];

/** A second tap within this window is ignored (one event, one navigation). */
const TAP_LOCK_MS = 1500;

/** Green emphasis inside the subtitle ("FREE"). */
export function AppDownloadHighlight({ children }: { children?: ReactNode }) {
  return <span className="!font-bold text-[var(--color-success-strong)]">{children}</span>;
}

export function AppDownloadWidget({
  badge,
  title,
  subtitle,
  chips,
  buttonLabel,
  imageAlt,
  ariaLabel,
  onDownloadClick,
  playStoreUrl = ANDROID_STORE_URL,
  appScheme = APP_SCHEME,
  getDeepLink,
  detect = true,
  className,
}: AppDownloadWidgetProps) {
  const hidden = useAppDownloadHidden({ enabled: detect, appScheme, getDeepLink });

  const lockedUntil = useRef(0);
  const unmounted = useRef(false);
  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
    };
  }, []);

  const handleClick = async () => {
    const now = Date.now();
    if (now < lockedUntil.current) return;
    lockedUntil.current = now + TAP_LOCK_MS;
    try {
      await onDownloadClick?.();
    } catch {
      // Analytics must never block the download.
    }
    if (unmounted.current) return;
    await openAppDownload({ playStoreUrl, appScheme, getDeepLink });
  };

  if (hidden) return null;

  return (
    <section
      aria-label={ariaLabel}
      data-testid="app-download-widget"
      className={cn(
        // Container query: the card switches to the approved DESKTOP layout (wide card, phone on the right, chips
        // with the icon beside the label) whenever it is at least 32rem wide, wherever an app places it.
        "@container relative overflow-hidden rounded-2xl border border-[var(--color-border-gray-subtle)] bg-white",
        className,
      )}
    >
      <div className="relative p-4 @lg:p-6">
        {/* The student picture is cut at the waist on purpose: it stands on the card's bottom edge. Sized by height
            (of the card). On the phone layout it is tall and may sit behind the chips and the title (the text is in
            front of it); on the wide layout it keeps its own column, so it can not run over the text. */}
        <Image
          src={studentImage}
          alt={imageAlt}
          loading="lazy"
          decoding="async"
          sizes="(min-width: 768px) 380px, 190px"
          className="pointer-events-none absolute bottom-0 right-3 h-[75%] w-auto max-w-[44%] select-none object-contain object-right-bottom @lg:right-3 @lg:h-[92%] @lg:max-w-[38%]"
        />

        <div className="relative flex flex-col items-start">
          <p className="body-small inline-flex max-w-[62%] items-center gap-1.5 rounded-full bg-[var(--color-primary-bg-soft)] px-3 py-1.5 !font-bold uppercase text-[var(--color-brand-accessible)] @lg:max-w-[64%]">
            <GooglePlayIcon size={16} className="shrink-0" />
            <span className="min-w-0">{badge}</span>
          </p>

          {/* Phone layout: title and subtitle use the full card width and sit in front of the picture (the picture is
              behind them in the stack). From 32rem up they keep their column beside the phone. */}
          <h2 className="heading-xlarge mt-3 max-w-full !font-extrabold text-[var(--color-surface-gray-normal)] @lg:max-w-[64%]">
            {title}
          </h2>

          <p className="body-medium mt-1.5 max-w-full text-[var(--color-surface-gray-subtle)] @lg:max-w-[64%]">
            {subtitle}
          </p>

          <ul className="mt-3 grid w-[60%] grid-cols-3 gap-1.5 @lg:mt-4 @lg:w-[64%] @lg:gap-2">
            {chips.map((chip, i) => {
              const DefaultIcon = DEFAULT_CHIP_ICONS[i % DEFAULT_CHIP_ICONS.length];
              return (
                <li
                  key={i}
                  className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-[var(--color-background-gray-subtle)] px-1 py-2 text-center @lg:flex-row @lg:gap-2 @lg:px-2.5 @lg:py-2.5 @lg:text-left"
                >
                  <span className="flex shrink-0 text-[var(--color-brand)]">
                    {chip.icon ?? <DefaultIcon size={20} />}
                  </span>
                  <span className="body-xsmall w-full min-w-0 break-words !font-semibold text-[var(--color-surface-gray-normal)]">
                    {chip.label}
                  </span>
                </li>
              );
            })}
          </ul>

          <Button
            size="lg"
            rounded="50px"
            className="mt-4 w-[60%] !font-bold @lg:mt-5 @lg:w-auto"
          rightIcon={<DownloadIcon size={18} />}
          onClick={handleClick}
          data-testid="app-download-button"
        >
            {buttonLabel}
          </Button>
        </div>
      </div>
    </section>
  );
}

export default AppDownloadWidget;
