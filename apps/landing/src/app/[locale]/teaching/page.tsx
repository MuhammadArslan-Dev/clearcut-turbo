import Header from "@/components/layout/headers/Header";
import TeachingPage from "@/components/pages/TeachingPage";
import { Suspense } from "react";
import { generateSeoMetadata, SITE_URL } from "@/lib/seo/metadata";
import FloatingButton from "@/components/global/FloatingButton";
import FooterWrap from "@/components/layout/FooterWrap";
import JsonLd from "@clearcut/ui/json-ld";
import { STATIC_EXAMS } from "@/lib/data/staticExams";
import { toLocale, type Locale } from "@/lib/i18n/config";

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Teaching", item: `${SITE_URL}/teaching` },
  ],
};

// Google's Course rich result requires an ItemList of at least 3 courses on
// a "summary page" (docs: developers.google.com/search/docs/appearance/
// structured-data/course) — a bare Course block on each individual
// /teaching/[slug] page (already present there) does not qualify on its own.
// short_name -> live page slug is a manual map because it doesn't match
// getExamBySlug's own matching (e.g. short_name "UP PGT" has a space, the
// route is "/teaching/uppgt"), and "ugc" has no course page yet (404).
const COURSE_PAGE_SLUG: Record<string, string> = {
  HTET: "htet",
  REET: "reet",
  CTET: "ctet",
  UPTET: "uptet",
  HPTET: "hptet",
  "UP PGT": "uppgt",
  "UP TGT": "uptgt",
};

function getCourseListSchema() {
  const items = STATIC_EXAMS.filter((e) => e.status === "Active" && COURSE_PAGE_SLUG[e.short_name]).map(
    (exam, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Course",
        url: `https://clearcutoff.in/teaching/${COURSE_PAGE_SLUG[exam.short_name]}`,
        name: exam.name,
        // Own sentence, not a copy of `name`: Google shows about 60 characters of the description.
        description: `${exam.name} (${exam.short_name}) preparation: video lectures, previous year questions, notes and test series.`,
        provider: {
          "@type": "Organization",
          name: "Clear Cutoff",
          url: "https://clearcutoff.in",
          sameAs: "https://clearcutoff.in",
        },
      },
    }),
  );

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: items,
  };
}

// /hi and /mr render a fully translated course list, so each locale is its
// own canonical (not a duplicate of the English page).
const META_COPY: Record<Locale, { title: string; description: string }> = {
  en: {
    title: "All Teaching Exam Courses | Clear Cutoff",
    description:
      "Explore all teaching exam courses on Clear Cutoff — HTET, CTET, UPTET, REET, HPTET and more. Course content, test series, PYQs, and video lectures for every state TET exam.",
  },
  hi: {
    title: "सभी टीचिंग एग्ज़ाम कोर्स | Clear Cutoff",
    description:
      "Clear Cutoff पर सभी टीचिंग एग्ज़ाम के कोर्स देखें: HTET, CTET, UPTET, REET, HPTET और अन्य। हर राज्य के TET के लिए कोर्स कंटेंट, टेस्ट सीरीज़, PYQs और वीडियो लेक्चर।",
  },
  mr: {
    title: "सर्व टीचिंग परीक्षा कोर्सेस | Clear Cutoff",
    description:
      "Clear Cutoff वर सर्व टीचिंग परीक्षांचे कोर्सेस पहा: HTET, CTET, UPTET, REET, HPTET आणि इतर. प्रत्येक राज्याच्या TET साठी कोर्स कंटेंट, टेस्ट सिरीज, PYQs आणि व्हिडिओ लेक्चर्स.",
  },
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const copy = META_COPY[toLocale(locale)];
  return generateSeoMetadata({
    title: copy.title,
    locale: toLocale(locale),
    description: copy.description,
    url: "/teaching",
    keywords: [
      "CTET course",
      "HTET course",
      "UPTET course",
      "REET course",
      "HPTET course",
      "teaching exam courses",
      "TET preparation",
      "Clear Cutoff courses",
    ],
  });
}

export default async function Teaching({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const resolvedLocale = toLocale(locale);
  return (
    <>
      <JsonLd data={getCourseListSchema()} />
      <JsonLd data={breadcrumbSchema} />
      <div className="min-h-screen flex flex-col">
        <Header />

        <Suspense
          fallback={
            <div className="flex items-center justify-center">
              Loading course...
            </div>
          }
        >
          <TeachingPage locale={resolvedLocale} />
        </Suspense>
      </div>
      <FloatingButton />
      <FooterWrap />
    </>
  );
}
