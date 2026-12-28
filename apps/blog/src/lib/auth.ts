// src/lib/auth.ts
//
// The one place blog wires the shared @clearcut/auth feature to its own
// config (API client, redirect URLs, analytics), matching the same pattern
// used by apps/landing. Every file that needs auth (AuthProvider, AuthModal,
// useAuthStore, authApi, ...) should import from here — never from
// @clearcut/auth directly.
//
// "use client" is required here: this module is reachable from the root
// layout (a Server Component), and createAuthFeature() calls into
// createAuthContext(), which lives in a "use client" file in the package.
"use client";

import { createAuthFeature } from "@clearcut/auth/create-auth-feature";

import api from "@/api/axios";
import { QUESTION_AUTH_EVENT, QUESTION_PAGE_PATH_SEGMENTS, isQuestionPagePath } from "@/lib/question-bank/answer-gate";
import { logAmplitudeEvent, setUserId } from "@/services/analytics";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://apptest.clearcutoff.in/api";
const REDIRECT_BASE_URL =
  process.env.NEXT_PUBLIC_FRONTEND_URL || "https://app.clearcutoff.in";

const feature = createAuthFeature({
  apiClient: api,
  apiBaseUrl: API_BASE,
  redirectBaseUrl: REDIRECT_BASE_URL,
  onEvent: logAmplitudeEvent,
  onIdentify: setUserId,
  // Acquisition attribution (phase 70): blog is neither landing nor tools → "other".
  attributionApp: "blog",
  // The internal (admin)/admin panel lives inside this otherwise-public
  // marketing app — without this, AuthProvider's mount-time "already logged
  // in? bounce to the dashboard app" effect (meant for a customer browsing
  // blog content) fires on every admin page too, making the panel
  // unreachable for any logged-in staff member.
  skipRedirectPathSegments: ["/admin", ...QUESTION_PAGE_PATH_SEGMENTS],
  // Question pages (phase 188): answer + explanation need a login, and logging in there keeps the learner on the
  // page so the result opens right after the OTP. `shouldStayOnPage` is checked when a login succeeds; the mount-time
  // "already logged in" redirect skips these paths above. Every other blog page still goes to the dashboard.
  shouldStayOnPage: isQuestionPagePath,
  onAuthenticated: (result) => {
    // the login modal is driven by the auth store screen: "register" is its closed state (same as after an OTP)
    feature.useAuthStore.getState().setScreen("register");
    window.dispatchEvent(new CustomEvent(QUESTION_AUTH_EVENT, { detail: result }));
  },
});

export const { AuthProvider, useAuth, AuthModal, useAuthStore, useAuthModal, InlineAuthFlow, authApi } = feature;
