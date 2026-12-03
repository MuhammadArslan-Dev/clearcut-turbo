"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";
import { Overlay } from "./Overlay";
import { modalVariants } from "./Variants";
import { CrossIcon } from "@/components/ui/icons";

type ModalProps = {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  isHeader?: boolean;
  title?: string;
  subtitle?: string;
  titleClass?: string;
  subtitleClass?: string;
  maxWidth?: string;
  maxHeight?: string;
  /** false: backdrop click and Esc do nothing - only an explicit control inside may close it. */
  dismissible?: boolean;
};

export function Modal({
  isOpen,
  onClose,
  children,
  isHeader,
  title,
  subtitle,
  titleClass = "text-lg font-semibold",
  subtitleClass = "",
  maxWidth = "max-w-sm",
  maxHeight = "max-h-[90dvh]",
  dismissible = true,
}: ModalProps) {
  useEffect(() => {
    if (!isOpen || !dismissible) return;

    const handler = (e: KeyboardEvent) => e.key === "Escape" && onClose();

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, onClose, dismissible]);

  return (
    isOpen && (
      <>
        <motion.div
          key="modal-root"
          className="fixed inset-0 z-[1000] m-0 flex items-center justify-center"
          variants={modalVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          transition={{ duration: 0.25, ease: "easeInOut" }}
        >
          <Overlay variants="modal" onClick={dismissible ? onClose : () => {}} />

          <motion.div
            className={`${maxWidth} bg-white rounded-lg shadow-xl w-full ${maxHeight} overflow-hidden relative flex flex-col`}
            onClick={(e) => e.stopPropagation()}
          >
            {isHeader && (
              <header className="shrink-0 sticky top-0 z-10 bg-white border-b px-6 pt-3 pb-2 flex justify-between">
                <div>
                  <h2 className={clsx("text-gray-900", titleClass)}>{title}</h2>
                  <p className={clsx("text-sm text-gray-600", subtitleClass)}>
                    {subtitle}
                  </p>
                </div>
                <button onClick={onClose}>
                  <CrossIcon />
                </button>
              </header>
            )}

            {/* min-h-0 + flex-1: the scroll area takes the panel's remaining height (the panel is capped by
                `maxHeight`), so tall content scrolls inside it instead of being cut off by `overflow-hidden`.
                A `sticky bottom-0` footer in `children` then stays visible. Without these, this div grew to the
                content height and never scrolled: long lists (e.g. 18 PGT subjects) lost their Start button. */}
            <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar">{children}</div>
          </motion.div>
        </motion.div>
      </>
    )
  );
}
