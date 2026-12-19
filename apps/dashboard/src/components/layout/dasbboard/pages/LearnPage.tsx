"use client";
import LearningStreak from "@/components/ui/widgets/learningstreaks/LearningStreak";
import MainContainer from "@/components/ui/main-container";
import ResumeBarWrap from "@/components/features/navigation/bottom-bar/resume-bar/ResumeBarWrap";
import ExamModeCard from "@/components/features/learn/ExamModeCard";
import ExamModeSwitcherCard from "@/components/features/learn/ExamModeSwitcherCard";
import FreeVsFullCard from "@/components/features/learn/FreeVsFullCard";
import TodaysPlanCard from "@/components/features/learn/TodaysPlanCard";
import LearnGoalsCard from "@/components/features/learn/LearnGoalsCard";
import PlanTicketCard from "@/components/features/learn/PlanTicketCard";
import PriorityPlanCard from "@/components/features/learn/PriorityPlanCard";
import StrengthsCard from "@/components/features/learn/StrengthsCard";
import AajKaPlanCard from "@/components/features/learn/AajKaPlanCard";
import MyCoursesWrapTwo from "@/components/features/dashboard/mycourse/MyCoursesWrapTwo";
import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";

import { useMyActiveCourses } from "@/hooks/course/useMyActiveCourses";
import type { ExamEnrollmentWithExam } from "@/lib/dashboard/learning";
import { useCourseStore } from "@/store/course/useCourseStore";
import { useRouter } from "@/i18n/navigation";
import AppDownloadWidget from "@/components/ui/widgets/app-download/app-download-widget";
import DailyTestWidget from "@/components/ui/widgets/daily-test/DailyTestWidget";
import ReferralAsk from "@/components/features/referral/ReferralAsk";
import ExamOutcomeSheet from "@/components/features/exam-outcome/ExamOutcomeSheet";
import { useReferralSlot } from "@/components/features/referral/hooks/useReferralSlot";
import { useLearningStreak } from "@/hooks/course/useLearningStreak";
import { streakMoment } from "@/lib/referral/moments";
import PoweredByFooter from "@/components/features/academy/PoweredByFooter";
import HomeGreeting from "@/components/features/dashboard/HomeGreeting";
import { useSwiperCourseStore } from "@/store/dashboard/useSwiperCourseStore";
import SetupFirstGate from "@/components/features/setup-first/SetupFirstGate";
import SetupBanner from "@/components/features/setup-first/SetupBanner";
import { useSetupFirst } from "@/components/features/setup-first/useSetupFirstStore";
import { needsFirstSetup } from "@/components/features/setup-first/setupFirstValue";

// Both render nothing until their own store says they're open (see each
// component's own `if (!isOpen) return null`), so splitting them into their
// own chunks costs nothing behaviorally — the dashboard pageload trace
// showed resource.script requests as the single biggest chunk of load time
// (Sentry: 51% of pageload span time), and every component kept out of the
// main bundle is less JS the browser has to fetch/parse/execute before the
// page is interactive.
import { useModalStore } from "@/store/modal/useModalStore";
const ChangeExamModal = dynamic(() => import("@/components/modals/changeExam/change-exam-modal"), {
  ssr: false,
});
const ContactUsModal = dynamic(() => import("@/components/modals/contact-us/ContactUsModal"), {
  ssr: false,
});
// CC-196: the Learn card's "Get unlimited" link opens the credits modal through usePaywallsStore; without a
// mounted LockedContentModal on this page the store opened and nothing rendered (a silent dead tap).
const LockedContentModal = dynamic(() => import("@/components/features/PayWalls/LockedContentModal"), {
  ssr: false,
});
const CutoffMeterInfoModal = dynamic(() => import("@/components/modals/cutoff-meter/CutoffMeterInfoModal"), {
  ssr: false,
});


/**
 * Phase 149: the Learn page shows the SAME "Today's goals" card as the Target tab (client: "inside and outside
 * the same"). The tabbed "Today's Plan" card (TodaysPlanCard.tsx) is kept untouched: set this to false to bring it back.
 */
const USE_TARGET_GOALS_ON_LEARN = true;

/**
 * Phase 149: Exam mode as Design #11's stage switcher (3 tabs, a panel per stage). The previous single-panel card
 * (ExamModeCard.tsx) is kept untouched: set this to false to bring it back.
 */
const USE_EXAM_MODE_SWITCHER = true;

/**
 * Phase 155 (client pick 2026-12-04, v10 mockup): "Option 12" for everything, with "Option 7's payment widget".
 *  - The plan ticket (PlanTicketCard, mockup PAY2.Q7) sits inside the blue course block, under the course card.
 *  - Today's Free Test is "1 · Do this first" (DailyTestWidget `priority`), Today's goals is "2 · Then / 2 · Now"
 *    (PriorityPlanCard, the Target goals data), the streak card has no daily-goal box (design W7).
 *  - Order: phones = course card + plan ticket, Test, Goals, Streak, Exam mode, App; desktop = left (course card +
 *    plan ticket, Streak, Exam mode) | right (Test, Goals, App).
 * Set to false to bring back the phase 149 layout below (all of its components are untouched).
 */
const USE_LEARN_OPTION12 = true;

/**
 * Phase 157: the "Your preparation" strong/weak card (StrengthsCard). Built and verified, kept OFF for now
 * (user 2026-12-08). The component and its data hook stay in place — flip this to true (or swap it for the
 * GrowthBook flag) to bring it back; nothing is deleted.
 */
const SHOW_STRENGTHS_CARD = false;

/**
 * Phase 158 Part 2: the separate "Today's plan" card (AajKaPlanCard, 3-5 tasks from the backend DecisionService).
 * HIDDEN since the client's feedback (2026-12-10): no new widgets, "Today's goals" itself gets a "Weak and new topics"
 * row (Part 2b, TopicGoalsRow). The card, its hooks and the plan API stay for Part 3 (revision / mistakes screens).
 */
const SHOW_AAJ_KA_PLAN = false;

export default function LearnPage() {
  const {
    courses,
    activeCourse,
    isLoading,
    allCourses,
    isFetching,
  } = useMyActiveCourses();
  const { close } = useCourseStore();
  // Page-level modals (same pattern as the profile page's Language / Help).
  const { isOpen, stack } = useModalStore();
  const activeModal = stack[stack.length - 1];

  const router = useRouter();

  useEffect(() => {
    close();
  }, []);

  const hasChecked = useRef(false);

  useEffect(() => {
    if (isLoading || isFetching) return;

    // prevent multiple redirects
    if (hasChecked.current) return;

    hasChecked.current = true;

    if (!courses?.active_course) {
      router.replace("/dashboard/my-courses");
    }
  }, [isLoading, isFetching, courses?.active_course]);

  const onAddExamSlide = useSwiperCourseStore((s) => s.onAddExamSlide);

  // On mobile, when the course Swiper reaches the trailing "Add Exam" slide,
  // hide all the course-specific widgets below the card. They reappear (bound to
  // the focused course) as soon as the user scrolls back to any course slide.
  // Desktop has no Swiper, so this flag stays false there.
  const hideWidgetsOnMobile = onAddExamSlide ? "hidden md:flex" : "flex";
  // Client 2026-12-13: the referral banner follows what the learner did today (phones only; desktop keeps its column).
  // Orders use gaps (10, 20, ...) so it can sit between the course card and Today's test (15) or right under the
  // test (25); until the daily-test history is known it is held back (no jump).
  const referralSlot = useReferralSlot();
  // Phase 162-3: a 7 or 30 day streak changes the banner wording (GrowthBook variant only; the streak query is already cached here).
  const { data: streak } = useLearningStreak();
  const referralOrder = referralSlot === "top" ? "order-[15]" : "order-[25]";
  // Phase 155 (Option 12): the same rule for each single-card wrapper.
  const widgetVisibility = onAddExamSlide ? "hidden md:block" : "";

  // Phase 122 ("finish setup", user decision 2026-11-21; for everyone since the A/B test ended 2026-12-01): until the
  // learner has picked a level, the Learn page shows only the banner, My Courses and Daily Test, like the prototype.
  const setupActive = useSetupFirst();
  // The course list is copied into `allCourses` (which the gate reads) one render after it lands: cover that render too,
  // so the widgets never flash. (Not hidden while the course list loads, so a configured learner sees the full page.)
  const eligibleNow = needsFirstSetup(courses?.courses ?? []);
  const hideForSetup = setupActive || eligibleNow;

  return (
    <>
      {/* Phase 159-1: "How did your exam go?" once an exam the learner joined has taken place (server decides when). */}
      {!hideForSetup && <ExamOutcomeSheet />}
      {/* Main column */}
      <div className="flex flex-1 flex-col min-h-0 min-w-0">
        {/* Only this part scrolls */}
        <main className="flex-1 mb-16 md:mb-0 overflow-y-auto px-0 md:px-3 md:py-6 -my-2 transition-opacity duration-200">
          {/* 
           bg-[url('/images/clear_cutoff_doodle.png')]
      bg-cover bg-center bg-no-repeat */}
          {/* <button
            className=" p-4 text-white bg-red-500 cursor-pointer rounded-lg ml-4"
            onClick={() => {
              logger.warn("Manual test error", {
                tags: { module: "test" },
              });
            }}
          >
            Send Error
          </button> */}
          {/* <div className="space-y-6"> */}
          <MainContainer maxWidth="max-w-[1100px]" padding="pb-4 md:pb-0">
            <div className="flex flex-col gap-3 md:gap-4">
              <HomeGreeting />
              {/* Phase 122: "finish setup" (no level in any enrolment yet). Gate renders nothing; the banner shows once the
                  Select Paper sheet was closed without saving. */}
              <SetupFirstGate courses={allCourses as (ExamEnrollmentWithExam | null)[]} activeCourse={activeCourse} />
              <SetupBanner exam={activeCourse?.exam} enrolmentUuid={activeCourse?.uuid} />

              {USE_LEARN_OPTION12 ? (
                /* Phase 155. One list on phones (CSS `order`), two columns from md: the column wrappers are
                   `display: contents` on phones so their cards line up in the phone order. A widget with no data renders
                   nothing and its wrapper is hidden (`empty:hidden`), so there is never an empty gap. */
                <div className="flex flex-col gap-3 md:grid md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] md:items-start md:gap-5">
                  <div className="contents md:flex md:min-w-0 md:flex-col md:gap-4">
                    <div className="order-[10] min-w-0 md:order-none">
                      <MyCoursesWrapTwo
                        activeCourse={activeCourse}
                        allCourses={allCourses}
                        data={courses}
                        isLoading={isFetching}
                        hideTitle
                        /* Client 2026-12-08: on phones each course slide holds its card AND its plan ticket, so both
                           swipe together and the dots sit under the ticket; from md up the ticket stays once under the
                           card (the "desktop" copy is hidden below md). The Add Exam slide has no ticket. */
                        belowCard={(course, place) =>
                          !hideForSetup && (
                            <PlanTicketCard
                              course={course}
                              className={place === "desktop" ? "hidden md:block" : undefined}
                            />
                          )
                        }
                      />
                    </div>
                    {!hideForSetup && (
                      <>
                        <div className={`order-[40] min-w-0 px-3 empty:hidden md:order-none md:px-0 ${widgetVisibility}`}>
                          <LearningStreak hideDailyGoal />
                        </div>
                        <div className={`order-[60] min-w-0 px-3 empty:hidden md:order-none md:px-0 ${widgetVisibility}`}>
                          {USE_EXAM_MODE_SWITCHER ? <ExamModeSwitcherCard /> : <ExamModeCard />}
                        </div>
                        {/* Phase 163: referral banner AFTER Today's Free Test and Today's goals on phones (the two daily
                            must-dos, client 2026-12-06). On desktop it sits in the LEFT column under Exam mode: the right
                            column (test, goals, app) is ~340px taller than the left, this brings the two within ~70px.
                            Phone order: course 10, test 20, goals 30, streak 40, exam mode 60, app 70; REFERRAL moves with
                            the learner (client 2026-12-13: 15 once today's test is done, 25 until then). The whole banner opens Refer & earn; renders nothing when it may not show. */}
                        <div className={`${referralOrder} min-w-0 px-3 empty:hidden md:order-none md:px-0 ${widgetVisibility}`}>
                          <ReferralAsk place="learn" slot={referralSlot} moment={streakMoment(streak?.current_streak)} />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="contents md:flex md:min-w-0 md:flex-col md:gap-4">
                    <div className={`order-[20] min-w-0 px-3 empty:hidden md:order-none md:px-0 ${widgetVisibility}`}>
                      <DailyTestWidget priority />
                    </div>
                    {!hideForSetup && (
                      <>
                        <div className={`order-[30] min-w-0 px-3 empty:hidden md:order-none md:px-0 ${widgetVisibility}`}>
                          <PriorityPlanCard />
                        </div>
                        {/* Phase 158 Part 2: "Today's plan" (new card, Today's goals above is unchanged). Renders nothing
                            while the backend flag is off (API 404), loading or empty. */}
                        <div className={`order-[30] min-w-0 px-3 empty:hidden md:order-none md:px-0 ${widgetVisibility}`}>
                          {SHOW_AAJ_KA_PLAN && <AajKaPlanCard />}
                        </div>
                        {/* Phase 157: "Your preparation" strong/weak card from the per-chapter mastery ratings. Renders
                            nothing until there is data (ratings off / no level / too few answers → hidden or empty-state). */}
                        <div className={`order-[30] min-w-0 px-3 empty:hidden md:order-none md:px-0 ${widgetVisibility}`}>
                          {SHOW_STRENGTHS_CARD && <StrengthsCard />}
                        </div>
                        <div className={`order-[70] min-w-0 px-3 empty:hidden md:order-none md:px-0 ${widgetVisibility}`}>
                          <AppDownloadWidget />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                /* Design #11 (phase 143). Desktop: left column (course card, Exam mode, Free vs Full) | right column
                    (Today's Free Test, Today's Plan, Streak, App). Mobile: the same two columns stacked, which is the
                    design's mobile order. A widget with no data renders nothing and takes no space (no empty gap). */
                <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,400px)_minmax(0,1fr)] md:items-start md:gap-5">
                  <div className="flex min-w-0 flex-col gap-3 md:gap-4">
                    <MyCoursesWrapTwo
                      activeCourse={activeCourse}
                      allCourses={allCourses}
                      data={courses}
                      isLoading={isFetching}
                      hideTitle
                    />
                    {!hideForSetup && (
                      <div className={`min-w-0 flex-col gap-3 px-3 empty:hidden md:gap-4 md:px-0 ${hideWidgetsOnMobile}`}>
                        {/* Phase 149: not paid -> the payment card (Free vs Full) comes first and Exam mode below it.
                            A paid course has no payment card (it renders nothing), so Exam mode is then the only one. */}
                        <FreeVsFullCard />
                        {USE_EXAM_MODE_SWITCHER ? <ExamModeSwitcherCard /> : <ExamModeCard />}
                      </div>
                    )}
                  </div>

                  <div className={`min-w-0 flex-col gap-3 px-3 empty:hidden md:gap-4 md:px-0 ${hideWidgetsOnMobile}`}>
                    <DailyTestWidget />
                    {!hideForSetup && (
                      <>
                        {USE_TARGET_GOALS_ON_LEARN ? <LearnGoalsCard /> : <TodaysPlanCard />}
                        <ReferralAsk place="learn" />
                        <LearningStreak />
                        <AppDownloadWidget />
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </MainContainer>
          <PoweredByFooter className="md:pb-0" />
        </main>
        <div className="hidden md:block">
          <ResumeBarWrap />
        </div>
        <ContactUsModal />
        {isOpen && activeModal === "cutoff-meter-info" && <CutoffMeterInfoModal />}

        {/* <Footer /> */}
      </div>
      <ChangeExamModal />
      <LockedContentModal />
    </>
  );
}
