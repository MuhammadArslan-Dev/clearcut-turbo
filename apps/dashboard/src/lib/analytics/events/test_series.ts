// src/lib/analytics/events/test_series.ts

export type TestSeriesEventName =
  | 'Test List Filtered'
  | 'Test Card Clicked'
  | 'Test Details Viewed'
  | 'Test Started'
  | 'Question Viewed'
  | 'Question Status Changed'
  | 'Question Answered'
  | 'Test Question Navigated'
  | 'Test Submitted'
  | 'Performance Report Viewed'
  | 'Performance Report Tab Viewed'
  | 'Performance Report Shared'
  | 'Report Question Expanded'
  | 'Test Retake Initiated'
  // CC-103: left an in-progress test (no existing event covered it).
  | 'Test Abandoned'
  // CC-196: a credited test was refused because the free credits are used up.
  | 'Test Locked';

export interface TestSeriesEventPayloads {
  // CC-196: the free-credits lock screen opened (once per open, never per tap).
  'Test Locked': {
    exam?: string;
    /** sectional | chapter | full-length | daily_test | unknown */
    test_type: string;
    credits_used: number | null;
    /** Where the lock was hit: a card tap, the daily card, or the server refusing the start. */
    source: 'test_card' | 'daily_card' | 'test_start' | 'cutoff_meter';
    /** Marks short of the cutoff; null = no Cutoff Meter; <= 0 = already above it. */
    gap: number | null;
    free_credits_variant?: string;
  };

  'Test Abandoned': {
    test_id: string;
    test_type: string;
    course_id?: string;
    reason: 'page_closed' | 'idle_30m';
    answered: number;
  };

  'Test List Filtered': {
    filter_type: string;
  };

  'Test Card Clicked': {
    test_id: string;
    test_name: string;
    test_status: string;
  };

  'Test Details Viewed': {
    test_id: string;
    test_name: string;
    source: string;
    test_type: string;
    test_status: string;
    attempt_number: number;
    is_retake: boolean;
  };

  'Test Started': {
    test_id?: string;
    source_topic_id?: string;
    source_topic_name?: string;
    section_id?: string;
    section_name?: string;
    test_session_id: string;
    // Sent by the Practice Test and Daily Test ("practice_test" | "daily_test").
    test_type?: string;
    course_id?: string;
    exam?: string;
    total_questions?: number;
    /** Daily test A/B (phase 167): adaptive | standard. */
    test_mode?: string;
  };

  'Question Viewed': {
    test_id: string;
    test_type: string;
    test_session_id: string;
    question_id: string;
    question_position: number;
  };

  'Question Status Changed': {
    test_id: string;
    test_session_id: string;
    question_id: string;
    new_status: string;
  };

  'Question Answered': {
    is_correct: boolean;
  };

  'Test Question Navigated': {
    test_id: string;
    test_type: string;
    test_session_id: string;
    navigation_method: string;
    from_question_position: number;
    to_question_position: number;
    question_state_on_departure: string;
  };

  // Sent since CC-103 (lib/analytics/testFunnel.ts) after end-exam saved it.
  'Test Submitted': {
    test_id: string;
    test_type: string;
    test_session_id: string;
    attempt_number?: number;
    correct_count: number;
    incorrect_count: number;
    unattempted_count: number;
    score: number;
    percent_score: number;
    submission_reason: string;
    time_taken_seconds?: number;
    exam?: string;
    course_id?: string;
    section_name?: string;
    total_questions?: number;
    test_mode?: string;
    language?: string;
  };

  'Performance Report Viewed': {
    test_id: string;
    test_type: string;
    attempt_number?: number;
    score: number;
    entry_point: string;
  };

  'Performance Report Tab Viewed': {
    test_id: string;
    attempt_number?: number;
    tab_name: string;
  };

  'Performance Report Shared': {
    test_id: string;
    attempt_number: number;
    score: number;
    share_method: string;
  };

  'Report Question Expanded': {
    test_id: string;
    question_id: string;
    attempt_number: number;
    answer_status: string;
  };

  'Test Retake Initiated': {
    test_id: string;
    test_name: string;
    test_type: string;
    restarting_from_attempt: number;
    previous_score: number;
    source: string;
  };
}
