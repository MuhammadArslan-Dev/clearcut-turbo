"use client";

/**
 * Desktop layout shared by Chapter Tests, Sectional Tests and Full-length Papers (phases 193 and 194,
 * client-approved design "HSSC CET Group D Test Dashboard"). Presentation only: each tab keeps its query,
 * its store writes and every handler and hands them in. Phones keep their row cards; only the Up next card
 * (`ChapterUpNextCard`) is shared with them.
 */

import React, { useEffect, useId, useState } from "react";
import StatusChip from "@/components/ui/cards/preparation/chapter-list/StatusChip";
import { useTranslations } from "next-intl";
import Text from "@clearcut/ui/text";
import { Button } from "@clearcut/ui/button";
import SectionSwitchUI from "@/components/ui/tabs/SectionSwitchUI";
import type { TabItem } from "@/components/ui/tabs/TabSwitch";
import ProgressBar from "@/components/ui/ProgressBar";
import ProgressRing from "@/components/ui/ProgressRing";
import TopicComingSoon from "@/components/features/preparation/components/TopicComingSoon";
import PaywallFloatingWidget from "@/components/features/PayWalls/PaywallFloatingWidget";
import FreeCreditsSidebarCard from "@/components/features/free-credits/FreeCreditsSidebarCard";
import { ChevronIcon, PenIcon } from "@/components/ui/icons";
import SandTimerIcon from "@/components/ui/icons/sand-timer-icon";
import TickIcon from "@/components/ui/icons/tick-icon";
import type { ChapterItem, SectionalTestItem } from "@/lib/tests/getExam";
import { ChangePaperButton } from "./FullTest";
import { useIsMobile } from "@/hooks/useIsMobile";
import AnimatedCollapse from "@/components/ui/AnimatedCollapse";
import { Skeleton } from "@/components/ui/skeleton";

/** Every chapter test is shown as 10 minutes (same value the row card has always shown). */
export const CHAPTER_TEST_MINUTES = 10;

/** A chapter (Chapter Tests) or a section (Sectional Tests): a named group of tests. */
export type TestGroup = Pick<ChapterItem, "id" | "tests">;

export interface UpNext<G extends TestGroup = ChapterItem> {
  test: SectionalTestItem;
  chapter: G;
}

/** What the Up next card shows. `groupId` is null when the tab has no groups (Full-length). */
export interface UpNextView {
  groupId: number | null;
  title: string;
  questions: number;
  minutes: number;
  /** An unfinished attempt exists: the button says Resume. */
  resume: boolean;
}

interface Props<G extends TestGroup> {
  /** Subject tabs (Chapter Tests only). Omit for tabs without them. */
  sectionItems?: TabItem[];
  activeTab?: string | null;
  onTabChange?: (id: string) => void;
  /** Re-mounts the groups (and resets which one is open) when the subject changes. */
  selectedSectionId?: number | string | null;
  /** Name of the selected subject, shown next to "Up next". */
  subjectName?: string;
  groups: G[];
  groupName: (group: G) => string;
  upNextView: UpNextView | null;
  onUpNext: () => void;
  showFreeCredits: boolean;
  renderTestCard: (test: SectionalTestItem, group: G) => React.ReactNode;
  /** Heading of the list card, e.g. "Your chapters". */
  listTitle: string;
  /** Tabs without groups (Full-length): the tiles, already rendered, replace the group list. */
  flat?: { tiles: React.ReactNode[]; done: number; total: number };
}

const countDone = (tests: SectionalTestItem[]) => tests.filter((t) => t.is_attempted).length;

/** The recommended test only counts as "up next" while there is something left to do (or an attempt to resume). */
export const pendingUpNext = <G extends TestGroup>(upNext: UpNext<G> | null): UpNext<G> | null =>
  upNext && (!upNext.test.is_attempted || !!upNext.test.resume_attempt_uuid) ? upNext : null;

/** Opens a group and brings it into view. `n` changes on every request so the same group can be asked twice. */
export interface LocateRequest {
  id: number;
  n: number;
}

export function scrollToChapter(id: number, kind: "chapter" | "section" = "chapter") {
  // Next frame: the panel has been asked to open, so the header is already where it will stay.
  requestAnimationFrame(() =>
    document
      .getElementById(`test-series-${kind}-${id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" }),
  );
}

export default function ChapterTestDesktop<G extends TestGroup>({
  sectionItems,
  activeTab,
  onTabChange,
  selectedSectionId,
  subjectName = "",
  groups,
  groupName,
  upNextView,
  onUpNext,
  showFreeCredits,
  renderTestCard,
  listTitle,
  flat,
}: Props<G>) {
  const allTests = flat ? [] : groups.flatMap((c) => c.tests);
  const total = flat ? flat.total : allTests.length;
  const done = flat ? flat.done : countDone(allTests);
  const [locate, setLocate] = useState<LocateRequest | null>(null);

  return (
    <div className="flex flex-col gap-4 pb-4">
      {showFreeCredits && (
        <div className="rounded-xl border border-gray-200 bg-white px-5 py-4">
          <FreeCreditsSidebarCard divider={false} />
        </div>
      )}

      {total > 0 && (
        <ChapterUpNextCard
          view={upNextView}
          subjectName={subjectName}
          done={done}
          total={total}
          onStart={onUpNext}
          onLocate={(id) => setLocate((prev) => ({ id, n: (prev?.n ?? 0) + 1 }))}
        />
      )}

      {/* ── Subject tabs (unchanged) ── */}
      {sectionItems && onTabChange && (
        <div className="border-b border-gray-200">
          <SectionSwitchUI
            appearance="underline"
            layoutId="chapter-test-section-tab"
            items={sectionItems}
            active={activeTab ?? null}
            changeSection={onTabChange}
          />
        </div>
      )}

      {/* ── One list card: heading, then the rows (client design) ── */}
      <div className="rounded-[10px] border border-gray-200 bg-white">
        <div className="px-5 py-4">
          <Text as="h2" variant="heading-medium" weight="semibold" className="!text-surface-gray-normal">
            {listTitle}
          </Text>
        </div>

        {flat ? (
          flat.tiles.length === 0 ? (
            <div className="border-t border-gray-200 py-8"><TopicComingSoon kind="tests" /></div>
          ) : (
            <div className="grid grid-cols-2 gap-x-8 border-t border-gray-200 px-5 pb-2 pt-1">{flat.tiles}</div>
          )
        ) : groups.length === 0 ? (
          <div className="border-t border-gray-200 py-8"><TopicComingSoon kind="tests" /></div>
        ) : (
          <ChapterGroups
            key={selectedSectionId ?? "none"}
            groups={groups}
            groupName={groupName}
            renderTestCard={renderTestCard}
            nextGroupId={upNextView?.groupId ?? null}
            locate={locate}
          />
        )}
      </div>

      <div className="mx-auto w-full max-w-[560px]">
        <PaywallFloatingWidget />
      </div>

      <div className="sticky bottom-2 z-20 flex w-full justify-center">
        <ChangePaperButton />
      </div>
    </div>
  );
}

/**
 * "Up next" card with the progress ring. Desktop: one row. Phone: info and ring on top, the Start button
 * full width underneath. `view` null means nothing is left to do. The callers do not mount the card when
 * there are no tests at all.
 */
export function ChapterUpNextCard({
  view,
  subjectName = "",
  done,
  total,
  onStart,
  onLocate,
}: {
  view: UpNextView | null;
  subjectName?: string;
  done: number;
  total: number;
  onStart: () => void;
  /** Tapping the text part of the card opens that group and scrolls to it (tabs with groups only). */
  onLocate?: (groupId: number) => void;
}) {
  const t = useTranslations("testListContent");
  const isMobile = useIsMobile();

  const locate = view && view.groupId !== null && onLocate ? () => onLocate(view.groupId as number) : null;

  return (
    <section
      className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-xl border border-l-4 border-gray-300 border-l-brand bg-white p-4 md:flex-nowrap md:p-5"
      data-testid="chapter-tests-up-next"
    >
      <div
        className={`flex min-w-0 flex-1 basis-[55%] flex-col gap-2 md:basis-auto ${locate ? "cursor-pointer" : ""}`}
        {...(locate
          ? {
              role: "button",
              tabIndex: 0,
              onClick: locate,
              onKeyDown: (e: React.KeyboardEvent) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  locate();
                }
              },
            }
          : {})}
      >
        {view ? (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <span className="body-medium w-fit shrink-0 rounded-full bg-[var(--color-primary-subtle)] px-3 py-0.5 !font-semibold text-brand">
                {t("chapterPage.upNext")}
              </span>
              {subjectName && (
                <span className="body-medium truncate text-surface-gray-muted">{subjectName}</span>
              )}
            </div>
            <h2 className="heading-medium md:heading-large !font-semibold text-surface-gray-normal">{view.title}</h2>
            <div className="hidden flex-wrap items-center gap-x-5 gap-y-1 md:flex">
              <Meta icon={<PenIcon variant="pen-scale" size={16} />}>
                {t("chapterPage.questionsCount", { count: view.questions })}
              </Meta>
              <Meta icon={<SandTimerIcon size={16} />}>
                {t("chapterPage.minutesCount", { time: view.minutes })}
              </Meta>
              <Meta icon={<TickIcon size={16} color="var(--icon-gray-muted)" variant="double" />}>
                {t("testSeries.noNegativeMarking")}
              </Meta>
            </div>
            <p className="body-medium m-0 text-surface-gray-muted">{t("chapterPage.upNextHint")}</p>
          </>
        ) : (
          <Text as="h2" variant="heading-medium" weight="semibold" className="!text-surface-gray-normal">
            {t("chapterPage.allDone")}
          </Text>
        )}
      </div>

      {view && (
        <Button
          size="lg"
          sx={{ borderRadius: "50px" }}
          className="order-3 w-full shrink-0 md:order-none md:w-auto md:!px-8"
          onClick={onStart}
        >
          <div className="flex items-center justify-center gap-2">
            <span className="whitespace-nowrap">
              {view.resume ? t("sectionalTestAttempts.resume") : t("testCard.startTest")}
            </span>
            <ChevronIcon size={20} type="double" variant="right" color="white" />
          </div>
        </Button>
      )}

      <div className="order-2 flex shrink-0 flex-col items-center gap-1 pl-2 md:order-none">
        <ProgressRing completed={done} total={total} size={isMobile ? 68 : 84} />
        <span className="body-medium hidden text-surface-gray-subtle md:block">{t("chapterPage.done")}</span>
      </div>
    </section>
  );
}

/**
 * Loading placeholder for all three tabs, same shape as the loaded page: Up next card, optional subject
 * tabs, then group headers with tiles (desktop) or row cards (phone). `grouped` false = one flat grid.
 */
export function TestListSkeleton({ tabs = false, grouped = true }: { tabs?: boolean; grouped?: boolean }) {
  // One test row: number circle, name, button. Two per line on desktop.
  const row = (
    <div className="flex items-center gap-3 border-b border-gray-200 py-2.5">
      <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
      <Skeleton className="h-5 flex-1 rounded-md" />
      <Skeleton className="h-8 w-24 shrink-0 rounded-full" />
    </div>
  );
  return (
    <div className="flex animate-pulse flex-col gap-4 px-3 pb-4 md:px-0">
      <div className="flex items-center gap-5 rounded-xl border border-l-4 border-gray-300 border-l-brand bg-white p-4 md:p-5">
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-3/4 rounded-md" />
          <Skeleton className="h-4 w-1/2 rounded-md" />
        </div>
        <Skeleton className="hidden h-11 w-36 rounded-full md:block" />
        <Skeleton className="h-[68px] w-[68px] rounded-full md:h-[84px] md:w-[84px]" />
      </div>
      {tabs && (
        <div className="flex gap-6 border-b border-gray-200 py-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-5 w-24 rounded-md" />
          ))}
        </div>
      )}
      <div className="rounded-[10px] border border-gray-200 bg-white">
        <div className="px-5 py-4">
          <Skeleton className="h-6 w-40 rounded-md" />
        </div>
        {grouped ? (
          [1, 2, 3, 4].map((g) => (
            <div key={g} className="border-t border-gray-200">
              <div className="flex items-center gap-4 px-5 py-3">
                <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
                <Skeleton className="h-5 w-40 rounded-md" />
                <span className="flex-1" />
                <Skeleton className="hidden h-2 w-[200px] rounded-full md:block" />
                <Skeleton className="h-4 w-14 rounded-md" />
              </div>
              {g === 1 && (
                <div className="grid grid-cols-1 gap-x-8 gap-y-1.5 pb-2 pl-5 pr-5 pt-1.5 md:grid-cols-2 md:pl-10">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <React.Fragment key={i}>{row}</React.Fragment>
                  ))}
                </div>
              )}
            </div>
          ))
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-1.5 border-t border-gray-200 px-5 pb-2 pt-1.5 md:grid-cols-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <React.Fragment key={i}>{row}</React.Fragment>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Meta({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="body-medium flex items-center gap-1.5 text-surface-gray-muted">
      {icon}
      {children}
    </span>
  );
}

function ChapterGroups<G extends TestGroup>({
  groups: chapters,
  groupName: chapterName,
  renderTestCard,
  nextGroupId: nextChapterId,
  locate,
}: Pick<Props<G>, "groups" | "groupName" | "renderTestCard"> & {
  nextGroupId: number | null;
  locate: LocateRequest | null;
}) {
  const t = useTranslations("testListContent");
  const baseId = useId();

  // First chapter that still has something to attempt starts open; the rest are collapsed
  // (closed groups are not mounted at all, so the page stays light).
  const [open, setOpen] = useState<Set<number>>(() => {
    const first = chapters.find((c) => c.tests.some((x) => !x.is_attempted)) ?? chapters[0];
    return new Set(first ? [first.id] : []);
  });

  // "Up next" card tapped: open that chapter and bring it into view.
  useEffect(() => {
    if (!locate) return;
    setOpen((prev) => (prev.has(locate.id) ? prev : new Set(prev).add(locate.id)));
    scrollToChapter(locate.id);
  }, [locate]);

  const toggle = (id: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col">
      {chapters.map((chapter) => {
        const isOpen = open.has(chapter.id);
        const done = countDone(chapter.tests);
        const total = chapter.tests.length;
        const panelId = `${baseId}-${chapter.id}`;
        // Required tests first, extra practice after (the grid no longer separates them in two blocks).
        const ordered = [
          ...chapter.tests.filter((x) => x.is_mandatory),
          ...chapter.tests.filter((x) => !x.is_mandatory),
        ];

        return (
          <section
            key={chapter.id}
            id={`test-series-chapter-${chapter.id}`}
            className="scroll-mt-28 border-t border-gray-200"
          >
            <h3 className="m-0">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(chapter.id)}
                className="flex w-full cursor-pointer items-center gap-4 px-5 py-3 text-left"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                    total > 0 && done === total
                      ? "border-[var(--color-success)] bg-[var(--color-success)]"
                      : done > 0
                        ? "border-brand bg-brand"
                        : "border-gray-300 bg-white"
                  }`}
                >
                  {done > 0 && <TickIcon size={14} color="white" />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex items-center gap-2">
                    <Text as="span" variant="heading-small" weight="semibold" className="!text-surface-gray-normal">
                      {chapterName(chapter)}
                    </Text>
                    {chapter.id === nextChapterId && (
                      <StatusChip
                        variant="filled"
                        tone="info"
                        label={t("chapterPage.nextBadge")}
                        className="!bg-brand !text-white"
                      />
                    )}
                  </span>
                </span>
                <span className="flex w-[300px] shrink-0 items-center gap-3">
                  <span className="flex-1">
                    <ProgressBar
                      completed={done}
                      total={total}
                      height={8}
                      showLabel={false}
                      color="var(--color-brand)"
                      backgroundColor="var(--color-border-gray-subtle)"
                    />
                  </span>
                  <span className="body-medium w-[88px] whitespace-nowrap text-right text-surface-gray-subtle">
                    {isOpen ? t("chapterPage.ofDone", { done, total }) : `${done} / ${total}`}
                  </span>
                </span>
                <span
                  className={`flex transition-transform duration-300 motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`}
                >
                  <ChevronIcon size={20} variant="down" color="var(--icon-gray-normal)" />
                </span>
              </button>
            </h3>

            <AnimatedCollapse open={isOpen} id={panelId}>
              <div className="grid grid-cols-2 gap-x-8 gap-y-1.5 pb-2 pl-10 pr-5 pt-1.5">
                {ordered.map((test) => renderTestCard(test, chapter))}
              </div>
            </AnimatedCollapse>
          </section>
        );
      })}
    </div>
  );
}
