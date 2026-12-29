import Header from "@/components/layout/headers/Header";
import CoursePage from "@/components/pages/CoursePage";
import type { Metadata } from "next";
import { courses, getCourse, isCourseVariantSlug } from "@/lib/data/courses";
import { getExamBySlug } from "@/lib/data/staticExams";
import JsonLd from "@clearcut/ui/json-ld";
import { generateSeoMetadata, SITE_URL } from "@/lib/seo/metadata";
import { courseSchema } from "@/lib/seo/course-schema";
import FloatingButton from "@/components/global/FloatingButton";
import { toLocale, type Locale } from "@/lib/i18n/config";

type Props = { params: Promise<{ slug: string; locale: string }> };

// Page data is the static snapshot in lib/data (no request-time input), so
// every course page is pre-rendered at build time instead of rendered on each
// request. Slugs outside `courses` still render (and are then cached), as before.
export const dynamicParams = true;

export function generateStaticParams() {
  return courses.map((c) => ({ slug: c.slug }));
}

// UI-chrome-only translation for this page's SEO metadata — exam short
// names/full names are proper nouns and stay untranslated on every locale,
// same convention as the sibling exam/[slug]/page.tsx.
const META_COPY: Record<
  Locale,
  {
    genericTitle: (label: string) => string;
    genericDescription: (label: string) => string;
    examTitle: (shortName: string) => string;
    examDescription: (examName: string, shortName: string) => string;
  }
> = {
  en: {
    genericTitle: (label) => `${label} Course | Clear Cutoff`,
    genericDescription: (label) =>
      `Prepare for ${label} with Clear Cutoff — structured video lectures, previous year papers, revision notes, and full-length test series.`,
    examTitle: (shortName) => `${shortName} Preparation Course — PYQs, Notes & Tests | Clear Cutoff`,
    examDescription: (examName, shortName) =>
      `Prepare for the ${examName} with Clear Cutoff — video lectures, PYQs, notes, and test series to help you crack ${shortName}.`,
  },
  hi: {
    genericTitle: (label) => `${label} कोर्स | Clear Cutoff`,
    genericDescription: (label) =>
      `Clear Cutoff के साथ ${label} की तैयारी करें — व्यवस्थित वीडियो लेक्चर, पिछले वर्षों के पेपर, रिवीजन नोट्स, और फुल-लेंथ टेस्ट सीरीज़।`,
    examTitle: (shortName) => `${shortName} तैयारी कोर्स — PYQs, नोट्स और टेस्ट | Clear Cutoff`,
    examDescription: (examName, shortName) =>
      `Clear Cutoff के साथ ${examName} की तैयारी करें — वीडियो लेक्चर, PYQs, नोट्स, और टेस्ट सीरीज़ जो आपको ${shortName} पास करने में मदद करेंगे।`,
  },
  mr: {
    genericTitle: (label) => `${label} कोर्स | Clear Cutoff`,
    genericDescription: (label) =>
      `Clear Cutoff सोबत ${label} ची तयारी करा — सुव्यवस्थित व्हिडिओ लेक्चर्स, मागील वर्षांचे पेपर, उजळणी नोट्स, आणि फुल-लेंथ टेस्ट सीरीज.`,
    examTitle: (shortName) => `${shortName} तयारी कोर्स — PYQs, नोट्स आणि टेस्ट | Clear Cutoff`,
    examDescription: (examName, shortName) =>
      `Clear Cutoff सोबत ${examName} ची तयारी करा — व्हिडिओ लेक्चर्स, PYQs, नोट्स, आणि टेस्ट सीरिज जे तुम्हाला ${shortName} पास करण्यास मदत करतील.`,
  },
};

// Builds a readable, keyword-bearing title fragment for course slugs that
// have no matching STATIC_EXAMS entry (e.g. "htet-level-1-prt"). Without
// this, every such slug fell back to one identical hardcoded string, giving
// Google several distinct sitemap URLs with the same <title>.
function humanizeSlug(slug: string): string {
  const levelMatch = slug.match(/^([a-z]+)-level-(\d+)-([a-z]+)$/i);
  if (levelMatch) {
    const [, exam, level, grade] = levelMatch;
    return `${exam.toUpperCase()} Level ${level} (${grade.toUpperCase()})`;
  }
  return slug
    .split("-")
    .map((word) => (word.length <= 4 ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)))
    .join(" ");
}

// API call commented out — using static data
// async function getLandingData({ slug }: { slug: string }) {
//   try {
//     const res = await fetch(
//       `${process.env.API_URL}/api/blog/exam?short_name=${slug}&first=true`,
//       { next: { revalidate: 1800 } },
//     );
//     if (!res.ok) return null;
//     return await res.json();
//   } catch (error) {
//     console.error(error);
//     return null;
//   }
// }

/**
 * Paid-traffic variants (`uptet-v1` …, see isCourseVariantSlug) keep working
 * but are `noindex, follow`. Their canonical stays self-referencing and they
 * declare no hreflang: noindex together with a canonical pointing at the
 * `<exam>` page would send Google two contradicting signals ("drop this" vs
 * "this is a duplicate of that"), and the variant is not a duplicate anyway
 * (hero + pricing only, the main page has more sections). Phase 136.
 */
function variantMetadata(meta: Metadata): Metadata {
  return {
    ...meta,
    robots: { index: false, follow: true },
    alternates: { canonical: meta.alternates?.canonical },
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const meta = await courseMetadata(await params);
  return isCourseVariantSlug((await params).slug) ? variantMetadata(meta) : meta;
}

async function courseMetadata({ slug, locale }: { slug: string; locale: string }): Promise<Metadata> {
  const resolvedLocale = toLocale(locale);
  const copy = META_COPY[resolvedLocale];
  const exam = getExamBySlug(slug);

  if (!exam) {
    // Still a real, distinct page (see src/lib/data/courses.ts) even when
    // this slug has no matching entry in STATIC_EXAMS — omitting `url` here
    // made generateSeoMetadata fall back to the homepage as canonical,
    // which told Google every such page was a duplicate of "/" and got it
    // dropped from the index ("Alternate page with proper canonical tag").
    // The title/description are derived per-slug (not one shared string) so
    // distinct URLs like htet-level-1-prt / -2-tgt / -3-pgt don't collide.
    const label = humanizeSlug(slug);
    return generateSeoMetadata({
      title: copy.genericTitle(label),
      description: copy.genericDescription(label),
      url: `/teaching/${slug}`,
      locale: resolvedLocale,
    });
  }

  return generateSeoMetadata({
    title: copy.examTitle(exam.short_name),
    description: copy.examDescription(exam.name, exam.short_name),
    url: `/teaching/${slug}`,
    // The course page is fully translated on /hi and /mr — self-canonical.
    locale: resolvedLocale,
    image: exam.logo_url ?? undefined,
    keywords: [exam.short_name, exam.name, "Clear Cutoff", "Course", "Teaching", `${exam.short_name} preparation`],
  });
}

export default async function Course({ params }: Props) {
  const { slug, locale } = await params;
  const resolvedLocale = toLocale(locale);
  const exam = getExamBySlug(slug);
  const course = getCourse(slug);

  return (
    <>
      <div className="flex flex-col">
        <Header items={course?.navLink} />

        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
              { "@type": "ListItem", position: 2, name: "Teaching", item: `${SITE_URL}/teaching` },
              {
                "@type": "ListItem",
                position: 3,
                name: exam?.short_name ?? slug.toUpperCase(),
                item: `${SITE_URL}/teaching/${slug}`,
              },
            ],
          }}
        />

        {exam && (
          <JsonLd data={courseSchema({ slug, name: exam.short_name, description: exam.name, image: exam.logo_url })} />
        )}
        {/* HTET level pages (htet-level-1-prt ...) have no exam record, so build the Course from the slug.
            Paid-traffic variants are noindex and get none. */}
        {!exam && course && !isCourseVariantSlug(slug) && (
          <JsonLd
            data={courseSchema({
              slug,
              name: humanizeSlug(slug),
              description: META_COPY[resolvedLocale].genericDescription(humanizeSlug(slug)),
            })}
          />
        )}

        <CoursePage params={{ slug, locale: resolvedLocale }} data={exam} />
      </div>
      <FloatingButton course={exam?.short_name?.toLowerCase()} />
    </>
  );
}
