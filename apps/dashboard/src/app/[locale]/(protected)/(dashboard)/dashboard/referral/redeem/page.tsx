import { Metadata } from "next";
import { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import ReferralRedeem from "@/components/features/referral/ReferralRedeem";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Referral.redeem" });

  return { title: t("title") };
}

// Phase 163: put free months on exams (design 4A-4D).
export default function ReferralRedeemPage() {
  return <ReferralRedeem />;
}
