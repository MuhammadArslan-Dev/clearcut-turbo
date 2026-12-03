import { motion } from "framer-motion";

type OverlayProps = {
  onClick: () => void;
  variants?: "normal" | "modal";
};

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 0.5 },
  exit: { opacity: 0 },
};

export function Overlay({ onClick, variants = "normal" }: OverlayProps) {
  if (variants === "modal") {
    return (
      <motion.div
        className="absolute inset-0 m-0 bg-black"
        variants={overlayVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        transition={{ duration: 0.2, ease: "easeInOut" }}
        onClick={onClick}
      />
    );
  }

  // m-0: a `space-y-*` parent gives non-last children margin-block-end (Tailwind v4), which shortened this
  // inset-0 overlay by 12px at the bottom and left the page undimmed there. Same for every Sheets root.
  return (
    <motion.div
      className="fixed inset-0 m-0 bg-black z-[999]"
      onClick={onClick}
      variants={overlayVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      transition={{ duration: 0.2, ease: "easeInOut" }}
    />
  );
}
