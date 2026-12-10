import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
    // Onboarding's language order uses the visitor's state: load the offline IP data now, once, so the first
    // learner does not pay for it (~90 ms). Never blocks startup on a failure.
    void import("@/lib/geo/ipRegion").then((m) => m.warmGeo()).catch(() => {});
  }

  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
