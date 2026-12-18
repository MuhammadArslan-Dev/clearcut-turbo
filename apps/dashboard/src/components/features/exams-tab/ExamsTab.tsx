"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Info, Plus, Search, Sparkles } from "lucide-react";
import Skeleton from "@clearcut/ui/skeleton";
import Filters from "@/components/ui/widgets/filter/Filters";
import { FiltersSkeleton } from "@/components/ui/widgets/filter/FiltersSkeleton";
import BuySigleCourseModal from "@/components/modals/course/buy-sigle-course/buy-sigle-course-modal";
import { useCourseStore } from "@/store/course/useCourseStore";
import { useCourseFilters } from "@/hooks/course/useCourseFilters";
import { useMyActiveCourses } from "@/hooks/course/useMyActiveCourses";
import { useCourseHome } from "@/hooks/course/useCourseHome";
import { useCoursesProgressSummary } from "@/hooks/course/useCourseProgressSummary";
import { useCoursesCutoffMeter } from "@/hooks/course/useCoursesCutoffMeter";
import { useProgressCapabilities } from "@/components/features/preparation/hooks/useProgressCapabilities";
import { openSetupSheet } from "@/components/features/setup-first/useSetupFirstStore";
import { trackEvent } from "@/lib/analytics/browser";
import { groupExams, type DatedExam } from "@/lib/dashboard/examsCalendar";
import type { ExamEnrollmentWithExam } from "@/lib/dashboard/learning";
import type { Exam } from "@/types/Exam";
import { decodeJson } from "@/lib/dashboard/courseCardMeta";
import { TRIAL_DAYS } from "@/lib/status/trialDaysLeft";
import ExamSection from "./ExamSection";
import ExamStories, { type StoryItem } from "./ExamStories";
import { useNextExams } from "./hooks/useNextExams";
import type { NextExam } from "@/lib/api/nextExams";
import ExamTicket, { dateFormatter, type TicketKind } from "./ExamTicket";
import MyExamCard from "./MyExamCard";
import SectionBand, { type BandKey } from "./SectionBand";
import SectionJumpBar, { type JumpChip } from "./SectionJumpBar";
import StickyStateFilter, { scrollUnderStickyFilter } from "./StickyStateFilter";

// Phase 154 (Option 12 "FINAL v2 · clear coloured sections", client-approved): every section in its own tinted band
// with a coloured edge + small label. Phase 154c: jump chips + state filter form ONE sticky block (154b had removed
// the chips; the user brought them back).

/** Card widths per row: phone % (peek of the next card) / desktop px — straight from Option 11. */
const W_MINE = "basis-[82%] md:basis-[360px]";
const W_SOON = "basis-[78%] md:basis-[340px]";
const W_REST = "basis-[72%] md:basis-[300px]";

function searchText(exam: Exam): string {
  const tr = typeof exam.translation === "string" ? decodeJson(exam.translation) : (exam.translation as Record<string, { state?: string }> | undefined);
  const states = tr ? Object.values(tr).map((v) => (v as { state?: string })?.state ?? "") : [];
  return [exam.short_name, exam.name, exam.state, ...states].join(" ").toLowerCase();
}

/**
 * Exams tab (phase 145, Option 11 FINAL): blue header band with story circles, search, "My exams", then the exams
 * the learner can still start, grouped by calendar (This month -> later months -> Date to be announced -> Held).
 *
 * Data: `data` = the server-fetched exam list (as before); enrolments = `useMyActiveCourses` (React Query, shared
 * cache). A block with nothing to show renders nothing and appears by itself when its data arrives.
 * The trial CTA / story tap = `useCourseStore.open("single", exam)`, exactly what the old card button did.
 */
export default function ExamsTab({ data }: { data?: Exam[] }) {
  const t = useTranslations("examType");
  const locale = useLocale();
  const open = useCourseStore((s) => s.open);
  const { close } = useCourseStore();
  const { courses, isLoading: coursesLoading } = useMyActiveCourses();
  const courseHome = useCourseHome();
  const [query, setQuery] = useState("");

  useEffect(() => {
    close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Enrolled exams are listed in My exams, not again below (same rule as the old page).
  const enrolledIds = useMemo(() => new Set(courses?.courses?.map((c) => c?.exam_id) ?? []), [courses]);
  const available = useMemo(() => data?.filter((e) => !enrolledIds.has(e.id)), [data, enrolledIds]);
  const { stateTabs, setSelectedState, filteredExams } = useCourseFilters(available);

  const q = query.trim().toLowerCase();
  const visible = useMemo(() => (q ? filteredExams.filter((e) => searchText(e).includes(q)) : filteredExams), [filteredExams, q]);
  const groups = useMemo(() => groupExams(visible), [visible]);
  const totalGroups = useMemo(() => groupExams(available ?? []), [available]);

  // Phase 159-2 "Picked for you": the server ranks, this only shows the ones that pass the state filter and search
  // (matched by the public exam code: the Exams tab list has no uuid), in the server's order. A past-date exam is never suggested by the server.
  const nextQuery = useNextExams(!!data);
  const suggested = useMemo(() => {
    const list = nextQuery.data ?? [];
    if (list.length === 0) return [];
    const kindOf = new Map<string, { item: DatedExam<Exam>; kind: TicketKind }>();
    groups.thisMonth.forEach((item) => item.exam.exam_id && kindOf.set(item.exam.exam_id, { item, kind: "soon" }));
    groups.later.forEach((g) => g.items.forEach((item) => item.exam.exam_id && kindOf.set(item.exam.exam_id, { item, kind: "later" })));
    groups.tba.forEach((item) => item.exam.exam_id && kindOf.set(item.exam.exam_id, { item, kind: "tba" }));
    return list.flatMap((n) => {
      const hit = n.exam.code ? kindOf.get(n.exam.code) : undefined;
      return hit ? [{ ...hit, next: n }] : [];
    });
  }, [nextQuery.data, groups]);

  const suggestedSig = suggested.map((x) => x.next.exam.id).join(",");
  const suggestedTracked = useRef("");
  useEffect(() => {
    if (!suggestedSig || suggestedTracked.current) return; // once per visit
    suggestedTracked.current = suggestedSig;
    trackEvent("Next Exam Suggested", {
      count: suggested.length,
      exams: suggested.map((x) => x.next.exam.short_name ?? x.next.exam.name).join(","),
      with_ready_percent: suggested.filter((x) => x.next.ready_percent !== null).length,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [suggestedSig]);

  // My exams: the active enrolment first, then the rest (same order as the Learn carousel).
  const mine = useMemo(() => {
    const list = (courses?.courses ?? []).filter(Boolean) as ExamEnrollmentWithExam[];
    const active = courses?.active_course;
    const ordered = active ? [active, ...list.filter((c) => c.id !== active.id)] : list;
    return q ? ordered.filter((c) => searchText(c.exam as Exam).includes(q)) : ordered;
  }, [courses, q]);
  const allMine = (courses?.courses ?? []).filter(Boolean) as ExamEnrollmentWithExam[];

  const { caps } = useProgressCapabilities();
  const ids = allMine.map((c) => c.group_code);
  const { data: progressByCourse } = useCoursesProgressSummary(ids);
  const { data: meterByCourse, isLoading: meterLoading } = useCoursesCutoffMeter(ids, caps.cutoff_meter);

  const onStart = (exam: Exam) => open("single", exam);

  // Phase 169: with a subject picked Continue is a link (MyExamCard continueHref); only the event is left here.
  const onContinue = (c: ExamEnrollmentWithExam) => {
    if (c.stage_id) {
      trackEvent("Content Started", { source: "exams_tab", exam_name: c.exam?.short_name ?? "" });
    } else {
      openSetupSheet(c.exam as Exam, "course_card");
    }
  };

  const stories: StoryItem[] = [
    ...groups.thisMonth.map((item) => ({ item, kind: "soon" as const })),
    ...groups.later.flatMap((g) => g.items.map((item) => ({ item, kind: "later" as const }))),
    ...groups.tba.map((item) => ({ item, kind: "tba" as const })),
    ...groups.held.map((item) => ({ item, kind: "held" as const })),
  ];
  const tickets = (items: DatedExam<Exam>[], kind: TicketKind) =>
    items.map((item) => <ExamTicket key={item.exam.id} item={item} kind={kind} onStart={onStart} />);

  const loaded = !!data;
  const total = available?.length ?? 0;
  const monthCount = totalGroups.thisMonth.length;
  const nothingMatches = loaded && stories.length === 0 && mine.length === 0;

  const rootRef = useRef<HTMLDivElement | null>(null);
  /** "Add another exam": same path as tapping the first exam chip (lands under the sticky block, highlights the chip). */
  const gotoFirstGroup = () => {
    const root = rootRef.current;
    const chip = root?.querySelector<HTMLButtonElement>('[data-chip]:not([data-chip="mine"])');
    if (chip) return chip.click();
    const first = root?.querySelector<HTMLElement>('[data-band]:not([data-band="mine"])');
    if (root && first) scrollUnderStickyFilter(root, first);
  };

  // Jump chips: one per band that is on screen; the count = the items shown in it (after search + state filter).
  const laterCount = groups.later.reduce((n, g) => n + g.items.length, 0);
  const chips: JumpChip[] = [];
  if (mine.length > 0 && !(coursesLoading && !courses)) chips.push({ key: "mine", label: t("chipMine"), count: mine.length });
  if (loaded) {
    if (groups.thisMonth.length > 0) chips.push({ key: "soon", label: t("chipSoon"), count: groups.thisMonth.length });
    if (suggested.length > 0) chips.push({ key: "next", label: t("chipNext"), count: suggested.length });
    if (laterCount > 0) chips.push({ key: "later", label: t("chipLater"), count: laterCount });
    if (groups.tba.length > 0) chips.push({ key: "tba", label: t("chipTba"), count: groups.tba.length });
    if (groups.held.length > 0) chips.push({ key: "held", label: t("chipHeld"), count: groups.held.length });
  }
  const BAND_LABEL: Record<BandKey, string> = {
    mine: t("bandMine"),
    next: t("bandNext"),
    soon: t("bandSoon"),
    later: t("bandLater"),
    tba: t("bandTba"),
    held: t("bandHeld"),
  };
  /** Every section sits in its coloured band. */
  const group = (band: BandKey, node: ReactNode, key?: string) => (
    <SectionBand key={key ?? band} band={band} label={BAND_LABEL[band]}>
      {node}
    </SectionBand>
  );

  return (
    <div ref={rootRef} className="pb-20 md:pb-10" data-testid="exams-tab" data-layout="bands">
      {/* Blue header band: title + count, desktop sub-title + search, story circles */}
      <header className="bg-[var(--color-brand-dark)] pb-2.5 pt-3 md:bg-[linear-gradient(150deg,var(--color-brand-dark),color-mix(in_srgb,var(--color-brand-dark),black_35%))] md:rounded-xl md:pb-[18px] md:pt-7">
        <div className="flex items-center gap-4 px-4 md:px-9">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h1 className="heading-xlarge !font-bold text-white">{t("title")}</h1>
              {loaded && total > 0 && (
                <span className="body-xsmall rounded-full bg-white/15 px-2.5 py-0.5 !font-bold text-white md:hidden">
                  {t("countPill", { count: total })}
                </span>
              )}
            </div>
            {loaded && total > 0 && (
              <p className="body-medium hidden text-white/80 md:block">
                {monthCount > 0 ? t("subtitleMonth", { count: total, month: monthCount, days: TRIAL_DAYS }) : t("subtitle", { count: total, days: TRIAL_DAYS })}
              </p>
            )}
          </div>
          <div className="hidden w-[400px] max-w-[45%] md:block">
            <SearchBox value={query} onChange={setQuery} placeholder={t("searchPlaceholder")} />
          </div>
        </div>
        <div className="h-2.5 md:h-4" />
        {!loaded ? (
          <div className="flex gap-3 px-4 md:px-9">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex w-[72px] shrink-0 flex-col items-center gap-2">
                <Skeleton variant="circular" width={64} height={64} borderRadius="999px" />
                <Skeleton variant="text" width={48} />
              </div>
            ))}
          </div>
        ) : (
          stories.length > 0 && <ExamStories stories={stories} onStart={onStart} />
        )}
      </header>

      <div className="bg-white px-4 py-3 md:hidden">
        <SearchBox value={query} onChange={setQuery} placeholder={t("searchPlaceholder")} />
      </div>

      {/* ONE sticky block (phase 154c): section jump chips on top, the state filter below (filters stories and
          tickets). The state title is shown from md up only, to keep the block short on phones. */}
      <StickyStateFilter>
        <SectionJumpBar chips={chips} loading={!loaded} />
        <div className="px-4 pb-2.5 md:px-9 md:pb-3">
          {!data ? (
            <FiltersSkeleton />
          ) : (
            <Filters
              titleFont="hidden md:block body-small !font-semibold text-surface-gray-subtle"
              badgeFont="body-medium "
              paddingX="px-4"
              title={t("selectState")}
              borderRadius="full"
              marginX="-mx-3 px-3"
              FilterItem={stateTabs}
              onClick={setSelectedState}
            />
          )}
        </div>
      </StickyStateFilter>

      {/* My exams: hidden when the learner has none; a skeleton card only while the list first loads */}
      {coursesLoading && !courses ? (
        <div className="mt-5 px-4 md:px-9">
          <Skeleton variant="rectangular" width="100%" height={150} borderRadius={16} className="block max-w-[360px]" />
        </div>
      ) : (
        mine.length > 0 &&
        group(
          "mine",
          <ExamSection
            id="my-exams"
            title={t("myExams")}
            subtitle={t("myExamsSub")}
            icon="grad"
            tone="brand"
            count={mine.length}
            itemClass={W_MINE}
            onBand
          >
            {[
              ...mine.map((c) => (
                <MyExamCard
                  key={c.id}
                  enrollment={c}
                  progress={c.group_code ? progressByCourse?.[String(c.group_code)] : undefined}
                  meter={caps.cutoff_meter && c.group_code ? meterByCourse?.[String(c.group_code)] : undefined}
                  meterLoading={caps.cutoff_meter && meterLoading}
                  onContinue={() => onContinue(c)}
                  continueHref={c.stage_id ? courseHome(c.group_code) : undefined}
                />
              )),
              ...(stories.length > 0 && !q
                ? [
                    <button
                      key="add"
                      type="button"
                      onClick={gotoFirstGroup}
                      className="flex h-full min-h-[150px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-[var(--color-primary-soft)] bg-[var(--color-primary-bg-soft)] p-3.5 text-center"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[var(--color-primary-soft)] bg-white text-brand">
                        <Plus size={22} aria-hidden="true" />
                      </span>
                      <span className="body-large !font-bold text-brand">{t("addAnother")}</span>
                      <span className="body-xsmall text-surface-gray-subtle">{t("addAnotherHint")}</span>
                    </button>,
                  ]
                : []),
            ]}
          </ExamSection>,
        )
      )}

      {/* Calendar groups */}
      {!loaded ? (
        <div className="mt-6 flex gap-3 px-4 md:px-9">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} variant="rectangular" width="78%" height={230} borderRadius={16} className="block max-w-[340px] shrink-0" />
          ))}
        </div>
      ) : (
        <>
          {groups.thisMonth.length > 0 &&
            group(
              "soon",
              <ExamSection id="this-month" title={t("thisMonth")} subtitle={t("thisMonthSub")} icon="clock" tone="danger" count={groups.thisMonth.length} itemClass={W_SOON} onBand>
                {tickets(groups.thisMonth, "soon")}
              </ExamSection>,
            )}
          {/* Phase 159-2: exams picked for this learner from what they already know, right after "this month" */}
          {suggested.length > 0 &&
            group(
              "next",
              <ExamSection id="next-exams" title={t("nextTitle")} subtitle={t("nextSub")} icon="grad" tone="brand" count={suggested.length} itemClass={W_SOON} onBand>
                {suggested.map(({ item, kind, next }) => (
                  <ExamTicket key={item.exam.id} item={item} kind={kind} onStart={onStart} hint={<NextHint next={next} />} />
                ))}
              </ExamSection>,
            )}
          {(() => {
            const months = groups.later.map((g) => (
              <ExamSection
                key={g.key}
                id={`month-${g.key}`}
                title={dateFormatter(locale, { month: "long", year: "numeric" }).format(new Date(Date.UTC(g.year, g.month, 1)))}
                count={g.items.length}
                itemClass={W_SOON}
                subtitle={t("monthSub")}
                icon="clock"
                tone="brand"
                onBand
              >
                {tickets(g.items, "later")}
              </ExamSection>
            ));
            // All later months share ONE "Upcoming" band.
            if (!months.length) return null;
            return group("later", months);
          })()}
          {groups.tba.length > 0 &&
            group(
              "tba",
              <ExamSection id="date-tba" title={t("dateTba")} subtitle={t("dateTbaSub")} icon="bell" tone="gray" count={groups.tba.length} itemClass={W_REST} onBand>
                {tickets(groups.tba, "tba")}
              </ExamSection>,
            )}
          {groups.held.length > 0 &&
            group(
              "held",
              <ExamSection id="held" title={t("held")} subtitle={t("heldSub")} icon="refresh" tone="light" count={groups.held.length} itemClass={W_REST} onBand>
                {tickets(groups.held, "held")}
              </ExamSection>,
            )}
          {nothingMatches && (
            <p className="body-medium mt-8 px-4 text-center text-surface-gray-muted" data-testid="exams-empty">
              {t("noResults")}
            </p>
          )}
          {/* End of the bands: the scroll-spy marks the last chip once this is in view at the bottom of the page. */}
          <div data-band-end aria-hidden="true" className="h-px" />
          {/* Phase 151 (Google Play "Misleading Claims"): not a government app + where exam details come from. */}
          <p className="body-xsmall mt-6 flex items-start gap-1.5 px-4 text-surface-gray-muted md:px-9" data-testid="exams-disclaimer">
            <Info size={14} aria-hidden="true" className="mt-px shrink-0" />
            <span>{t("disclaimerShort")}</span>
          </p>
        </>
      )}

      <BuySigleCourseModal />
    </div>
  );
}

/**
 * "You are 14% ready" (only when the server had enough data) with a thin bar (exact width), plus how much of the syllabus is
 * already studied. White card with a green border on the green band; 8px radius (`rounded-lg` is 10px here) (client request, phase 159-2).
 */
function NextHint({ next }: { next: NextExam }) {
  const t = useTranslations("examType");
  const ready = next.ready_percent;
  const headline = "body-small flex items-center justify-center gap-1.5 !font-bold text-[var(--color-success-strong)]";
  return (
    <div
      className="rounded-[8px] border border-[var(--color-success)] bg-white px-3 py-2.5 text-center shadow-[0_1px_0_var(--exams-band-next-border)]"
      data-testid="next-exam-hint"
    >
      {ready !== null ? (
        <>
          <p className={headline}>
            <Sparkles size={16} aria-hidden="true" className="shrink-0" />
            {t("nextReady", { percent: ready })}
          </p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--color-success-soft)]" aria-hidden="true">
            <div className="h-full rounded-full bg-[var(--color-success)]" style={{ width: `${ready}%` }} />
          </div>
          <p className="body-xsmall mt-1.5 text-surface-gray-subtle">{t("nextOverlap", { percent: next.overlap_percent })}</p>
        </>
      ) : (
        <p className={headline}>
          <Sparkles size={16} aria-hidden="true" className="shrink-0" />
          {t("nextOverlap", { percent: next.overlap_percent })}
        </p>
      )}
    </div>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="flex items-center gap-2 rounded-2xl border-[1.5px] border-gray-200 bg-white px-3.5 py-2.5 focus-within:border-brand">
      <Search size={18} className="shrink-0 text-surface-gray-muted" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-base text-surface-gray-normal outline-none placeholder:text-surface-gray-muted"
      />
    </label>
  );
}
