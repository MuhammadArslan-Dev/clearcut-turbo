"use client";

import { useState } from "react";

// Small inline icon set for the dashboard — subject icons are picked by
// keyword against a known, bounded vocabulary of subjects that actually show
// up across these teacher-eligibility exams (Math, Science, Environmental
// Studies, Social Studies, languages, Pedagogy, Arts, Music, PE, Home
// Science). This is safe to hardcode because that vocabulary is small and
// well-known for this exam domain — it is NOT an attempt to infer meaning
// from arbitrary chapter text, which stays purely decorative (see
// CHAPTER_TONES below).

export const BookIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 6.5c-1.5-1-4-1.5-6-1v13c2 0 4.5.5 6 1.5M12 6.5c1.5-1 4-1.5 6-1v13c-2 0-4.5.5-6 1.5M12 6.5v14" />
  </svg>
);

export const BarChartIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 20V10M12 20V4M18 20v-7" />
  </svg>
);

export const SqrtIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 14l2 2 3-8h13" />
  </svg>
);

export const FlaskIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 3h6M10 3v6l-5.5 9a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3" />
  </svg>
);

export const LeafIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 20A7 7 0 0 1 4 13c0-6 5-10 15-10 0 10-4 15-10 15Z" />
    <path d="M4 20c4-4 8-8 15-15" />
  </svg>
);

export const GlobeIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.5 3.5 6 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-6-3.5-9s1-6.5 3.5-9Z" />
  </svg>
);

export const UsersIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="9" cy="8" r="3" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <circle cx="17.5" cy="9" r="2.5" />
    <path d="M15.5 13.2c2.6.4 4.5 2.3 5 4.8" />
  </svg>
);

export const CapIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 10L12 5 2 10l10 5 10-5Z" />
    <path d="M6 12.5V17c0 1.1 2.7 3 6 3s6-1.9 6-3v-4.5" />
  </svg>
);

export const BriefcaseIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" />
  </svg>
);

/** Real exam icon, not a decorative one — picked from the exam's own
 * exam_type (an "Eligiblity" exam vs a "Job" recruitment exam are visibly
 * different things), rather than initials or an arbitrary glyph. Used only
 * as the fallback for ExamLogo below, when the exam has no logo_url or its
 * image fails to load. */
export function ExamTypeIcon({ examType }: { examType?: string | null }) {
  return (examType ?? "").toLowerCase().includes("job") ? <BriefcaseIcon /> : <CapIcon />;
}

/** The exam's real logo (backend-hosted, e.g. an S3 image) when available,
 * falling back to a generic exam-type icon otherwise — either because the
 * backend has no logo for this exam, or the image failed to load. Owns its
 * own circular wrapper (not just the glyph) because a real logo — usually
 * already colourful/branded — sits better on a plain white disc than on the
 * same tinted background the icon fallback uses. Shared between the exam
 * picker (fresh SyllabusExam data) and the tracked-exams list (persisted
 * TrackedExam data) — same fallback rules either way. */
export function ExamLogo({
  logoUrl,
  examType,
  tone,
  className = "h-11 w-11",
}: {
  logoUrl?: string | null;
  examType?: string | null;
  tone: { bg: string; text: string };
  /** Size of the circle. */
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const hasLogo = Boolean(logoUrl) && !failed;

  return (
    <div
      className={`flex ${className} shrink-0 items-center justify-center rounded-full ${hasLogo ? "border border-[var(--color-border-gray-subtle)] bg-white" : ""}`}
      style={hasLogo ? undefined : { background: tone.bg, color: tone.text }}
    >
      {hasLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoUrl!}
          alt=""
          className="h-full w-full rounded-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <ExamTypeIcon examType={examType} />
      )}
    </div>
  );
}

export const PaletteIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.4-.3-.4-.5-.9-.5-1.4 0-1.1.9-2 2-2h2.3c1.8 0 3.2-1.4 3.2-3.2C20.5 6.4 16.7 3 12 3Z" />
    <circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
    <circle cx="10.5" cy="7" r="1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="7.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const MusicIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18V5l11-2v13" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="17" cy="16" r="3" />
  </svg>
);

export const DumbbellIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9v6M2 10v4M20 9v6M22 10v4M7 12h10" />
    <path d="M7 9v6M17 9v6" />
  </svg>
);

export const HomeIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
  </svg>
);

export const KebabIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);

/** Every value here is an existing design-token pair, not a new hardcoded
 * colour — see the identical rationale on ExamPickerStep's TONES. */
export const TONES = [
  { bg: "var(--color-primary-subtle)", text: "var(--color-primary-strong)" },
  { bg: "var(--color-success-soft)", text: "var(--color-success-strong)" },
  { bg: "var(--color-warning-bg-soft)", text: "var(--color-warning-strong)" },
  { bg: "var(--color-danger-bg-soft)", text: "var(--color-danger-strong)" },
  { bg: "var(--color-gray-bg-soft)", text: "var(--color-gray-strong)" },
];

const SUBJECT_ICON_RULES: [RegExp, () => React.ReactNode][] = [
  [/environment/i, () => <LeafIcon />],
  [/math/i, () => <SqrtIcon />],
  [/science/i, () => <FlaskIcon />],
  [/social|civics|geography|history|political/i, () => <GlobeIcon />],
  [/child development/i, () => <UsersIcon />],
  [/pedagog|psychology/i, () => <CapIcon />],
  [/art|drawing|craft/i, () => <PaletteIcon />],
  [/music/i, () => <MusicIcon />],
  [/physical education|sports/i, () => <DumbbellIcon />],
  [/home science/i, () => <HomeIcon />],
  [/hindi|english|sanskrit|urdu|punjabi|language|literature/i, () => <BookIcon />],
];

/** Subject icon, picked by keyword against a small known vocabulary (see
 * module comment) — not derived from arbitrary/unverifiable content. Falls
 * back to a generic book for anything unrecognized. */
export function subjectIcon(subjectName: string): React.ReactNode {
  const match = SUBJECT_ICON_RULES.find(([re]) => re.test(subjectName));
  return match ? match[1]() : <BookIcon />;
}

export const BackIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 12H4M10 18l-6-6 6-6" />
  </svg>
);

export const ChevronRightIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 6l6 6-6 6" />
  </svg>
);

export const ListIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
  </svg>
);

export const CheckIcon = ({ size = 12, strokeWidth = 3 }: { size?: number; strokeWidth?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
