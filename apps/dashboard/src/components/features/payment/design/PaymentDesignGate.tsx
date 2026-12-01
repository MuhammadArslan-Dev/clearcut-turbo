"use client";

// Phase 140: reads the payment page design flag. Mounted by /payment/initiated ONLY once the page has everything it shows
// (course, user, prices), so the `$exposure` denominator is "learners who saw the loaded payment page", identical in both
// arms. While GrowthBook has not answered (`ready` false: one tick with the server payload, at most 500 ms otherwise) the
// page keeps its loading skeleton, so nobody sees one design and then the other; every failure path settles to control.
import { useEffect, type ReactNode } from "react";
import { useExperimentValue } from "@/lib/experiments";
import {
  PAYMENT_DESIGN_CONTROL,
  PAYMENT_DESIGN_FLAG,
  paymentDesignFromValue,
  type PaymentDesign,
} from "@/lib/payment/paymentDesign";

/** localStorage key for local QA only: "new_design" or "current". */
export const DEV_PAYMENT_DESIGN_KEY = "cc-dev-payment-design";

/**
 * Local QA (next dev only; `process.env.NODE_ENV` is inlined, so production builds drop this branch): forces a design
 * without touching GrowthBook. Sends no `$exposure` (the experiment is inert locally anyway).
 */
function devOverride(): PaymentDesign | null {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return null;
  try {
    const forced = window.localStorage.getItem(DEV_PAYMENT_DESIGN_KEY);
    return forced === PAYMENT_DESIGN_CONTROL || forced === "new_design" ? paymentDesignFromValue(forced) : null;
  } catch {
    return null;
  }
}

export default function PaymentDesignGate({
  onSettled,
  children,
}: {
  /** Called once the variant is known (and again only if it changes, which the hook never does after settling). */
  onSettled: (design: PaymentDesign) => void;
  children: (state: { design: PaymentDesign; ready: boolean }) => ReactNode;
}) {
  const { value, ready } = useExperimentValue<string>(PAYMENT_DESIGN_FLAG, PAYMENT_DESIGN_CONTROL);
  const design = devOverride() ?? paymentDesignFromValue(value);

  useEffect(() => {
    if (ready) onSettled(design);
    // onSettled is a state setter wrapper from the page; the variant is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, design]);

  return <>{children({ design, ready })}</>;
}
