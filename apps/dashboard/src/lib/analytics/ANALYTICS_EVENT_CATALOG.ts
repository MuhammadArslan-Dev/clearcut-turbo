// src/lib/analytics/all-events.examples.ts
// ONE FILE — ALL EVENTS — NO EVENT MISSED

import { trackEvent } from "./browser";

/* =========================
   AUTH / ACQUISITION
========================= */

trackEvent("Authentication Initiated", {
  element_location: "hero",
  element_type: "button",
});

trackEvent("Authentication Options Viewed", {
  options_available: ["phone", "google"],
});

trackEvent("Authentication Method Selected", {
  auth_method: "phone_otp",
});

trackEvent("Authentication Form Interacted", {
  form_field: "input_phone_number",
});

trackEvent("Verification Sent", {
  user_phone: "9876543210",
  verification_method: "Number",
  verification_mode: "SMS",
  verification_purpose: "Login",
});

trackEvent("Verification Resent", {
  user_phone: "9876543210",
  verification_method: "Number",
  verification_mode: "SMS",
  verification_purpose: "Login",
  resend_count: 2,
});

trackEvent("Authentication Outcome", {
  outcome: "successful",
  auth_method: "phone_otp",
});

trackEvent("Signed Up", {
  signup_method: "phone_otp",
});

/* =========================
   ACTIVATION / ONBOARDING
========================= */

trackEvent("Onboarding Started", {
  entry_step_number: 1,
  entry_step_name: "language_selection",
});

trackEvent("Onboarding Step Completed", {
  step_number: 1,
  step_name: "language_selection",
  app_language_choice: "en",
});

trackEvent("Onboarding Step Reversed", {
  from_step_number: 2,
  to_step_number: 1,
});

trackEvent("Onboarding Completed", {
  entry_step_name: "exam_selection",
  up_onboarding_status: "string",
  up_chosen_exam_id: "string",
  up_preferred_app_language: "string",
});

// Phase 122: the Select Paper / Subjects sheet ("finish setup"; the A/B test dash_all_setup_first_202611 ended 2026-12-01,
// so these no longer carry experiment_flag / experiment_variant).
trackEvent("Exam Details Selection Started", {
  step_number: 1,
  step_name: "paper_selection",
  exam_name: "HTET",
  setup_source: "auto_open", // auto_open | course_card | daily_test | banner | resume_bar | other
  first_setup: true,
});

trackEvent("Exam Details Selection Completed", {
  step_number: 1,
  step_name: "paper_selection", // paper_selection | subject_selection
  paper_choice: "Level 2 (TGT)",
  exam_name: "HTET",
  setup_source: "course_card",
  first_setup: true,
});

trackEvent("Setup Sheet Closed", {
  last_step: "paper_selection",
  had_paper: false,
  close_method: "do_it_later", // do_it_later | close | back
  exam_name: "HTET",
  setup_source: "auto_open",
  first_setup: true,
});

/* =========================
   NAVIGATION
========================= */

trackEvent("Learning Path Switched", {
  from_path: "course",
  to_path: "tests",
});

trackEvent("Navigation Reversed", {
  from_page_context: "topic_detail",
  to_page_context: "course_dashboard",
  trigger_context: "video_completed",
});

trackEvent("Index Viewed", {
  source_page: "course_dashboard",
});

trackEvent("Index Navigated", {
  selected_content: "chapter",
  selected_chapter_id: "C_001",
  selected_chapter_name: "Growth",
});

trackEvent("Primary Nav Clicked", {
  tab_name: "Exams",
});

/* =========================
   COURSE ENGAGEMENT
========================= */

trackEvent("App Download Initiated", {
  widget_location: "course_page",
  widget_type: "floating_widget",
});

trackEvent("Section Switched", {
  from_section_id: "S_001",
  from_section_name: "English",
  to_section_id: "S_002",
  to_section_name: "Maths",
});

trackEvent("Area Switched", {
  parent_section_id: "S_002",
  parent_section_name: "Science",
  from_area_name: "Physics",
  to_area_name: "Chemistry",
});

trackEvent("Topic Viewed", {
  entry_point: "scroll",
  section_id: "S_007",
  section_name: "CDP",
  chapter_id: "C_0031",
  chapter_name: "Growth",
  topic_id: "T_00110",
  topic_name: "Development",
});

trackEvent("Content Details Viewed", {
  chapter_id: "C_0031",
  chapter_name: "Growth",
  topic_id: "T_00110",
  topic_name: "Development",
  content_detail_type: "Notes",
  content_id: "CN_00001",
});

trackEvent("Notes Downloaded", {
  content_id: "CN_00001",
  chapter_id: "C_0031",
  chapter_name: "Growth",
  topic_id: "T_00110",
  topic_name: "Development",
});

trackEvent("Video Started", {
  content_id: "CN_00002",
  section_id: "S_007",
  section_name: "CDP",
  chapter_id: "C_0031",
  chapter_name: "Growth",
  topic_id: "T_00110",
  topic_name: "Development",
  video_duration_seconds: 3041,
});

trackEvent("Video Seeked", {
  content_id: "CN_00002",
  chapter_id: "C_0031",
  chapter_name: "Growth",
  topic_id: "T_00110",
  topic_name: "Development",
  seek_method: "progress_bar",
  from_timestamp_seconds: 900,
  to_timestamp_seconds: 1500,
});

trackEvent("Video Playback Summary", {
  content_id: "CN_00002",
  section_id: "S_007",
  section_name: "CDP",
  chapter_id: "C_0031",
  chapter_name: "Growth",
  topic_id: "T_00110",
  topic_name: "Development",
  total_watch_time_seconds: 150,
  session_duration_seconds: 950,
  percent_coverage: 65,
  did_complete: true,
  did_watch: true,
  number_of_seeks: 4,
  end_reason: "video_ended",
});

trackEvent("PYQ Expanded", {
  question_id: "HTET_101",
  chapter_id: "C_0031",
  chapter_name: "Growth",
  topic_id: "T_00110",
  topic_name: "Development",
  question_position: 2,
});

trackEvent("Topic Status Changed", {
  topic_id: "T_00110",
  topic_name: "Development",
  new_status: "Completed",
  change_source: "manual_user_action",
});

/* =========================
   ENGAGEMENT – EXAM
========================= */

trackEvent("Content Started", {
  source: "learn_dashboard",
  exam_name: "CTET",
});

trackEvent("Exam Edit Started", {
  exam_name: "REET_2025",
});

trackEvent("Exam Edited", {
  exam_detail_edited: ["content_language", "level_details"],
  number_of_details_changed: 2,
});

/* =========================
   TEST SERIES
========================= */

trackEvent("Test List Filtered", {
  filter_type: "sectional",
});

trackEvent("Test Card Clicked", {
  test_id: "ST_1",
  test_name: "Sectional Test 1",
  test_status: "mandatory",
});

trackEvent("Test Details Viewed", {
  test_id: "ST_1",
  test_name: "Sectional Test 1",
  source: "test_dashboard",
  test_type: "sectional",
  test_status: "mandatory",
  attempt_number: 1,
  is_retake: false,
});

trackEvent("Test Started", {
  test_session_id: "ts_xyz_12345",
});

// CC-196 (phase 132): free test credits used up -> the lock screen opened. ONCE per open of the
// lock screen (never per tap). test_type: sectional | chapter | full-length | daily_test | unknown.
// source: test_card (locked card tapped) | daily_card | test_start (server refused the start with
// 403 free_credits_exhausted) | cutoff_meter. gap = marks short of the cutoff (null = no meter,
// <= 0 = already above it). free_credits_variant is "treatment" (control users never see the lock).
trackEvent("Test Locked", {
  exam: "HTET",
  test_type: "chapter",
  credits_used: 5,
  source: "test_card",
  gap: 12,
  free_credits_variant: "treatment",
});

trackEvent("Question Viewed", {
  test_id: "ST_1",
  test_type: "sectional",
  test_session_id: "ts_xyz_12345",
  question_id: "Q_10",
  question_position: 5,
});

trackEvent("Question Status Changed", {
  test_id: "ST_1",
  test_session_id: "ts_xyz_12345",
  question_id: "Q_10",
  new_status: "marked_for_review",
});

trackEvent("Question Answered", {
  is_correct: true,
});

trackEvent("Test Question Navigated", {
  test_id: "ST_1",
  test_type: "sectional",
  test_session_id: "ts_xyz_12345",
  navigation_method: "save_and_next",
  from_question_position: 5,
  to_question_position: 6,
  question_state_on_departure: "answered",
});

trackEvent("Test Submitted", {
  test_id: "ST_1",
  test_type: "sectional",
  test_session_id: "ts_xyz_12345",
  attempt_number: 1,
  correct_count: 85,
  incorrect_count: 5,
  unattempted_count: 10,
  score: 85,
  percent_score: 85,
  submission_reason: "user_confirmed",
  time_taken_seconds: 3600,
});

trackEvent("Performance Report Viewed", {
  test_id: "ST_1",
  test_type: "sectional",
  attempt_number: 1,
  score: 85,
  entry_point: "test_submission",
});

trackEvent("Performance Report Tab Viewed", {
  test_id: "ST_1",
  attempt_number: 1,
  tab_name: "Overview",
});

trackEvent("Performance Report Shared", {
  test_id: "ST_1",
  attempt_number: 1,
  score: 85,
  share_method: "whatsapp",
});

trackEvent("Report Question Expanded", {
  test_id: "ST_1",
  question_id: "Q_10",
  attempt_number: 1,
  answer_status: "correct",
});

trackEvent("Test Retake Initiated", {
  test_id: "ST_1",
  test_name: "Sectional Test 1",
  test_type: "sectional",
  restarting_from_attempt: 1,
  previous_score: 85,
  source: "performance_tab",
});

/* =========================
   MONETIZATION
========================= */

// Sent (since CC-196) by every paywall surface once per open: MainPaywall, PreparationPaywall and
// LockedContentModal (usePaywallRenderedTracking). Before that the event was typed here but no
// trackEvent call existed anywhere in src, so it never fired. property_source = the paywall's
// `source` (or its mode); "credits_locked" for the free-credits lock screen.
trackEvent("Payment Paywall Rendered", {
  property_source: "onboarding_completed",
  is_user_premium: false,
});

trackEvent("Plan Switched", {
  exam_id: "teaching_CTET",
  course_name: "CTET",
  from_plan_id: "ctet_1m_99",
  from_price: 99,
  from_duration_months: 1,
  from_billing_type: "auto_renew",
  to_plan_id: "ctet_1m_139",
  to_price: 139,
  to_duration_months: 1,
  to_billing_type: "one_time",
  default_plan_id: "ctet_1m_99",
  switch_number: 1,
  currency: "INR",
});

// PayContext (also on Plan Switched / Payment Initiated / Payment Outcome / Checkout Opened /
// Continue Free Clicked) gained, for checkouts opened from the free-credits lock screen only:
// test_type, credits_used, free_credits_variant (read from the checkout URL). source = "cutoff_meter".
// Server-side "Payment Completed" (backend) must add credits_used + test_type itself.
trackEvent("Purchase Intent Initiated", {
  entry_point: "cutoff_meter",
  product_id: "HTET",
  source: "cutoff_meter",
  test_type: "chapter",
  credits_used: 5,
  free_credits_variant: "treatment",
});

// CC-196: "Continue Free Clicked" is ALSO sent when the student taps "Continue Free" in the credits
// modal (lock screen or info modal): once per open (X / backdrop / Esc do not send it).
// reason "skipped", trigger "link"; source = credits_locked | info_bar | sidebar | learn_row.
trackEvent("Continue Free Clicked", {
  reason: "skipped",
  trigger: "link",
  exam: "HTET",
  source: "info_bar",
  test_type: "unknown",
  credits_used: 4,
  free_credits_variant: "treatment",
});

// User property (not an event): free_credits_remaining = N, set from the dashboard whenever
// GET /v2/free-credits is fetched for a treatment user (setAnalyticsUserProperty).

trackEvent("Payment Initiated", {
  exam_name: "CTET",
  payment_flow: "new_attempt",
  final_price: 999,
  payment_attempt: 1,
});

trackEvent("Payment Outcome", {
  outcome: "payment_successful",
  final_price: 999,
  billing_type: "one_time",
  payment_session_id: "pay_xyz_12345",
});

trackEvent("Subscription Status Updated", {
  new_status: "active",
  plan_name: "Single Exam Plan",
  exam_id: "CTET",
  exam_name: "CTET",
});

/* =========================
   ACCOUNT
========================= */

trackEvent("Profile Option Clicked", {
  option_selected: "personal_details",
});

trackEvent("Profile Edit Started", {
  section_edited: "personal_details",
});

trackEvent("Profile Updated", {
  updated_fields: ["name", "gender"],
});

trackEvent("Language Setting Changed", {
  language_type: "app_language",
  from_language: "en",
  to_language: "hi",
});

/* =========================
   SYSTEM
========================= */

trackEvent("Error Occurred", {
  error_type: "api_error",
  error_message: "Could not load manifest",
  page_context: "topic_detail",
});

/* =========================
   CUTOFF METER (phase 108) — full spec: docs/analytics/cutoff-meter-tracking.md
   Every event also carries the common props: surface, course_id, exam_name, level, paper,
   meter_status, zone, colour, score, max_marks, cutoff_value, gap, percent, confidence,
   is_early_estimate, is_cooling, tests_count, counted_answers, model_version.
========================= */

trackEvent("Cutoff Meter Clicked", { surface: "target_page", click_target: "info_sheet", meter_status: "unlocked", max_marks: 150, cutoff_value: 90, is_early_estimate: false, is_cooling: false, counted_answers: 40, model_version: "v1" });

/* =========================
   REFERRAL (phase 163) — analytics approved 2026-12-06, spec: docs/phases/163-referral-system.md
   "Analytics (approved 2026-12-06)". Server events are sent by the backend (AmplitudeService).
========================= */

// Server (AuthController / Truecaller signup): Signed Up gains referral fields.
// referred = true only when the signup was linked to a valid invite code (self / invalid /
// existing user = false). referral_code + referrer_id (inviter uuid) only when referred.
// User property (setOnce): referred_by = inviter uuid, only when referred.
// e.g. { signup_method: "phone_otp", referred: true, referral_code: "AB12CD", referrer_id: "<inviter uuid>" }

// Payment Initiated / Checkout Opened / Payment Outcome (PayContext): is_referred = this checkout
// gets the friend discount, referral_discount = rupees off (50; 137 for testers; 0 when none).
// Paywalls work it out from the list price + the invite offer already cached (no request): false/0 without one.
trackEvent("Checkout Opened", { billing_type: "one_time", plan: "229_onetime", price: 179, is_referred: true, referral_discount: 50 });

// Server Payment Completed gains: is_referred (this payment is the friend's first payment that
// counted for the referral), referral_discount (rupees off, 0 if none), referrer_id (only when
// is_referred). Renewals: is_referred false.
// Server: "Referral Reward Earned" (to the REFERRER) once per reward, after commit:
//   friend_id, reward_days, hold_minutes, available_at (ISO 8601), saved_for_next_month,
//   billing_type (auto_renew | one_time).
// Server: "Referral Reward Reversed" (to the REFERRER) once per reward: friend_id,
//   reason (refund | dispute | autopay_cancelled | admin), reward_days, after_hold
//   (true = after the hold: month kept, only flagged for admin review).
// Both set referrer user properties: referral_friends_joined, referral_friends_paid,
// referral_months_earned (rewards not reversed).

// Links into Refer & earn carry ?from= for [Amplitude] Page Viewed (the page ignores it):
// learn_banner (Learn banner), profile (Profile menu), payment_success (payment success card).

trackEvent("Referral Months Redeemed", { months: 2, courses: 2, months_left: 1, new_exams: 1, new_exam_names: ["HTET"] });
