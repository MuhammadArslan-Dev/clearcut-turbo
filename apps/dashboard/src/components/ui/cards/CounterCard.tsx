import React from "react";
import Text, { TextVariant } from "@clearcut/ui/text";
import clsx from "clsx";

export interface CounterCardProps {
  textClass?: string;
  value?: string | number | React.ReactNode | null | undefined;
  width?: string;
  height?: string;
  rounded?: string;
  border?: string;
  borderColor?: string;
  padding?: string;
  bgColor?: string;
  fontFamily?: TextVariant;
  onClick?: () => void;
}

/**
 * Callers ask for a coloured ring with `borderColor="border-brand border-2"` (or `border-[...] border-2`).
 * Drawn as a real CSS border, the browser snaps it to whole device pixels (it came out at 1.6px at some zoom
 * levels), while the shared Button's outline is an inset box-shadow of exactly --outline-width. Next to each
 * other (a "3 Tests" pill beside a "Start Test" button) they looked like different borders. So the ring is
 * drawn the same way, with the same width token, as the Button. Anything else (1px borders, other colours)
 * is left alone.
 */
function parseRing(borderColor: string): { ring: string; rest: string } | null {
  const tokens = borderColor.split(/\s+/).filter(Boolean);
  if (!tokens.includes("border-2")) return null;
  const colourToken = tokens.find((t) => /^border-(brand|\[(#[0-9a-fA-F]{3,8}|var\(--[a-z0-9-]+\))\])$/.test(t));
  if (!colourToken) return null;
  const raw = colourToken.slice("border-".length);
  const ring = raw === "brand" ? "var(--color-brand)" : raw.slice(1, -1);
  return { ring, rest: tokens.filter((t) => t !== "border-2" && t !== colourToken).join(" ") };
}

export default React.memo(function CounterCard({
  textClass,
  value = 1,
  width = "w-10",
  height = "h-10",
  rounded = "rounded-full",
  border = "border",
  borderColor = "border-gray-200",
  padding,
  bgColor,
  fontFamily,
  onClick = () => {},
}: CounterCardProps) {
  const ring = parseRing(borderColor);
  return (
    <div
      className={clsx(
        "flex items-center justify-center",
        width,
        height,
        rounded,
        ring ? undefined : border,
        padding,
        bgColor,
        ring ? ring.rest : borderColor,
      )}
      style={ring ? { boxShadow: `inset 0 0 0 var(--outline-width, 1.75px) ${ring.ring}` } : undefined}
      onClick={()=>onClick()}
    >
      <Text
        as="div"
        variant={fontFamily ?? "body-medium"}
        weight="normal"
        className={textClass}
      >
        {value ?? 0}
      </Text>
    </div>
  );
});
