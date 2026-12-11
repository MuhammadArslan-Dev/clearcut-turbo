"use client";

import { memo, useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";

/**
 * Question change animation shared by every attempt screen (Daily, Practice, full-length / sectional / chapter):
 * going forward the next question slides in from the right while the old one leaves to the left, going back it
 * comes from the left. Old and new overlap (`popLayout`), so there is no blank gap between them.
 * On touch screens the question can also be swiped: a finger swipe to the left = next, to the right = previous.
 *
 * `direction`: 1 forward, -1 back (set it just before changing the question). Reduced motion = plain fade, no swipe slide.
 */
const SLIDE_PX = 56;
const SWIPE_DISTANCE = 70; // px a finger has to travel
const SWIPE_VELOCITY = 450; // or a quick flick (px/s)

const variants = {
  enter: (d: number) => ({ x: d * SLIDE_PX, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: -d * SLIDE_PX, opacity: 0 }),
};
const fadeOnly = { enter: { opacity: 0 }, center: { opacity: 1 }, exit: { opacity: 0 } };

/** True on phones / tablets (touch is the main input). Mouse users keep normal text selection instead of dragging. */
function useCoarsePointer() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarse(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return coarse;
}

type QuestionTransitionProps = {
  /** Changes with the question (its id or position). */
  questionKey: string | number;
  /** 1 = forward, -1 = back. */
  direction: number;
  /** Swipe left = next. Omit (or `canNext` false) on the last question. */
  onSwipeNext?: () => void;
  /** Swipe right = previous. */
  onSwipePrev?: () => void;
  canNext?: boolean;
  canPrev?: boolean;
  /** Class for the wrapper that holds the animated page (e.g. `min-h-full` inside a scroll area). */
  wrapperClassName?: string;
  /** Class for the animated question block itself. */
  className?: string;
  children: ReactNode;
};

function QuestionTransition({
  questionKey,
  direction,
  onSwipeNext,
  onSwipePrev,
  canNext = true,
  canPrev = true,
  className,
  wrapperClassName,
  children,
}: QuestionTransitionProps) {
  const reduceMotion = useReducedMotion();
  const coarse = useCoarsePointer();
  const swipeEnabled = coarse && !reduceMotion && (!!onSwipeNext || !!onSwipePrev);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const { offset, velocity } = info;
    if (offset.x <= -SWIPE_DISTANCE || velocity.x <= -SWIPE_VELOCITY) {
      if (canNext) onSwipeNext?.();
    } else if (offset.x >= SWIPE_DISTANCE || velocity.x >= SWIPE_VELOCITY) {
      if (canPrev) onSwipePrev?.();
    }
  };

  return (
    <div className={`relative ${wrapperClassName ?? ""}`}>
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.div
          key={questionKey}
          custom={direction}
          variants={reduceMotion ? fadeOnly : variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className={className}
          {...(swipeEnabled
            ? {
                drag: "x" as const,
                dragDirectionLock: true,
                dragConstraints: { left: 0, right: 0 },
                dragElastic: { left: canNext ? 0.35 : 0.08, right: canPrev ? 0.35 : 0.08 },
                dragMomentum: false,
                onDragEnd: handleDragEnd,
              }
            : {})}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default memo(QuestionTransition);
