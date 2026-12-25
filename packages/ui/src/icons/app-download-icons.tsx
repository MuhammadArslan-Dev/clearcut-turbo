import type { SVGProps } from "react";

/**
 * Icons of the "Get the app" widget (@clearcut/ui/app-download-widget). Stroke icons use currentColor (24px grid,
 * lucide-style), so the widget colours them with tokens. The Google Play mark keeps Google's own brand colours.
 */

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function StrokeIcon({ size = 20, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function PlayCircleIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M10 8.5v7l5.5-3.5z" />
    </StrokeIcon>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M10.27 21a2 2 0 0 0 3.46 0" />
      <path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33" />
    </StrokeIcon>
  );
}

export function BookOpenIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </StrokeIcon>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <StrokeIcon strokeWidth={3} {...props}>
      <path d="m9 18 6-6-6-6" />
    </StrokeIcon>
  );
}

/** Download: arrow pointing down into a tray (the "Get the app" button). */
export function DownloadIcon(props: IconProps) {
  return (
    <StrokeIcon strokeWidth={2.5} {...props}>
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </StrokeIcon>
  );
}

/** Google Play triangle in its brand colours. */
export function GooglePlayIcon({ size = 18, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...rest}>
      <path fill="#00D7FE" d="M3.6 1.8 13.5 12 3.6 22.2c-.4-.2-.6-.7-.6-1.2V3c0-.5.2-1 .6-1.2Z" />
      <path fill="#00F076" d="M16.8 8.7 13.5 12 3.6 1.8c.4-.2.9-.2 1.4.1l11.8 6.8Z" />
      <path fill="#FF3A44" d="M16.8 15.3 5 22.1c-.5.3-1 .3-1.4.1L13.5 12l3.3 3.3Z" />
      <path fill="#FFD500" d="m20.4 13.4-3.6 1.9-3.3-3.3 3.3-3.3 3.6 2c1 .6 1 2.1 0 2.7Z" />
    </svg>
  );
}
