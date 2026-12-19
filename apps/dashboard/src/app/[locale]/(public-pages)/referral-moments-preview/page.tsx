import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReferralSummary } from "@/lib/api/referral";
import type { Moment } from "@/lib/referral/moments";
import { AskCard } from "@/components/features/referral/ReferralAsk";

// Dev/QA-only look at the phase 162-3 referral moments with sample data. Not linked from any flow.
// 404 in production. The real cards only show for the GrowthBook variant; this page bypasses that on purpose.
export const metadata: Metadata = { title: "Referral moments preview", robots: { index: false, follow: false } };

const SAMPLE: ReferralSummary = {
  is_active: true,
  referral_code: "PREVIEW",
  link: "https://clearcutoff.in/r/preview",
  user_type: "free",
  offer: { friend_discount_rupees: 100, reward_days: 30, hold_hours: 48, monthly_cap: 6, saved_expiry_months: 6 },
  stats: { friends_joined: 0, friends_paid: 0, months_earned: 0, months_ready: 0, months_in_hold: 0, months_saved: 0, months_used: 0 },
  in_hold: [],
  saved: [],
  cap: { month: "2026-12", used: 0, limit: 6 },
};

const MOMENTS: { moment: Moment; where: string }[] = [
  { moment: "exam_passed", where: "Result: passed the cutoff" },
  { moment: "best_score", where: "Result: new best score" },
  { moment: "streak_7", where: "Learn banner: 7 day streak" },
  { moment: "streak_30", where: "Learn banner: 30 day streak" },
];

export default function ReferralMomentsPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="mx-auto max-w-[720px] space-y-8 p-4 md:p-8">
      <h1 className="heading-medium !font-bold">Referral moments (sample data)</h1>
      <section className="space-y-4">
        <h2 className="heading-small !font-bold">Learn banner, streak wording</h2>
        <p className="body-small text-surface-gray-muted">Today's banner (control), then the two streak versions.</p>
        <AskCard place="learn" summary={SAMPLE} variant="learn" uid={null} moment={null} />
        {MOMENTS.filter((m) => m.moment.startsWith("streak")).map((m) => (
          <div key={m.moment} className="space-y-1">
            <p className="body-xsmall text-surface-gray-muted">{m.where}</p>
            <AskCard place="learn" summary={SAMPLE} variant="learn" uid={null} moment={m.moment} />
          </div>
        ))}
      </section>
      <section className="space-y-4">
        <h2 className="heading-small !font-bold">Card under a daily test result</h2>
        {MOMENTS.filter((m) => !m.moment.startsWith("streak")).map((m) => (
          <div key={m.moment} className="space-y-1">
            <p className="body-xsmall text-surface-gray-muted">{m.where}</p>
            <AskCard place="result" summary={SAMPLE} variant="learn" uid={null} moment={m.moment} />
          </div>
        ))}
      </section>
    </main>
  );
}
