import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import {
  CHECKOUT_CODE_COOKIE,
  CHECKOUT_CODE_COOKIE_MAX_AGE_S,
  splitCheckoutCode,
} from './lib/checkout-link/url';

const intlMiddleware = createMiddleware(routing);

/**
 * Phase 147b: a one-time checkout code arrives as `?lc=`. Strip it BEFORE the page,
 * analytics, Meta Pixel, Clarity or Sentry ever see the URL: hand the code to the
 * page in a 2-minute cookie and redirect to the same URL without `lc`. A link
 * scanner that only GETs the URL gets the redirect and consumes nothing (the code is
 * spent by the page's POST). The cookie is read and deleted by
 * lib/checkout-link/exchange.ts.
 */
export default function proxy(request: NextRequest) {
  const { search } = request.nextUrl;
  if (search.includes('lc=')) {
    const { code, hadParam, cleanSearch } = splitCheckoutCode(search);
    if (hadParam) {
      const url = request.nextUrl.clone();
      url.search = cleanSearch;
      const res = NextResponse.redirect(url, 307);
      res.headers.set('Cache-Control', 'no-store');
      res.headers.set('Referrer-Policy', 'no-referrer');
      if (code) {
        res.cookies.set(CHECKOUT_CODE_COOKIE, code, {
          path: '/',
          maxAge: CHECKOUT_CODE_COOKIE_MAX_AGE_S,
          sameSite: 'lax',
          secure: request.nextUrl.protocol === 'https:',
        });
      }
      return res;
    }
  }
  return intlMiddleware(request);
}

export const config = {
  // Match all pathnames except for
  // - … if they start with `/api`, `/trpc`, `/_next` or `/_vercel`
  // - … the ones containing a dot (e.g. `favicon.ico`)
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)'
};
