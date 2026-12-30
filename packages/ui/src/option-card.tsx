import * as React from "react";
import { Card } from "./card";
import Text from "./text";

export type OptionCardState = "neutral" | "correct" | "wrong" | "selected";

const FRAME: Record<OptionCardState, { borderColor?: string; bgColor?: string }> = {
  neutral: {},
  correct: { borderColor: "var(--color-option-correct-border)", bgColor: "var(--color-option-correct-bg)" },
  wrong: { borderColor: "var(--color-option-wrong-border)", bgColor: "var(--color-option-wrong-bg)" },
  /** A pick that is neither right nor wrong, e.g. the exam-level "Not attempted" option. */
  selected: { borderColor: "var(--icon-notice-normal)" },
};

/**
 * One answer option: a round A / B / C / D badge and the option content, in a card that turns green
 * when it is the correct answer and red when it is a wrong pick. Lifted from the dashboard's
 * exam-report OptionCard so the dashboard and the public pages (landing HTET papers) share one look.
 * It owns the look only. What goes inside (markdown, maths, image) is the caller's `children`, and
 * which state an option is in is the caller's decision. Server- and client-safe (no hooks).
 */
const OptionCard = React.memo(function OptionCard({
  label,
  state = "neutral",
  children,
}: {
  /** The badge text, normally "A".."D". */
  label: string;
  state?: OptionCardState;
  children: React.ReactNode;
}) {
  const frame = FRAME[state];
  const marked = state !== "neutral";

  return (
    <Card
      padding={0}
      borderwidth={marked ? 2 : 1}
      bordercolor={frame.borderColor}
      bgcolor={frame.bgColor}
      className="transition"
    >
      <div className="min-h-12 flex px-2 items-center gap-2">
        <div className="w-9 h-9 flex items-center justify-center">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${
              marked ? "" : "border-gray-300 bg-gray-200"
            }`}
            style={
              marked
                ? { borderColor: frame.borderColor, backgroundColor: frame.bgColor, color: frame.borderColor }
                : undefined
            }
          >
            <Text as="div" variant="body-medium" weight="normal">
              {label}
            </Text>
          </div>
        </div>

        <div className="flex-1">
          <div className="flex flex-col py-2 gap-2">{children}</div>
        </div>
      </div>
    </Card>
  );
});

export default OptionCard;
