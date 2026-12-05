import { Metadata } from "next";
import { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import ReferralHome from "@/components/features/referral/ReferralHome";

type Props = {
  params: Promise<{ locale: Locale }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "ReferralPage" });

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
  };
}

// Phase 163: Refer & earn (design 2A / 7A).
export default function ReferralPage() {
  return <ReferralHome />;
}
