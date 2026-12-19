"use client";

import { useEffect, useMemo, useRef } from "react";
import { useCourseHome } from "@/hooks/course/useCourseHome";
import dynamic from "next/dynamic";
import { useQueryClient } from "@tanstack/react-query";
import MyCourseCard from "./MyCourseCard";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperClass } from "swiper";
import { Pagination } from "swiper/modules";
import { useSwiperCourseStore } from "@/store/dashboard/useSwiperCourseStore";

import "swiper/css";
import "swiper/css/pagination";
import AcademyHeader from "@/components/features/academy/AcademyHeader";

import { useCourseStore } from "@/store/course/useCourseStore";
import {
  ExamEnrollmentWithExam,
  MyCoursesResponse,
} from "@/lib/dashboard/learning";
import { MyCourseCardSkeleton } from "./MyCourseCardSkeleton";
import { ExamMetadata } from "@/types/Exam";
import { Link } from "@/i18n/navigation";
import { useLinkPrefetch } from "@/hooks/useAllowPrefetch";
import { useTranslations } from "next-intl";
import { trackEvent } from "@/lib/analytics/browser";
import { ChevronRight } from "lucide-react";
import { Button } from "@clearcut/ui/button";
import { usePaywallsStore } from "../../PayWalls/usePaywallsStore";
import { useCoursesProgressSummary } from "@/hooks/course/useCourseProgressSummary";
import type { CourseProgressSummary } from "@/lib/dashboard/userInteractions";
import { useCoursesCutoffMeter } from "@/hooks/course/useCoursesCutoffMeter";
import { useProgressCapabilities } from "@/components/features/preparation/hooks/useProgressCapabilities";
import type { CutoffMeterSummary } from "@/lib/dashboard/cutoffMeter";
import { daysToExam, levelName, paperName } from "@/lib/dashboard/courseCardMeta";
import { prefetchLevels } from "@/hooks/onboarding/useLevels";
import { MY_COURSES_KEY } from "@/hooks/course/useMyActiveCourses";
import { useSlowLoad } from "@/hooks/useSlowLoad";
import SlowLoadNotice from "@/components/ui/SlowLoadNotice";
import SetupChecklist, { SetupBadge } from "@/components/features/setup-first/SetupChecklist";
import { openSetupSheet, useSetupFirst, useSetupFirstStore } from "@/components/features/setup-first/useSetupFirstStore";
import type { MyCOurseCardProps } from "./MyCourseCard";

// These modals are only ever visible after a user action (edit/buy/payment
// result) — loading them as separate chunks instead of bundling them into
// every /dashboard pageload trims the initial JS payload for the
// highest-traffic page in the app.
const EditCourseModal = dynamic(
  () => import("@/components/modals/course/edit-course-modal/edit-course-modal"),
  { ssr: false },
);
const BuySigleCourseModal = dynamic(
  () => import("@/components/modals/course/buy-sigle-course/buy-sigle-course-modal"),
  { ssr: false },
);
const FullCoursePaymentModal = dynamic(
  () => import("@/components/modals/payment/full-course-payment-modal"),
  { ssr: false },
);
const PaymentSuccessModal = dynamic(
  () => import("@/components/modals/payment/success/payment-success-modal"),
  { ssr: false },
);
const PaymentFailedModal = dynamic(
  () => import("@/components/modals/payment/failed/payment-failed-modal"),
  { ssr: false },
);
const PaymentFailedWarningModal = dynamic(
  () => import("@/components/modals/payment/failed-warning/payment-failed-warning-modal"),
  { ssr: false },
);
const MainPaywall = dynamic(() => import("../../PayWalls/MainPaywall"), {
  ssr: false,
});

function CourseSlideCard({
  exam,
  progress,
  meter,
  meterLoading,
  onContinue,
  continueHref,
  unlockHref,
  statusHref,
  onEdit,
  onUnlock,
  onStatusClick,
  hideBuyOnMobile,
  hideBuy,
  part,
  setup,
}: {
  exam: ExamEnrollmentWithExam;
  // Passed in from MyCoursesWrapTwo's single batched query — this card used
  // to run its own per-course request (N+1, Sentry CLEARCUTOFF-NEXTJS-APP-56).
  progress?: CourseProgressSummary;
  /** Cutoff Meter (phase 98); undefined = unavailable → legacy bars. */
  meter?: CutoffMeterSummary;
  meterLoading?: boolean;
  onContinue: () => void;
  /** Phase 169: link targets (see MyCourseCard). */
  continueHref?: string;
  unlockHref?: string;
  statusHref?: string;
  onEdit: () => void;
  onUnlock?: () => void;
  onStatusClick?: () => void;
  hideBuyOnMobile?: boolean;
  hideBuy?: boolean;
  part?: "all" | "buy";
  /** Phase 122: the "finish setup" props (checklist, badge, CTA text). */
  setup?: Pick<MyCOurseCardProps, "setupSlot" | "headerBadge" | "continueText">;
}) {
  return (
    <MyCourseCard
      {...setup}
      cardClasses="!rounded-2xl !md:rounded-xl h-full flex flex-col"
      bgColor="bg-[#0053A2]"
      price={exam.exam.price}
      badge={exam.status}
      trialStartedAt={exam.created_at}
      examShortName={exam.exam?.short_name}
      courseName={`${exam.exam?.short_name} Exam`}
      logo={exam.exam?.logo_url}
      levelName={levelName(exam.metadata)}
      courseId={exam.group_code}
      enrollment={exam}
      paperName={paperName(exam.metadata)}
      daysToExam={daysToExam(exam.exam?.metadata)}
      meter={meter}
      meterLoading={meterLoading}
      maxWidth="400px"
      topics={{
        completed: progress?.chapters_completed ?? 0,
        total: progress?.chapters_total ?? 0,
      }}
      tests={{
        completed: progress?.tests_attempted ?? 0,
        total: progress?.tests_total ?? 0,
      }}
      continueClick={onContinue}
      continueHref={continueHref}
      needsSubjects={!exam.stage_id}
      editClick={onEdit}
      unlockClick={onUnlock}
      unlockHref={unlockHref}
      statusClick={onStatusClick}
      statusHref={statusHref}
      hideBuyOnMobile={hideBuyOnMobile}
      hideBuy={hideBuy}
      part={part}
    />
  );
}

export default function MyCoursesWrapTwo({
  data,
  activeCourse,
  allCourses,
  isLoading,
  hideTitle = false,
  belowCard,
}: {
  allCourses?: ExamEnrollmentWithExam[] | [null];
  activeCourse?: ExamEnrollmentWithExam | null;
  data?: MyCoursesResponse | null;
  isLoading?: boolean;
  /** Learn page (Design #11 polish): no "My Courses" heading above the card. Default false = unchanged. */
  hideTitle?: boolean;
  /**
   * Phase 155 (Learn "Option 12" + payment "Option 7"): content shown INSIDE the blue block, under the course card
   * (the Learn page's plan ticket). Default none = unchanged.
   * A function is rendered per place (client 2026-12-08, "dono move karein, dots dono cards ke neeche"):
   * on phones INSIDE each course slide, `(course, "slide")`, so the card and its widget swipe as one unit and the
   * dots sit under both; from md up once under the card, `(undefined, "desktop")` (undefined = the widget's own
   * course). A plain node keeps the old behaviour (once, under the carousel).
   */
  belowCard?:
    | React.ReactNode
    | ((course: ExamEnrollmentWithExam | undefined, place: "slide" | "desktop") => React.ReactNode);
}) {
  const open = useCourseStore((s) => s.open);
  const queryClient = useQueryClient();
  const setFocusedCourse = useSwiperCourseStore((s) => s.setFocusedCourse);
  const setOnAddExamSlide = useSwiperCourseStore((s) => s.setOnAddExamSlide);
  const resetFocusedCourse = useSwiperCourseStore((s) => s.reset);

  // Always reset when the component unmounts (user leaves dashboard).
  useEffect(() => () => resetFocusedCourse(), []);

  const slideFooter = typeof belowCard === "function" ? belowCard : undefined;
  // Mobile Swiper instance: with a per-slide footer the track takes the ACTIVE slide's height (autoHeight), so a
  // short slide (paid course, no plan ticket) leaves no gap above the dots.
  const swiperRef = useRef<SwiperClass | null>(null);
  const t = useTranslations();
  const { isOpen, mode, open: openPaywall } = usePaywallsStore();

  // Phase 122: "finish setup". Only for a learner with no level in any enrolment; for everyone else this is undefined
  // and the card renders as before.
  const setupActive = useSetupFirst();
  const drafts = useSetupFirstStore((s) => s.drafts);
  const setupFor = (course?: ExamEnrollmentWithExam | null) => {
    if (!course || course.stage_id || !setupActive) return undefined;
    const draft = course.exam?.id != null ? drafts[String(course.exam.id)] : undefined;
    return {
      setupSlot: <SetupChecklist examName={course.exam?.short_name ?? ""} draft={draft} />,
      headerBadge: <SetupBadge />,
      continueText: (
        <>
          {draft?.paperHasSubjects ? t("myCourses.setup.selectSubject") : t("myCourses.setup.selectPaper")}
          <small className="ml-2 body-small !font-medium opacity-85">{t("myCourses.setup.aboutOneMin")}</small>
        </>
      ),
    };
  };

  // ✅ Stable exam object
  const exam = useMemo(() => activeCourse?.exam, [activeCourse?.exam]);

  const linkPrefetch = useLinkPrefetch();
  const courseHome = useCourseHome();

  // "Trial Ended" pill → payment, tagged so the funnel can tell it apart
  // from the Buy button (CC-111). Only once a subject is picked, like Buy.
  // Buy / renew for a trial course (same tracking + route as before). Used by
  // the card (desktop) and by the mobile Buy widget under the carousel.
  // Phase 169: Buy / renew is a link (MyCourseCard `unlockHref`); `unlockFor` keeps only the side effect.
  const unlockFor = (exam: ExamEnrollmentWithExam) =>
    !exam.stage_id || exam.status === "active"
      ? undefined
      : () => {
          trackEvent("Purchase Intent Initiated", {
            entry_point: "learn_dashboard",
            product_id: exam.exam?.short_name!,
          });
        };
  const unlockHrefFor = (exam?: ExamEnrollmentWithExam | null) =>
    !exam || !exam.stage_id || exam.status === "active"
      ? undefined
      : `/payment/initiated?exam_id=${exam.group_code}&course_name=${exam.exam?.short_name}&source=my_courses_card_clicked`;

  const trialEndedClick = (enrollment?: ExamEnrollmentWithExam | null) =>
    (enrollment?.status === "trial_end" || enrollment?.status === "expired") && enrollment.stage_id
      ? () => {
          trackEvent("Purchase Intent Initiated", {
            entry_point: "trial_ended_badge",
            product_id: enrollment.exam?.short_name ?? "",
          });
        }
      : undefined;
  // A bought plan that ran out is "plan_ended" (its own headline, CC-74).
  const trialEndedHref = (enrollment?: ExamEnrollmentWithExam | null) =>
    (enrollment?.status === "trial_end" || enrollment?.status === "expired") && enrollment.stage_id
      ? `/payment/initiated?exam_id=${enrollment.group_code}&course_name=${enrollment.exam?.short_name}&source=${enrollment.status === "expired" ? "plan_ended" : "trial_ended"}`
      : undefined;

  const metaData: ExamMetadata =
    typeof exam?.metadata === "string"
      ? JSON.parse(exam?.metadata)
      : (exam?.metadata ?? {});

  const courses = allCourses ?? [];
  const activeExam = activeCourse;

  // Mobile swiper: show the card skeleton until the course slides exist. The
  // old `isLoading || (… && <Skeleton/>)` rendered `true` (nothing) while
  // loading, so only the "Add Exam" slide showed and the real card then pushed
  // the page down ~450px — CLS 0.78 at 390px (CC-116). `isLoading` is
  // LearnPage's isFetching, so it can't be the gate on its own (a background
  // refetch would add a skeleton slide next to the real ones); the list is
  // also filled one render after the data lands (useMyActiveCourses' effect).
  const showSlideSkeleton =
    courses.length === 0 && (!data || isLoading || (data.courses?.length ?? 0) > 0);

  // No course data yet after 10 s (slow network or a failed request): say
  // so and offer Try again (CC-152). `!data`, not `!exam` — a student with
  // no course yet has data and must not see it.
  const { slow: coursesSlow, retry: retryCourses } = useSlowLoad(!data, "learn", [MY_COURSES_KEY]);

  const orderedCourses = activeExam
    ? [activeExam, ...courses.filter((course) => course?.id !== activeExam.id)]
    : courses;
  // Warm the "New Exam Enrollment" modal's data ahead of the click. That
  // modal (and EditCourseModal) are next/dynamic-loaded on this page on
  // purpose (see the imports above) to keep this high-traffic page's initial
  // bundle small, but that meant `useLevels` previously only started
  // fetching after the modal's chunk had already downloaded and mounted —
  // a chunk-then-fetch waterfall that was the actual source of the modal
  // feeling slow. Prefetching here runs that request in parallel with (well
  // before) any click, for every course that still needs a paper/subject
  // pick — exactly the courses `continueClick`/`onContinue` below would open
  // this modal for. See useLevels.ts's prefetchLevels for the full story.
  // orderedCourses is a new array every render — key the memo below off this
  // plain string instead so it only recomputes when a course id or its
  // stage_id actually changes.
  const coursesSelectionFingerprint = courses
    .map((c) => `${c?.id}:${c?.stage_id}`)
    .join(",");

  const examIdsNeedingSelection = useMemo(
    () =>
      Array.from(
        new Set(
          orderedCourses
            .filter((course) => course && !course.stage_id && course.exam?.id)
            .map((course) => course!.exam!.id),
        ),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeExam?.id, activeExam?.stage_id, coursesSelectionFingerprint],
  );

  useEffect(() => {
    examIdsNeedingSelection.forEach((examId) => {
      prefetchLevels(queryClient, examId);
    });
  }, [examIdsNeedingSelection, queryClient]);

  // ONE request for every card's progress (was one per card — N+1).
  const { data: progressByCourse } = useCoursesProgressSummary(
    orderedCourses.map((course) => course?.group_code),
  );
  const progressSummary = activeCourse?.group_code
    ? progressByCourse?.[activeCourse.group_code]
    : undefined;

  // Cutoff Meter (phase 98): ONE request for every card, and none at all while
  // the backend has the meter off — the cards then keep the legacy bars (D1).
  const { caps } = useProgressCapabilities();
  const meterOn = caps.cutoff_meter;
  const { data: meterByCourse, isLoading: meterLoading } = useCoursesCutoffMeter(
    orderedCourses.map((course) => course?.group_code),
    meterOn,
  );
  const meterFor = (groupCode?: string | number | null) =>
    meterOn && groupCode ? meterByCourse?.[String(groupCode)] : undefined;

  // autoHeight only re-measures on slide change / resize / DOM mutation. A slide can also change height on its own
  // (meter data landing, the plan ticket appearing, fonts, Hindi/Marathi wrapping): re-measure the active slide then,
  // so the dots and the content below never sit on top of, or far below, the visible cards.
  const slideCount = orderedCourses.length + (showSlideSkeleton ? 1 : 0);
  const hasSlideFooter = !!slideFooter;
  useEffect(() => {
    const swiper = swiperRef.current;
    if (!hasSlideFooter || !swiper || swiper.destroyed || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (!swiper.destroyed) swiper.updateAutoHeight();
    });
    Array.from(swiper.wrapperEl?.children ?? []).forEach((slide) => ro.observe(slide));
    return () => ro.disconnect();
  }, [hasSlideFooter, slideCount]);

  // ✅ Shared card props (no duplication)
  const cardProps = {
    bgColor: "bg-[#0053A2] !important",
    price: exam?.price,
    badge: activeExam?.status,
    trialStartedAt: activeExam?.created_at,
    examShortName: exam?.short_name,
    courseName: `${exam?.short_name} Exam`,
    logo: exam?.logo_url,
    levelName: levelName(activeExam?.metadata),
    courseId: activeExam?.group_code,
    enrollment: activeExam,
    paperName: paperName(activeExam?.metadata),
    daysToExam: daysToExam(exam?.metadata),
    meter: meterFor(activeExam?.group_code),
    meterLoading: meterOn && meterLoading,

    topics: {
      completed: progressSummary?.chapters_completed ?? 0,
      total: progressSummary?.chapters_total ?? 0,
    },
    tests: {
      completed: progressSummary?.tests_attempted ?? 0,
      total: progressSummary?.tests_total ?? 0,
    },

    maxWidth: "350px",

    needsSubjects: !activeExam?.stage_id,
    // Phase 169: with a subject picked "Continue" is a link; without one it opens the setup sheet (no href).
    continueClick: activeExam?.stage_id
      ? () => {
          trackEvent("Content Started", {
            source: "learn_dashboard",
            exam_name: exam?.short_name!,
          });
        }
      : () => openSetupSheet(exam!, "course_card"),
    continueHref: activeExam?.stage_id ? courseHome(activeExam?.group_code) : undefined,
    ...setupFor(activeExam),

    editClick: async () => {
      await trackEvent("Exam Edit Started", {
        exam_name: "REET_2025",
      });
      open("edit", exam!);
    },

    // No subject selected yet (new user, stage_id null) → only "Continue
    // Learning" should show, so this stays undefined until they've picked one.
    unlockClick: activeExam ? unlockFor(activeExam) : undefined,
    unlockHref: unlockHrefFor(activeExam),
    statusClick: trialEndedClick(activeExam),
    statusHref: trialEndedHref(activeExam),
    // unlockClick:
    //   activeExam?.status === "active"
    //     ? null
    //     : () => openPaywall("main-paywall", exam!, "my_courses_card_clicked"),
  };

  return (
    <section className="space-y-3">
      <div className="bg-[#0053A2] px-5 h-full pb-1 pt-4 md:p-4 md:rounded-md flex flex-col md:gap-3">
        <AcademyHeader className="mb-3 md:mb-0" />
        {!hideTitle && (
          <div className="heading-large !font-semibold text-white">
            {t("myCourses.title")}
          </div>
        )}

        {/* 📱 MOBILE */}
        <div className="md:hidden">
          <Swiper
            modules={[Pagination]}
            pagination={{ clickable: true }}
            spaceBetween={20}
            slidesPerView={1}
            // Per-slide footer: the track is as tall as the slide on screen (animated with the swipe), so the dots stay
            // directly under the plan ticket, or under the card on a slide that has none. Without one: unchanged.
            autoHeight={!!slideFooter}
            onSwiper={(swiper: SwiperClass) => {
              swiperRef.current = swiper;
            }}
            className="!pt-4 !pb-7 !-mx-5 !px-5 !h-full"
            onSlideChange={(swiper: SwiperClass) => {
              // The trailing "Add Exam" slide sits after every course slide.
              const onAddExamSlide = swiper.activeIndex >= orderedCourses.length;
              setOnAddExamSlide(onAddExamSlide);

              const realCourse = (orderedCourses[swiper.activeIndex] ?? null) as ExamEnrollmentWithExam | null;
              // If user is back on the default active course slide or on the
              // "Add Exam" slide, clear the override so widgets revert to normal.
              if (!realCourse || realCourse.id === activeCourse?.id) {
                setFocusedCourse(null);
              } else {
                setFocusedCourse(realCourse);
              }
            }}
          >
            {showSlideSkeleton && (
              <SwiperSlide className={slideFooter ? "!h-auto" : "!h-full"}>
                <MyCourseCardSkeleton />
              </SwiperSlide>
            )}
            {orderedCourses.map((exam, index) => (
              // !h-auto + !self-start (the swiper wrapper centres items): every card starts at the same top, at its own height —
              // stretching to the tallest left paid cards (fewer buttons) half empty (user, 2026-11-11). Same top = the meter does not jump on swipe.
              <SwiperSlide key={exam?.id ?? index} className="!h-auto !self-start">
                {exam && (
                  <CourseSlideCard
                    exam={exam}
                    progress={exam.group_code ? progressByCourse?.[exam.group_code] : undefined}
                    meter={meterFor(exam.group_code)}
                    meterLoading={meterOn && meterLoading}
                    onContinue={() => {
                      if (exam.stage_id) {
                        // The button is a link (continueHref): only the event is left here.
                        trackEvent("Content Started", {
                          source: "learn_dashboard",
                          exam_name: exam.exam?.short_name!,
                        });
                      } else {
                        openSetupSheet(exam.exam!, "course_card");
                      }
                    }}
                    continueHref={exam.stage_id ? courseHome(exam.group_code) : undefined}
                    onEdit={async () => {
                      await trackEvent("Exam Edit Started", {
                        exam_name: exam.exam?.short_name!,
                      });
                      open("edit", exam.exam!);
                    }}
                    onUnlock={unlockFor(exam)}
                    unlockHref={unlockHrefFor(exam)}
                    hideBuyOnMobile
                    hideBuy
                    onStatusClick={trialEndedClick(exam)}
                    statusHref={trialEndedHref(exam)}
                    setup={setupFor(exam)}
                  />
                )}
                {/* The card's own payment widget, in the same slide so both swipe together (renders nothing when the
                    course has none: paid / no level / setup). `empty:hidden` = no gap when it is empty. */}
                {exam && slideFooter && <div className="mt-4 empty:hidden">{slideFooter(exam, "slide")}</div>}
              </SwiperSlide>
            ))}

            <SwiperSlide className={slideFooter ? "!h-auto" : "!h-full"}>
              <div>
                <div className="border flex flex-col items-center justify-between border-white rounded-2xl md:rounded-xl pt-6 pb-2 h-[256px]  text-center">
                  <h3 className="text-white heading-xlarge font-semibold">
                    Studying for more than one exam?
                  </h3>

                  <div className="flex flex-col gap-2 px-2 py-1 ">
                    <Button
                      asChild
                      fullWidth
                      variant="plain"
                      sx={{
                        borderRadius: "50px",
                        backgroundColor: "white",
                      }}
                    >
                      <Link href="/dashboard/my-courses" prefetch={linkPrefetch}>
                        <p className="text-black/72">Add Exam</p>{" "}
                        <ChevronRight className="text-black/72" />
                      </Link>
                    </Button>

                    <div className="flex flex-col gap-1">
                      <p className="text-blue-100 text-sm">
                        Course + Test Series • Valid till exam day{" "}
                      </p>
                      <p className="text-blue-100 text-sm">
                        You can add or remove exams anytime
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </SwiperSlide>
          </Swiper>
        </div>

        {/* 🖥 DESKTOP */}
        <div className="hidden md:block">
          {isLoading || !exam ? (
            <MyCourseCardSkeleton />
          ) : (
            <MyCourseCard {...cardProps} hideBuy />
          )}
        </div>

        {coursesSlow && <SlowLoadNotice className="mt-3" onRetry={retryCourses} />}
        {typeof belowCard === "function" ? belowCard(undefined, "desktop") : belowCard}
      </div>

      {/* Phase 143: the Buy block now lives in the Learn page's Free vs Full card (features/learn/FreeVsFullCard). */}

      {/* Global modal */}
      <PaymentFailedWarningModal />
      <PaymentFailedModal />
      <PaymentSuccessModal />
      <EditCourseModal />
      <BuySigleCourseModal />
      {/* <ChangeExamModal /> */}
      <FullCoursePaymentModal />
      {isOpen && mode === "main-paywall" && <MainPaywall />}
    </section>
  );
}
