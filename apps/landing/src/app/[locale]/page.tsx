import { Suspense } from "react";
import Header from "@/components/layout/headers/Header";
import LandingPage from "@/components/pages/LandingPage";
import FloatingButton from "@/components/global/FloatingButton";
import FooterWrap from "@/components/layout/FooterWrap";
import { generateSeoMetadata } from "@/lib/seo/metadata";
import { toLocale, type Locale } from "@/lib/i18n/config";
import JsonLd from "@clearcut/ui/json-ld";
import { ORGANIZATION_ID, ORGANIZATION_SCHEMA } from "@clearcut/ui/organization-schema";

// ── Make this page fully static + cacheable ──
export const dynamic = "force-static";
export const revalidate = 3600; // rebuild at most once per hour

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  // Same @id as the publisher in blog and tools, so Google sees one organization.
  "@id": ORGANIZATION_ID,
  name: "Clear Cutoff",
  alternateName: "ClearCutoff",
  url: "https://clearcutoff.in",
  // The bare domain, not www: every www URL answers with a 301 to it.
  logo: ORGANIZATION_SCHEMA.logo.url,
  description:
    "Clear Cutoff helps you crack teaching exams like CTET, HTET, UPTET, REET, and HPTET with focused courses, PYQs, notes, and test series.",
  // Google's own Organization example puts telephone/email directly on the
  // organization, in addition to (not instead of) a more specific
  // contactPoint below — same values, just also exposed at this level.
  telephone: "+91-7210708599",
  email: "hi@clearcutoff.in",
  foundingDate: "2025-02-13",
  // GSTIN (Indian tax ID) — taxID, not vatID, since GST is India's tax
  // regime rather than EU-style VAT.
  taxID: "06BZUPD0626B1ZQ",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Merton, Omaxe North Avenue, Sector 15",
    addressLocality: "Bahadurgarh",
    addressRegion: "Haryana",
    postalCode: "124507",
    addressCountry: "IN",
  },
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+91-7210708599",
    email: "hi@clearcutoff.in",
    // schema.org's own ContactPoint examples use "customer service" — not
    // "customer support" — as the conventional value for this field.
    contactType: "customer service",
    availableLanguage: ["English", "Hindi", "Marathi"],
  },
  sameAs: [...ORGANIZATION_SCHEMA.sameAs],
};

const webSiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Clear Cutoff",
  url: "https://clearcutoff.in",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: "https://clearcutoff.in/teaching?q={search_term_string}",
    },
    "query-input": "required name=search_term_string",
  },
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "What is Clear Cutoff, and how can it help me crack Teaching Exams?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Clear Cutoff is a smart exam preparation platform designed specifically for teaching exams like CTET, HTET, UPTET, REET, and HPTET. We provide Previous Year Questions (PYQs) with solutions, detailed video lectures from multiple teachers, revision notes, Sectional and Full-Length Tests to track your progress, and a Refund Guarantee if you complete the course and still don't pass.",
      },
    },
    {
      "@type": "Question",
      name: "Why should I choose Clear Cutoff over other platforms?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Clear Cutoff focuses purely on exam-oriented learning with a structured plan, multiple teacher options, Mini Tests, Full-Length Tests including all PYQs, a realistic exam experience, and a Refund Guarantee if you follow the course and still don't pass.",
      },
    },
    {
      "@type": "Question",
      name: "Is there a free trial available?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Yes. For 3 days you get the first chapter of every subject (videos and notes), the first test of every chapter, section and paper, and today's daily test — free, no card needed. Everything else unlocks when you choose a plan.",
      },
    },
  ],
};

const items = [
  { label: "pricing", href: "#pricing", id: "pricing-section" },
  { label: "features", href: "#features", id: "features-section" },
  { label: "faqs", href: "#faqs", id: "faqs-section" },
];

// The page is fully translated on /hi and /mr and self-canonical there, so its title and description are too
// (they used to be English on every locale).
const META_COPY: Record<Locale, { title: string; description: string }> = {
  en: {
    title: "Clear Cutoff — Crack HTET, CTET, UPTET & More",
    description:
      "Clear Cutoff helps you crack CTET, HTET, UPTET, REET, and HPTET with video lectures, PYQs, revision notes, and full-length test series — plus a refund guarantee.",
  },
  hi: {
    title: "Clear Cutoff: HTET, CTET, UPTET और अन्य परीक्षाओं की तैयारी",
    description:
      "Clear Cutoff के साथ CTET, HTET, UPTET, REET और HPTET की तैयारी करें। वीडियो लेक्चर, पिछले वर्षों के पेपर, रिवीजन नोट्स और फुल-लेंथ टेस्ट सीरीज़, साथ में रिफंड गारंटी।",
  },
  mr: {
    title: "Clear Cutoff: HTET, CTET, UPTET आणि इतर परीक्षांची तयारी",
    description:
      "Clear Cutoff सोबत CTET, HTET, UPTET, REET आणि HPTET ची तयारी करा. व्हिडिओ लेक्चर्स, मागील वर्षांचे पेपर, उजळणी नोट्स आणि फुल-लेंथ टेस्ट सिरीज, तसेच रिफंड गॅरंटी.",
  },
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const copy = META_COPY[toLocale(locale)];
  return generateSeoMetadata({
    title: copy.title,
    description: copy.description,
    keywords: ["CTET", "HTET", "UPTET", "REET", "HPTET", "teaching exam preparation", "Clear Cutoff"],
    url: "/",
    locale: toLocale(locale),
  });
}

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const resolvedLocale = toLocale(locale);

  return (
    <>
      <JsonLd data={organizationSchema} />
      <JsonLd data={webSiteSchema} />
      <JsonLd data={faqSchema} />
      <Header items={items} />
      <LandingPage locale={resolvedLocale} />
      <FloatingButton />
      <FooterWrap />
    </>
  );
}