import AcademyBanner from "@/components/features/academy/AcademyBanner";
import MainContainer from "@/components/ui/main-container";
import TestListPage from "@/components/features/test-series/pages/testListPage";
import { Metadata } from "next";
import { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
type Props = {
  params: { locale: Locale; courseId: string };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, courseId } = await params;
  const t = await getTranslations({ locale, namespace: "DashboardPage" });

  return {
    title: t("metaTitle"), // e.g. "Settings | ClearCutoff"
    description: t("metaDescription"),
  };
}
export default async function page({ params }: Props) {
  const { locale, courseId } = await params;
  return (
    <div>
      {/* same 950px centred column as the test list, so the banner lines up with it */}
      <MainContainer maxWidth="max-w-[950px]" padding="px-3 pt-4 md:px-0 md:pt-6" className="empty:hidden">
        <AcademyBanner />
      </MainContainer>
      <TestListPage courseId={courseId!} />
    </div>
  );
}
