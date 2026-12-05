import { Metadata } from "next";
import { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import ReferralProgress from "@/components/features/referral/ReferralProgress";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Referral.progress" });

  return { title: t("title") };
}

// Phase 163: friends + months (design 3A / 3B / 6A / 6B).
export default function ReferralProgressPage() {
  return <ReferralProgress />;
}
