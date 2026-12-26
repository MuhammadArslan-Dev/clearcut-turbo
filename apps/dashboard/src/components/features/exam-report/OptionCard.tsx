import React from "react";
import Image from "next/image";
import ReactMarkdown from "react-markdown";

import MathRender from "../mathjax/Math";
import Text from "@clearcut/ui/text";
import SharedOptionCard from "@clearcut/ui/option-card";

/* -------------------------------------------------------------------------- */
/*                                OPTION CARD                                 */
/* -------------------------------------------------------------------------- */

const OptionCard = React.memo(function OptionCard({
  index,
  value,
  correctOption,
  userOption,
  isQuestionAnswered,
}: {
  index: number;
  value: any;
  correctOption: number;
  userOption: number | null;
  isQuestionAnswered: boolean;
}) {
  const label = String.fromCharCode(65 + index);

  const isCorrect = isQuestionAnswered && index === correctOption;
  const isWrongSelected =
    isQuestionAnswered &&
    userOption !== null &&
    index === userOption &&
    index !== correctOption;

  return (
    <SharedOptionCard label={label} state={isCorrect ? "correct" : isWrongSelected ? "wrong" : "neutral"}>
      <MathRender content={value.text}>
        {/* ReactMarkdown wraps its output in its own <p> by default —
            "as=p" here would nest a <p> inside a <p>, an invalid-HTML
            hydration error React warns about loudly. "div" carries
            the exact same variant/weight/color classes with no
            visual difference, since none of that styling comes from
            the tag itself. */}
        <Text
          as="div"
          variant="body-large"
          weight="normal"
          color="gray-normal"
        >
          <ReactMarkdown>{value.text}</ReactMarkdown>
        </Text>
      </MathRender>
      {value?.image && (
        <div className="w-full flex justify-center">
          <div className="relative h-[160px] w-[160px] aspect-video overflow-hidden rounded-md">
            <Image src={value.image} alt="" fill />
          </div>
        </div>
      )}
    </SharedOptionCard>
  );
});

export default OptionCard;
