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
  | 'Referral Months Redeemed';

// --- Payloads ---

export interface AccountEventPayloads {
  'Referral Link Shared': {
    share_method: 'whatsapp' | 'share_sheet' | 'copy' | 'remind';
    place: 'referral_page' | 'referral_progress' | 'referral_redeem' | 'learn_banner' | 'payment_success' | 'meter_zone';
    user_type: 'sub' | 'one' | 'free';
  };

  'Referral Months Redeemed': {
    months: number;
    courses: number;
    months_left: number;
    /** How many of `courses` are exams started with free months (not joined before). */
    new_exams?: number;
    /** Phase 163 analytics (2026-12-06): short names of those new exams; [] when none. */
    new_exam_names: string[];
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
