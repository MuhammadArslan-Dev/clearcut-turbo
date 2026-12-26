import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { HTET_PYQ_BASE } from "@/lib/data/htetPapers";

const intlMiddleware = createMiddleware(routing);

// Routing on Linux is case-sensitive, and `redirects()` in next.config.ts
// matches case-insensitively (a lowercase source would also match the exact
// spelling and loop). So the wrong-case / hyphen spellings of the HTET PYQ root
// (client spelling: Pyq-answer_key) are corrected here, where the comparison
// can be exact.
const HTET_PYQ_SEGMENT = HTET_PYQ_BASE.split("/").pop() as string;
const HTET_PYQ_VARIANT = /^((?:\/(?:hi|mr))?\/teaching\/htet\/)(pyq-answer[_-]key)(\/.*)?$/i;

export default function proxy(request: NextRequest) {
  const match = HTET_PYQ_VARIANT.exec(request.nextUrl.pathname);
  if (match && match[2] !== HTET_PYQ_SEGMENT) {
    const url = request.nextUrl.clone();
    url.pathname = `${match[1]}${HTET_PYQ_SEGMENT}${match[3] ?? ""}`;
    return NextResponse.redirect(url, 301);
  }
  return intlMiddleware(request);
}

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/trpc`, `/_next` or `/_vercel`
  // - … the ones containing a dot (e.g. `favicon.ico`)
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
