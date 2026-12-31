/**
 * The one schema.org Organization every app points at, so Google sees a single entity instead of three
 * slightly different ones. Landing's home page adds the extra fields (address, contactPoint ...) on top of
 * this and keeps the same `@id`; blog and tools use it as `publisher`.
 * The bare domain, not www: every www URL answers with a 301 to it.
 */
export const ORGANIZATION_ID = "https://clearcutoff.in/#organization";

export const ORGANIZATION_SCHEMA = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "Clear Cutoff",
  url: "https://clearcutoff.in",
  logo: { "@type": "ImageObject", url: "https://clearcutoff.in/icons/Logo-512x512.png" },
  sameAs: [
    "https://www.instagram.com/clearcutoff_teaching/",
    "https://www.facebook.com/people/Clear-Cutoff-Teaching/61573525911878",
    "https://www.linkedin.com/company/clear-cutoff",
  ],
} as const;
