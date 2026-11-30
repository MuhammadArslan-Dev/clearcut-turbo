"use client";

import { useMemo, useState } from "react";
import Text from "@clearcut/ui/text";
import { getOverallProgress, TrackedExamEntry } from "@/lib/syllabusTracker";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";
import SubjectSidebar from "./SubjectSidebar";
import MoreMenu from "./MoreMenu";
import SaveForFutureButton, { SaveStatus } from "./SaveForFutureButton";
import { SOFT_BORDER } from "./styles";
import { BackIcon, CheckIcon } from "./trackerIcons";

const SearchIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
    <path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/** "HTET Level 1 (PRT)", "CTET Paper 1 — English and Hindi". A paper that is
 * also the tracked level (HTET) is named once. */
function trackerTitle({ exam, paper, level }: TrackedExamEntry) {
  if (level.id === "full-exam") return level.name.includes(exam.shortName) ? level.name : `${exam.shortName} ${level.name}`;
  if (!paper) return `${exam.shortName} ${level.name}`;
  return `${exam.shortName} ${paper.name}${paper.id === level.id ? "" : ` — ${level.name}`}`;
}

export default function TrackerDashboard({
  state,
  onToggleChapter,
  onReset,
  onTrackDifferentExam,
  saveStatus,
  onSave,
  locale = "en",
}: {
  state: TrackedExamEntry;
  onToggleChapter: (subject: string, chapterId: number) => void;
  onReset: () => void;
  onTrackDifferentExam: () => void;
  saveStatus: SaveStatus;
  onSave: () => void;
  locale?: Locale;
}) {
  const t = getSyllabusStrings(locale);
  const overall = useMemo(() => getOverallProgress(state), [state]);
  const isComplete = overall.total > 0 && overall.completed === overall.total;

  const subjectNames = useMemo(() => Object.keys(state.subjects), [state.subjects]);
  const [activeSubject, setActiveSubject] = useState(subjectNames[0]);
  const [search, setSearch] = useState("");

  const subjectSummaries = subjectNames.map((name) => {
    const chapters = state.subjects[name];
    return { name, total: chapters.length, completed: chapters.filter((c) => c.completed).length };
  });

  const currentSubject = subjectNames.includes(activeSubject) ? activeSubject : subjectNames[0];
  const chapters = state.subjects[currentSubject] ?? [];
  const subjectCompleted = chapters.filter((c) => c.completed).length;
  // A subject only displays its "completed already in X" credit while it's
  // CURRENTLY fully complete — crossCompletions itself is never cleared once
  // set (see propagateSubjectCompletion), so gating the line here means
  // unchecking a chapter hides a stale credit without a cleanup pass.
  const crossCompletedFrom =
    chapters.length > 0 && subjectCompleted === chapters.length ? state.crossCompletions?.[currentSubject] : undefined;

  const query = search.trim().toLowerCase();
  const filtered = query ? chapters.filter((c) => c.name.toLowerCase().includes(query)) : chapters;

  return (
    <div className="flex flex-col gap-3 pb-6 md:gap-4">
      <button
        type="button"
        onClick={onTrackDifferentExam}
        className="body-small flex w-fit items-center gap-1.5 py-1 !font-medium text-brand hover:underline"
      >
        <BackIcon /> {t.myExams}
      </button>

      {/* Progress card: one row from md up, stacked on phones. */}
      <div className={`flex flex-col gap-3 rounded-xl ${SOFT_BORDER} bg-white p-4 md:flex-row md:items-center md:gap-6`}>
        <div className="min-w-0 flex-1">
          <Text as="h2" variant="heading-small" weight="semibold" color="gray-normal">
            {trackerTitle(state)}
          </Text>
          <div className="mt-0.5 flex items-end justify-between gap-3">
            <Text
              as="p"
              variant="body-small"
              color="gray-muted"
              className={isComplete ? "!text-[var(--color-success-strong)]" : undefined}
            >
              {isComplete ? t.allChaptersMastered : t.chaptersDone(overall.completed, overall.total)}
            </Text>
            <span className="body-medium !font-semibold text-brand">{overall.percent}%</span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={overall.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={trackerTitle(state)}
            className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--color-gray-bg-soft)]"
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ${isComplete ? "bg-[var(--color-success)]" : "bg-brand"}`}
              style={{ width: `${overall.percent}%` }}
            />
          </div>
        </div>

        <div className="flex items-start gap-3">
          <SaveForFutureButton status={saveStatus} onSave={onSave} locale={locale} />
          <MoreMenu label={t.moreOptions} items={[{ label: t.resetLabel, danger: true, onSelect: onReset }]} />
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-4">
        <SubjectSidebar
          subjects={subjectSummaries}
          active={currentSubject}
          onSelect={(name) => {
            setActiveSubject(name);
            setSearch("");
          }}
          locale={locale}
        />

        <div className={`flex min-w-0 flex-col gap-3 lg:rounded-xl lg:border lg:border-[var(--color-border-gray-subtle)]/60 lg:bg-white lg:p-4`}>
          <div>
            <Text as="h3" variant="body-large" weight="semibold" color="gray-normal">
              {currentSubject}
            </Text>
            <Text as="p" variant="body-small" color="gray-muted">
              {t.subjectProgress(subjectCompleted, chapters.length)}
            </Text>
            {crossCompletedFrom && (
              <Text as="p" variant="body-small" weight="medium" className="!text-[var(--color-success-strong)]">
                {t.completedElsewhere(crossCompletedFrom)}
              </Text>
            )}
          </div>

          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-gray-muted">
              <SearchIcon />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchChaptersPlaceholder}
              aria-label={t.searchChaptersPlaceholder}
              className={`w-full rounded-xl ${SOFT_BORDER} bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-brand`}
            />
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-[var(--color-border-gray-subtle)] py-10 text-center">
              <Text as="p" variant="body-medium" weight="medium" color="gray-normal">
                {t.noChaptersMatch(search.trim())}
              </Text>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3">
              {filtered.map((chapter) => (
                <button
                  key={chapter.id}
                  type="button"
                  role="checkbox"
                  aria-checked={chapter.completed}
                  onClick={() => onToggleChapter(currentSubject, chapter.id)}
                  className={`flex min-h-[52px] w-full cursor-pointer items-center gap-3 rounded-xl ${SOFT_BORDER} bg-white px-4 py-2 text-left transition-colors hover:border-brand`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 ${
                      chapter.completed ? "border-brand bg-brand text-white" : "border-[var(--color-border-gray-subtle)] text-transparent"
                    }`}
                  >
                    <CheckIcon size={13} />
                  </span>
                  <Text as="span" variant="body-medium" color="gray-normal" className="min-w-0 flex-1 break-words">
                    {chapter.name}
                  </Text>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
