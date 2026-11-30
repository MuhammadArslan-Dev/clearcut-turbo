"use client";

import { useEffect, useRef, useState } from "react";
import { KebabIcon } from "./trackerIcons";
import { SOFT_BORDER } from "./styles";

/** The tracker card's "⋯" menu. Keyboard: Enter/Space opens and focuses the
 * first item, arrows move, Escape closes and returns focus, Tab leaves. A tap
 * outside closes it. */
export default function MoreMenu({
  label,
  items,
}: {
  label: string;
  items: { label: string; danger?: boolean; onSelect: () => void }[];
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
    // "click" (not "pointerdown"), so a scroll gesture outside doesn't close it.
    const outside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", outside);
    return () => document.removeEventListener("click", outside);
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") {
      setOpen(false);
      buttonRef.current?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const all = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? []);
      const at = all.indexOf(document.activeElement as HTMLButtonElement);
      all[(at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0 self-start" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-10 w-11 cursor-pointer items-center justify-center rounded-lg ${SOFT_BORDER} bg-white text-text-gray-normal hover:border-brand [&>svg]:rotate-90`}
      >
        <KebabIcon />
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          className={`absolute right-0 top-full z-[var(--z-floating-cta)] mt-1.5 min-w-[160px] overflow-hidden rounded-xl ${SOFT_BORDER} bg-white py-1 shadow-[0_12px_28px_rgba(0,0,0,0.12)]`}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={`body-medium block w-full px-4 py-2.5 text-left hover:bg-[var(--color-background-gray-subtle)] focus-visible:bg-[var(--color-background-gray-subtle)] ${
                item.danger ? "text-[var(--color-danger)]" : "text-text-gray-normal"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
