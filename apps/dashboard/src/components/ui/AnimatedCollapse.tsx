"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Slides its children open and closed (height + fade). The children are only in the tree while open
 * or while closing, so a closed panel costs nothing. Same timing as the preparation sidebar's
 * sub-topic lists; people who ask the OS for less motion get the instant version.
 */
export default function AnimatedCollapse({
  open,
  id,
  className,
  children,
}: {
  open: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion
    ? { duration: 0 }
    : { height: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const }, opacity: { duration: 0.2 } };

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="panel"
          id={id}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={transition}
          className={className ? `overflow-hidden ${className}` : "overflow-hidden"}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
