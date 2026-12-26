// Shared by lib/auth.ts, the root layout's first-paint script and the HTET download buttons (phase 186).
// Pure constants and one path check: no imports from the auth feature, so any of them can use it.
import { HTET_PYQ_BASE } from "@/lib/data/htetPapers";

/** Pages where a login keeps the learner on the page (the answer key flow). Matches /hi and /mr prefixes too. */
export const HTET_PYQ_PATH_SEGMENT = HTET_PYQ_BASE;

/** Fired on window after a successful login on those pages; `detail` is the package's AuthSuccessResult. */
export const HTET_AUTH_EVENT = "cc:htet-authenticated";

export function isHtetPyqPath(): boolean {
  return typeof window !== "undefined" && window.location.pathname.includes(HTET_PYQ_PATH_SEGMENT);
}
