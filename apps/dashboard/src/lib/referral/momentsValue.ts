// Phase 162-3: the GrowthBook flag for the referral moments. Control = today's asks, nothing new.
// Only the explicit variant value changes anything: a missing flag, GrowthBook down or an unknown value is control.
export const REFERRAL_MOMENTS_FLAG = "dash_all_referral_moments_202612";
export const REFERRAL_MOMENTS_CONTROL = "control";
export const REFERRAL_MOMENTS_ON = "moments";

export function momentsOnFromValue(value: unknown): boolean {
  return value === REFERRAL_MOMENTS_ON;
}
