"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Info, Plus, Search } from "lucide-react";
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
import { useRouter } from "@/i18n/navigation";
import { trackEvent } from "@/lib/analytics/browser";
import { groupExams, type DatedExam } from "@/lib/dashboard/examsCalendar";
import type { ExamEnrollmentWithExam } from "@/lib/dashboard/learning";
import type { Exam } from "@/types/Exam";
import { decodeJson } from "@/lib/dashboard/courseCardMeta";
import { TRIAL_DAYS } from "@/lib/status/trialDaysLeft";
import ExamSection from "./ExamSection";
import ExamStories, { type StoryItem } from "./ExamStories";
import ExamTicket, { dateFormatter, type TicketKind } from "./ExamTicket";
import MyExamCard from "./MyExamCard";
import SectionBand, { type BandKey } from "./SectionBand";
import SectionJumpBar, { type JumpChip } from "./SectionJumpBar";

/**
 * Phase 154 (Option 12 "FINAL v2 · clear coloured sections"): every section in its own tinted band with a coloured
 * edge + small label, and section jump chips (sticky on phones). The Option 11 layout (phase 145) is kept: set this
 * to false to bring it back (same data, cards and behaviour either way).
 */
const USE_SECTION_BANDS = false;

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
  const router = useRouter();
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

  const onContinue = (c: ExamEnrollmentWithExam) => {
    if (c.stage_id) {
      void (async () => {
        await trackEvent("Content Started", { source: "exams_tab", exam_name: c.exam?.short_name ?? "" });
        router.push(courseHome(c.group_code));
      })();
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
  const gotoFirstGroup = () => {
    if (USE_SECTION_BANDS) {
      // Same path as tapping the first exam-list chip (sticky-bar offset, chip highlight).
      rootRef.current?.querySelector<HTMLButtonElement>('[data-chip]:not([data-chip="mine"])')?.click();
      return;
    }
    document.querySelector("[data-exam-group]")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Jump chips: one per band that is on screen; the count = the items shown in it.
  const laterCount = groups.later.reduce((n, g) => n + g.items.length, 0);
  const chips: JumpChip[] = [];
  if (mine.length > 0 && !(coursesLoading && !courses)) chips.push({ key: "mine", label: t("chipMine"), count: mine.length });
  if (loaded) {
    if (groups.thisMonth.length > 0) chips.push({ key: "soon", label: t("chipSoon"), count: groups.thisMonth.length });
    if (laterCount > 0) chips.push({ key: "later", label: t("chipLater"), count: laterCount });
    if (groups.tba.length > 0) chips.push({ key: "tba", label: t("chipTba"), count: groups.tba.length });
    if (groups.held.length > 0) chips.push({ key: "held", label: t("chipHeld"), count: groups.held.length });
  }
  const BAND_LABEL: Record<BandKey, string> = {
    mine: t("bandMine"),
    soon: t("bandSoon"),
    later: t("bandLater"),
    tba: t("bandTba"),
    held: t("bandHeld"),
  };
  /** Band mode: wrap in the coloured band; Option 11: the old plain wrapper (`data-exam-group` for "Add another"). */
  const group = (band: BandKey, node: ReactNode, key?: string) =>
    USE_SECTION_BANDS ? (
      <SectionBand key={key ?? band} band={band} label={BAND_LABEL[band]}>
        {node}
      </SectionBand>
    ) : band === "mine" ? (
      node
    ) : (
      <div key={key ?? band} data-exam-group>
        {node}
      </div>
    );

  return (
    <div ref={rootRef} className="pb-20 md:pb-10" data-testid="exams-tab" data-layout={USE_SECTION_BANDS ? "bands" : "plain"}>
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

      <div className={USE_SECTION_BANDS ? "bg-white px-4 py-3 md:hidden" : "px-4 pt-3.5 md:hidden"}>
        <SearchBox value={query} onChange={setQuery} placeholder={t("searchPlaceholder")} />
      </div>

      {/* Phase 154: section chips. A direct child of this root (not of a space-y column): sticky on phones. */}
      {USE_SECTION_BANDS && <SectionJumpBar chips={chips} loading={!loaded} />}

      {/* State filter (kept from the old page): filters stories and tickets */}
      <div className="px-4 pt-3 md:px-9">
        {!data ? (
          <FiltersSkeleton />
        ) : (
          <Filters
            titleFont="body-small !font-semibold text-surface-gray-subtle"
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
            onBand={USE_SECTION_BANDS}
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
              <ExamSection id="this-month" title={t("thisMonth")} subtitle={t("thisMonthSub")} icon="clock" tone="danger" count={groups.thisMonth.length} itemClass={W_SOON} onBand={USE_SECTION_BANDS}>
                {tickets(groups.thisMonth, "soon")}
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
                onBand={USE_SECTION_BANDS}
              >
                {tickets(g.items, "later")}
              </ExamSection>
            ));
            // Band mode: all later months share ONE "Upcoming" band (one chip); Option 11: one wrapper per month.
            if (!months.length) return null;
            return USE_SECTION_BANDS ? group("later", months) : months.map((m, i) => group("later", m, groups.later[i].key));
          })()}
          {groups.tba.length > 0 &&
            group(
              "tba",
              <ExamSection id="date-tba" title={t("dateTba")} subtitle={t("dateTbaSub")} icon="bell" tone="gray" count={groups.tba.length} itemClass={W_REST} onBand={USE_SECTION_BANDS}>
                {tickets(groups.tba, "tba")}
              </ExamSection>,
            )}
          {groups.held.length > 0 &&
            group(
              "held",
              <ExamSection id="held" title={t("held")} subtitle={t("heldSub")} icon="refresh" tone="light" count={groups.held.length} itemClass={W_REST} onBand={USE_SECTION_BANDS}>
                {tickets(groups.held, "held")}
              </ExamSection>,
            )}
          {/* End of the bands: the scroll-spy marks the last chip once this is in view at the bottom of the page. */}
          {USE_SECTION_BANDS && <div data-band-end aria-hidden="true" className="h-px" />}
          {nothingMatches && (
            <p className="body-medium mt-8 px-4 text-center text-surface-gray-muted" data-testid="exams-empty">
              {t("noResults")}
            </p>
          )}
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
