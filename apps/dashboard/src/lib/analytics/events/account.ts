// src/lib/analytics/events/account.ts

export type LanguageType = 'app_language' | 'content_language';

// --- Event names ---

export type AccountEventName =
  | 'Profile Option Clicked'
  | 'Profile Edit Started'
  | 'Profile Updated'
  | 'Language Setting Changed'
  // CC-174: the learner hard-deleted their saved Tools photo / signature (also sent by apps/tools).
  | 'Saved Images Deleted'
  // Phase 163: referral. No older event fits sharing an invite or using its reward.
  | 'Referral Link Shared'
  | 'Referral Months Redeemed'
  // Referral banner on Learn: nothing older covers seeing / tapping it (the banner opens Refer & earn, no share button).
  | 'Referral Banner Viewed'
  | 'Referral Banner Tapped'
  // Phase 159-1: the learner's own answer to "How did your exam go?" (nothing older covers it).
  | 'Exam Outcome Reported'
  // Phase 159-2: the Exams tab showed "Aapke liye agla exam" (once per visit).
  | 'Next Exam Suggested';

// --- Payloads ---

/** Phase 162-3: the win that triggered a referral ask (a `place` value of the events below). */
export type ReferralMomentPlace = 'exam_passed' | 'best_score' | 'streak_7' | 'streak_30';

/** `slot`: where Learn put the banner (top = under the course card, today's test done; after_test = under Today's test). Not sent for a moment card on a result screen. */
export interface ReferralBannerPayload {
  place: 'learn_banner' | 'meter_zone' | ReferralMomentPlace;
  slot?: 'top' | 'after_test';
  user_type: 'sub' | 'one' | 'free';
}

export interface AccountEventPayloads {
  'Referral Link Shared': {
    share_method: 'whatsapp' | 'share_sheet' | 'copy' | 'remind';
    place: 'referral_page' | 'referral_progress' | 'referral_redeem' | 'learn_banner' | 'payment_success' | 'meter_zone' | ReferralMomentPlace;
    user_type: 'sub' | 'one' | 'free';
  };

  'Referral Banner Viewed': ReferralBannerPayload;
  'Referral Banner Tapped': ReferralBannerPayload;

  'Next Exam Suggested': {
    count: number;
    /** Short names, best first, comma separated. */
    exams: string;
    /** How many of them showed a ready % (the rest had too little data). */
    with_ready_percent: number;
  };

  'Exam Outcome Reported': {
    outcome: 'pass' | 'fail' | 'awaited' | 'didnt_take';
    exam: string;
    marks_given: boolean;
  };

  'Referral Months Redeemed': {
    months: number;
    courses: number;
    months_left: number;
    /** How many of `courses` are exams started with free months (not joined before). */
    new_exams?: number;
  };

  'Saved Images Deleted': {
    place: 'dashboard_profile';
  };

  'Profile Option Clicked': {
    option_selected: string;
  };

  'Profile Edit Started': {
    section_edited: string;
  };

  'Profile Updated': {
    updated_fields: string[];
  };

  'Language Setting Changed': {
    language_type: LanguageType;
    from_language: string;
    to_language: string;
  };
}
