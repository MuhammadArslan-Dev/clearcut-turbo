"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Text from "@clearcut/ui/text";
import { fetchSyllabusLevels, SyllabusExam, SyllabusLevel } from "@/lib/api/syllabusApi";
import { levelSlug } from "@/lib/syllabusTrackerUrl";
import type { Locale } from "@/lib/dictionary";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";
import { OPTION_GRID, OptionRow, PickerLayout, PickerSkeleton } from "./PickerParts";

export interface SelectedLevel {
  id: number | "full-exam";
  name: string;
  /** Always English — used for URL slugging, never display. See
   * syllabusTrackerUrl.ts's levelSlug() for why. */
  nameEn?: string;
}

// Some exams are a single flat list of levels (HTET: Level 1/2/3). Others
// nest multiple choice points under a level — REET's "Paper 1" branches into
// a language-subject choice, which itself branches into an optional-subject
// choice, and chapters are only ever mapped to the deepest (leaf) node, not
// to "Paper 1" itself. This drills down one depth at a time — picking a node
// with children reveals its children instead of finishing the step; picking
// a childless (leaf) node finishes it. `path` is every node picked so far,
// root-first, and is what the URL slug is built from (see levelSlug in
// syllabusTrackerUrl.ts) and what the tracker ultimately fetches the full
// syllabus tree for (the LAST entry, i.e. the leaf).
//
// One tap on a row moves forward (drill down, or finish on a leaf). A
// URL-driven auto-walk (autoSelectPath) drills/selects without any tap, since
// that's restoring an already-made choice.
export default function LevelPickerStep({
  exam,
  onSelect,
  onBack,
  autoSelectPath,
  onInvalidSlug,
  onPathChange,
  rootLevel,
  preloadedLevels,
  excludeRootIds,
  locale = "en",
}: {
  exam: Pick<SyllabusExam, "id" | "short_name">;
  onSelect: (level: SelectedLevel, path: SyllabusLevel[]) => void;
  onBack: () => void;
  /** Fires every time `path` changes from drilling deeper or going back a
   * level — NOT just once at the final leaf (that's `onSelect`'s job). Lets
   * the caller keep the URL bar in sync with each intermediate subject
   * pick, so reloading or sharing the link mid-drill lands back at the
   * right depth instead of the last-pushed (much shallower) URL. */
  onPathChange?: (path: SyllabusLevel[]) => void;
  /** Remaining URL slug segments after the exam (e.g. ["paper-1", "english-and-hindi"]) —
   * walked one depth at a time as each matches, auto-drilling/selecting. */
  autoSelectPath?: string[];
  /** Called once if autoSelectPath's next segment didn't match anything at
   * the depth reached so far. */
  onInvalidSlug?: () => void;
  /** When the caller (SyllabusTrackerApp) already drove an explicit Paper
   * step, this is the paper the user picked — seeds `path` so this step
   * starts showing THAT paper's children instead of the exam's own root
   * options, and "Back" from the first screen returns to the Paper step
   * instead of the exam picker. Omitted entirely for exams with no Paper
   * tier, which behave exactly as before. */
  rootLevel?: { id: number; name: string; nameEn?: string; group?: string | null };
  /** Skips this component's own fetchSyllabusLevels call when the caller
   * already fetched the same exam's levels (e.g. to detect a Paper tier
   * before deciding which step to show). Omitted = self-fetch, unchanged
   * from today's behavior. */
  preloadedLevels?: SyllabusLevel[];
  /** Root-tier option ids to hide — the "Add Level" flow for an exam with no
   * explicit Paper step (e.g. HTET's Level 1/2/3): the caller drives
   * straight into this component with no `rootLevel` seeded, so already-
   * tracked root options need filtering out here instead. Has no effect
   * once `path` has drilled past the root tier. */
  excludeRootIds?: number[];
  locale?: Locale;
}) {
  const t = getSyllabusStrings(locale);
  const [levels, setLevels] = useState<SyllabusLevel[] | null>(preloadedLevels ?? null);
  const [error, setError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [path, setPath] = useState<SyllabusLevel[]>(
    rootLevel
      ? [{ ...rootLevel, parent_id: null, group: rootLevel.group ?? null, name_en: rootLevel.nameEn ?? rootLevel.name }]
      : [],
  );
  const [autoWalked, setAutoWalked] = useState(0);
  // Back from the first screen after a seeded rootLevel returns to the
  // caller's Paper step rather than popping past it into nothing.
  const baseDepth = rootLevel ? 1 : 0;

  useEffect(() => {
    if (preloadedLevels) return;
    let cancelled = false;
    setLevels(null);
    setError(false);
    setAutoWalked(0);
    fetchSyllabusLevels(exam.id, locale)
      .then((data) => {
        if (!cancelled) setLevels(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exam.id, retryCount, preloadedLevels]);

  const parentId = path.length ? path[path.length - 1].id : null;
  const childrenAt = (id: number | null) => (levels ?? []).filter((l) => l.parent_id === id);
  // Already-tracked root options (Add Level/Add Paper flow) are only ever
  // hidden at the very top of the tree — once the user has drilled past the
  // root tier, excludeRootIds has nothing left to say about the remaining,
  // unrelated nested options.
  const currentOptions = useMemo(() => {
    const opts = childrenAt(parentId);
    if (path.length === 0 && excludeRootIds?.length) {
      return opts.filter((o) => !excludeRootIds.includes(o.id));
    }
    return opts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levels, parentId, path.length, excludeRootIds]);

  const showFullExamOption = path.length === 0 && currentOptions.length > 1;

  // Auto-drive the drill from the URL in one uninterrupted synchronous
  // pass, rather than one depth per *effect re-run* (the original
  // approach, which relied on `path`/`currentOptions` state to have
  // already re-rendered before the next segment could be processed). That
  // one-step-per-render design hit two different failure modes that both
  // silently dropped a middle segment when restoring a 3+ level-deep URL:
  // React StrictMode's dev-only double-invocation reprocessing the same
  // segment twice before its state committed, and a step's onSelect()
  // parent-state cascade (this component unmounts on the FINAL segment)
  // racing the next segment's dependency-change trigger. Walking the whole
  // path here against `levels` directly — not the once-per-render `path`/
  // `currentOptions` state — sidesteps both: nothing spans more than one
  // render for a double-invocation or an in-flight update to interleave
  // with. Guarded to run at most once per mount (`hasAutoWalked`), since
  // it's restoring a URL that was already fully resolved once.
  const hasAutoWalked = useRef(false);
  useEffect(() => {
    if (!levels || !autoSelectPath || hasAutoWalked.current) return;
    hasAutoWalked.current = true;

    let walkPath = path;
    for (let i = 0; i < autoSelectPath.length; i++) {
      const slug = autoSelectPath[i];
      const parentId = walkPath.length ? walkPath[walkPath.length - 1].id : null;
      let optionsHere = levels.filter((l) => l.parent_id === parentId);
      if (walkPath.length === 0 && excludeRootIds?.length) {
        optionsHere = optionsHere.filter((o) => !excludeRootIds.includes(o.id));
      }

      if (slug === "full-exam") {
        const canFullExam = (walkPath.length === 0 && optionsHere.length > 1) || optionsHere.length === 1;
        setAutoWalked(i + 1);
        if (canFullExam) {
          onSelect({ id: "full-exam", name: t.fullExamTitle(exam.short_name) }, []);
        } else {
          onInvalidSlug?.();
        }
        return;
      }

      const match = optionsHere.find((o) => levelSlug(o) === slug);
      if (!match) {
        setAutoWalked(i);
        onInvalidSlug?.();
        return;
      }

      const hasChildren = levels.some((l) => l.parent_id === match.id);
      if (hasChildren) {
        walkPath = [...walkPath, match];
      } else {
        setAutoWalked(i + 1);
        onSelect({ id: match.id, name: match.name }, [...walkPath, match]);
        return;
      }
    }

    // Exhausted autoSelectPath but the last matched node still has
    // children (the URL only specifies a PREFIX of the real path, e.g. it
    // was reloaded mid-drill) — settle the picker at that depth instead of
    // finishing the wizard.
    setPath(walkPath);
    setAutoWalked(autoSelectPath.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levels, autoSelectPath]);

  const isAutoWalking = Boolean(autoSelectPath) && autoWalked < (autoSelectPath?.length ?? 0);

  const handleBack = () => {
    if (path.length <= baseDepth) {
      onBack();
    } else {
      // Computed as a plain value, not inside setPath's functional updater —
      // an updater must be a pure function of its previous state (React can
      // invoke it more than once, e.g. under StrictMode), so a side effect
      // like onPathChange's history.pushState living inside one previously
      // fired twice for a single transition and confused Next's own Router
      // (a "Cannot update a component while rendering a different
      // component" warning, with real symptoms: a middle path segment
      // silently dropped when restoring a multi-level deep link).
      const next = path.slice(0, -1);
      setPath(next);
      onPathChange?.(next);
    }
  };

  const handlePick = (level: SyllabusLevel) => {
    if (childrenAt(level.id).length > 0) {
      const next = [...path, level];
      setPath(next);
      onPathChange?.(next);
    } else {
      onSelect({ id: level.id, name: level.name, nameEn: level.name_en }, [...path, level]);
    }
  };

  const stepTitle = path.length === 0 ? exam.short_name : path[path.length - 1].name;
  const breadcrumb = [exam.short_name, ...path.map((p) => p.name)].join(" / ");
  const noun = path.length === 0 ? t.levelNoun : t.subjectNoun;
  // Nothing to choose below the exam (or the chosen paper): one row finishes.
  const noOptions = Boolean(levels) && !isAutoWalking && currentOptions.length === 0 && path.length === baseDepth;

  return (
    <PickerLayout
      backLabel={path.length === 0 ? t.backToExams : t.back}
      onBack={handleBack}
      title={t.pickTitle(noun, stepTitle)}
      hint={noOptions ? t.noSeparateLevels : path.length === 0 ? t.addLaterHint(noun) : breadcrumb}
      locale={locale}
    >
      {error ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[var(--color-border-gray-subtle)] py-14 text-center">
          <Text as="p" variant="body-medium" weight="medium" color="gray-normal">
            {t.levelListError}
          </Text>
          <button
            type="button"
            onClick={() => setRetryCount((n) => n + 1)}
            className="text-sm font-medium text-brand hover:underline"
          >
            {t.tryAgain}
          </button>
        </div>
      ) : !levels || isAutoWalking ? (
        <PickerSkeleton tall={Boolean(autoSelectPath)} />
      ) : noOptions ? (
        <div className={OPTION_GRID}>
          <OptionRow
            title={rootLevel?.name ?? exam.short_name}
            subtitle={t.optionTrack}
            isAll
            onSelect={() =>
              rootLevel
                ? onSelect({ id: rootLevel.id, name: rootLevel.name, nameEn: rootLevel.nameEn }, path)
                : onSelect({ id: "full-exam", name: exam.short_name }, [])
            }
          />
        </div>
      ) : (
        <div className={OPTION_GRID}>
          {currentOptions.map((level) => (
            <OptionRow
              key={level.id}
              title={level.name}
              subtitle={childrenAt(level.id).length > 0 ? t.optionNext : t.optionTrack}
              onSelect={() => handlePick(level)}
            />
          ))}
          {showFullExamOption && (
            <OptionRow
              key="full-exam"
              title={t.allOf(noun)}
              subtitle={t.fullSyllabusLine(exam.short_name)}
              isAll
              onSelect={() => onSelect({ id: "full-exam", name: t.fullExamTitle(exam.short_name) }, [])}
            />
          )}
        </div>
      )}
    </PickerLayout>
  );
}
