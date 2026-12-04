import type { ReactNode } from "react";
import clsx from "clsx";

/**
 * The ticket shape shared by the Exams tab ticket, the Learn page "Today's Free Test" ticket, the plan ticket and the
 * "Today's test done" card: a dashed tear line with two round notches cut into the card's edge.
 *
 * How a notch works: an 18px circle centred on the card's outer edge, filled with whatever is BEHIND the card (page
 * grey, a section band tint, the Learn page's blue block), clipped to its inner half, so the card edge scoops inward.
 * With `bordered` it also draws the card's hairline border, so the border follows the curve. The card itself must be
 * `relative` and must NOT use overflow-hidden (the notch has to overlap the card's border).
 *
 * Purely presentational. Every colour comes from the caller (tokens only), so each ticket keeps its own look.
 */

const NOTCH = "block size-[18px] rounded-full";
const NOTCH_BORDER = "border border-[var(--color-border-gray-subtle)]";
/** Default notch fill: the dashboard page background. */
export const TICKET_NOTCH_PAGE_FILL = "bg-[var(--color-background-gray-subtle)]";

type NotchProps = {
  /** Tailwind background class of what is behind the card (default: the page grey). */
  fillClassName?: string;
  /** Draw the card's hairline border along the notch curve (default true). */
  bordered?: boolean;
};

/**
 * The two notches of a HORIZONTAL tear line (left + right card edge). Render inside a `relative` element whose top
 * edge is the tear line (see `TicketTear`).
 */
export function TicketSideNotches({ fillClassName = TICKET_NOTCH_PAGE_FILL, bordered = true }: NotchProps) {
  const base = clsx(NOTCH, bordered && NOTCH_BORDER, fillClassName);
  return (
    <>
      <i aria-hidden="true" className={clsx("absolute -left-2.5 -top-2.5", base, "[clip-path:inset(0_0_0_50%)]")} />
      <i aria-hidden="true" className={clsx("absolute -right-2.5 -top-2.5", base, "[clip-path:inset(0_50%_0_0)]")} />
    </>
  );
}

/**
 * The two notches of a VERTICAL tear line (top + bottom card edge), for a ticket whose stub is on the left.
 * `positionClassName` places them horizontally on the join, e.g. `left-[68px]` (stub width minus half a notch).
 * Render as direct children of the `relative` card.
 */
export function TicketEdgeNotches({
  positionClassName,
  fillClassName = TICKET_NOTCH_PAGE_FILL,
  bordered = true,
}: NotchProps & { positionClassName: string }) {
  const base = clsx("pointer-events-none absolute z-[1]", positionClassName, NOTCH, bordered && NOTCH_BORDER, fillClassName);
  return (
    <>
      <i aria-hidden="true" className={clsx(base, "-top-[10px] [clip-path:inset(50%_0_0_0)]")} />
      <i aria-hidden="true" className={clsx(base, "-bottom-[10px] [clip-path:inset(0_0_50%_0)]")} />
    </>
  );
}

/**
 * A horizontal tear line (2px dashed top border) with its two side notches, then the ticket's lower part as children.
 * `lineClassName` = the dashed line's colour, e.g. `border-gray-200`, `border-brand/20`.
 */
export default function TicketTear({
  lineClassName,
  className,
  children,
  ...notch
}: NotchProps & { lineClassName: string; className?: string; children?: ReactNode }) {
  return (
    <div className={clsx("relative border-t-2 border-dashed", lineClassName, className)}>
      <TicketSideNotches {...notch} />
      {children}
    </div>
  );
}

/**
 * The three stacked lines of a ticket stub (e.g. "THU / 4 / DEC" or "FROM / ₹99 / MONTH"): a small bold uppercase line,
 * the big value, a small bold uppercase line. `valueClassName` = the big line's size (e.g. `heading-xlarge`).
 */
export function TicketStubLines({
  top,
  value,
  bottom,
  valueClassName,
}: {
  top: ReactNode;
  value: ReactNode;
  bottom: ReactNode;
  valueClassName: string;
}) {
  return (
    <>
      <span className="body-xsmall !font-bold uppercase tracking-wider opacity-85">{top}</span>
      <span className={clsx(valueClassName, "!font-bold leading-none")}>{value}</span>
      <span className="body-xsmall !font-bold uppercase tracking-wider opacity-85">{bottom}</span>
    </>
  );
}
