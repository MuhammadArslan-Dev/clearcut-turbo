// src/lib/auth.ts
//
// The one place landing wires the shared @clearcut/auth feature to its own
// config (API client, redirect URLs, analytics). Every other file in this
// app that needs auth (AuthProvider, AuthModal, useAuthStore, authApi,
// InlineAuthFlow, ...) imports from here — never from @clearcut/auth
// directly — so this file is the single source of app-specific auth
// configuration, matching the same shape blog/dashboard would use.
//
// "use client" is required here: this module is reachable from the root
// layout (a Server Component), and createAuthFeature() calls into
// createAuthContext(), which lives in a "use client" file in the package.
// Calling a client-only function during server evaluation throws, so this
// whole instantiation must itself be a client boundary — matching how the
// original AuthContext.tsx (which this replaces) was also "use client".
"use client";

import { createAuthFeature } from "@clearcut/auth/create-auth-feature";
import { isFacebookOrInstagramInAppBrowser } from "@clearcut/auth/truecaller";

import api from "@/api/axios";
import { HTET_AUTH_EVENT, HTET_PYQ_PATH_SEGMENT, isHtetPyqPath } from "@/lib/htetAuth";
import {
  flushAmplitudeBeforeUnload,
  logAmplitudeEvent,
  setUserId,
} from "@/services/analytics";

const API_BASE = `${process.env.NEXT_PUBLIC_API_URL}/api`;
const REDIRECT_BASE_URL =
  process.env.NEXT_PUBLIC_FRONTEND_URL || "https://app.clearcutoff.in";

const feature = createAuthFeature({
  apiClient: api,
  apiBaseUrl: API_BASE,
  redirectBaseUrl: REDIRECT_BASE_URL,
  onEvent: logAmplitudeEvent,
  onIdentify: setUserId,
  // Acquisition attribution (phase 70): the backend classifies landing → paid.
  attributionApp: "landing",
  // Facebook/Instagram's in-app browser is how most ad traffic arrives —
  // never auto-redirect it into the dashboard even with a valid session,
  // since the silent window.location.replace + sandboxed-webview
  // combination is exactly where this is most likely to misbehave.
  shouldSkipRedirect: isFacebookOrInstagramInAppBrowser,
  // Send the queued "Authentication Outcome: successful" (and the rest of the
  // queue) before the modal / InlineAuthFlow redirect to the dashboard unloads
  // the page — same helper /start uses. Bounded (max 600 ms here, the package
  // caps any hook at 1.5 s) and a no-op where analytics is off.
  beforeRedirect: () => flushAmplitudeBeforeUnload(),
  // HTET answer key pages (phase 186): logging in there keeps the learner on the same page, so the answer key opens
  // right after the OTP. Every other landing page keeps the dashboard redirect: `shouldStayOnPage` is checked at the
  // moment a login succeeds, and the mount-time "already logged in" redirect skips this path.
  skipRedirectPathSegments: [HTET_PYQ_PATH_SEGMENT],
  shouldStayOnPage: isHtetPyqPath,
  onAuthenticated: (result) => {
    // the login modal is driven by the auth store screen: "register" is its closed state (same as after an OTP)
    feature.useAuthStore.getState().setScreen("register");
    window.dispatchEvent(new CustomEvent(HTET_AUTH_EVENT, { detail: result }));
  },
});

export const { AuthProvider, useAuth, AuthModal, useAuthStore, useAuthModal, InlineAuthFlow, authApi } = feature;
