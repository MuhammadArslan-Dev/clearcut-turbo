import type { Metadata } from "next";
import BlogPostGrid from "@/components/blog/blog-post-grid";
import CustomBreadcrumbs from "@/components/breadcrumbs/custom-breadcrumbs";
import MainContainer from "@/components/main-container";
import { getHindiPostSlugs, getPostsByExam } from "@/lib/api/posts";
import { toCardPost } from "@/lib/blog/card-post";
import { localeAlternates } from "@/lib/seo/locale-alternates";
import { resolveExamOrThrow, examLabelOf } from "@/lib/api/exams";
import { blogListingRobots, examBlogBreadcrumbs } from "@/lib/blog/exam-blog-seo";
import { ALLOWED_EXAMS } from "@/lib/exams";
import { notFound } from "next/navigation";
import { siteConfig } from "@/lib/metadata";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || siteConfig.url).replace(
  /\/$/,
  "",
);

type Params = {
  params: Promise<{ locale: string; examName: string }>;
};

/* Cached (ISR), rendered on first visit, regenerated in the background at
   most once a day (CC-151). It rendered on every request before (TTFB
   0.65–1.75 s). 24 h, not 1 h: each regeneration costs ~20 Vercel ISR write
   units and the Hobby plan has 200K a month (see
   lib/question-bank/route-cache.ts). A CMS edit shows within a day. */
export const revalidate = 86400;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: Params): Promise<Metadata> {
  const { locale, examName } = await params;
  // Use the resolved exam name (e.g. "CTET") for the title rather than the raw
  // URL segment (which would render "Ctet" for /ctet). Unknown exam: the page
  // below 404s, so no metadata is built for it. A CMS failure throws (never
  // a cached 404 or noindex for a real exam).
  const exam = await resolveExamOrThrow(examName);
  if (!exam?.exam_id) return {};
  const examLabel = examLabelOf(exam, examName);
  // /hi lists the posts' Hindi titles and excerpts — a real Hindi version only
  // when at least one post has Hindi copy in the CMS. The posts read is the
  // same request the page makes (deduplicated by Next's fetch memo).
  const [hindiPosts, posts] = await Promise.all([
    getHindiPostSlugs(exam.exam_id, { strict: true }),
    getPostsByExam(exam.exam_id, { locale, strict: true }),
  ]);
  const robots = blogListingRobots(posts.length);
  const { canonical: canonicalUrl, languages } = localeAlternates({
    siteUrl: SITE_URL,
    path: `/${examName}/blog`,
    locale,
    hiTranslated: hindiPosts.size > 0,
  });
  const description =
    locale === "hi"
      ? `${examLabel} की तैयारी के लिए गाइड, रणनीति और परीक्षा से जुड़े लेख – Clear Cutoff ब्लॉग।`
      : `${examLabel} exam guides, preparation strategy, syllabus and pattern explained – articles from the Clear Cutoff blog.`;

  return {
    title: locale === "hi" ? `${examLabel} ब्लॉग – तैयारी गाइड और टिप्स` : `${examLabel} Blog – Exam Guides & Preparation Tips`,
    description,
    ...(robots ? { robots } : {}),
    alternates: {
      canonical: canonicalUrl,
      ...(languages ? { languages } : {}),
    },
    openGraph: {
      title: `${examLabel} Blog | ${siteConfig.name}`,
      description,
      url: canonicalUrl,
      siteName: siteConfig.name,
      type: "website",
      images: [{ url: siteConfig.ogImage, alt: `${examLabel} Blog` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${examLabel} Blog`,
      description,
      images: [siteConfig.ogImage],
    },
  };
}

export default async function ExamBlogListingPage({ params }: Params) {
  const { locale, examName } = await params;
  // The URL segment may be a short form ("ctet") rather than the exam_id
  // ("teaching_CTET"); resolve it so the query matches. A segment that names
  // no CMS exam is a real 404 (it rendered an empty 200 "Foobar Blog" before
  // — a soft 404, phase 136). Exams outside ALLOWED_EXAMS (no question bank)
  // still have a blog here. CMS failures throw: 5xx, never a cached 404.
  const exam = await resolveExamOrThrow(examName);
  if (!exam?.exam_id) notFound();
  const posts = await getPostsByExam(exam.exam_id, { locale, strict: true });
  const examLabel = examLabelOf(exam, examName);

  const localePrefix = locale === "en" ? "" : `/${locale}`;
  const breadcrumbItems = examBlogBreadcrumbs({
    localePrefix,
    examName,
    examLabel,
    hasExamHub: ALLOWED_EXAMS.includes(examName.toLowerCase()),
  });
  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      {
        "@type": "ListItem",
        position: 2,
        name: `${examLabel} Blog`,
        item: `${SITE_URL}${localePrefix}/${examName}/blog`,
      },
    ],
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      {/* Hero */}
      <div className="border-b border-slate-200 bg-white">
        <MainContainer padding="py-12" maxWidth="max-w-[1100px]" bgColor="">
          <div className="px-4">
            <CustomBreadcrumbs
              padding="0px 0px 16px 0px"
              isShow={true}
              items={breadcrumbItems}
            />
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
              Blog & Preparation Guides
            </h1>
            <p className="mt-3 max-w-2xl text-base text-slate-600">
              Strategy, syllabus breakdowns and study plans to help you clear{" "}
              {examLabel}.
            </p>
          </div>
        </MainContainer>
      </div>

      {/* Grid (search + featured + load-more handled client-side) */}
      <MainContainer padding="py-10" maxWidth="max-w-[1100px]" bgColor="">
        <div className="px-4">
          <BlogPostGrid posts={posts.map(toCardPost)} examName={examName} locale={locale} />
        </div>
      </MainContainer>
    </div>
  );
}
