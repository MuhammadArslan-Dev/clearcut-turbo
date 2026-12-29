/**
 * schema.org Course block of a /teaching/<slug> page. Google needs name, description and provider; `image` is
 * optional. One builder for the exam pages (name = short name, image = exam logo) and for the HTET level pages
 * (htet-level-1-prt ...), which have no exam record behind them and used to ship no Course at all.
 */
export function courseSchema({ slug, name, description, image }: { slug: string; name: string; description: string; image?: string | null }) {
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name,
    description,
    url: `https://clearcutoff.in/teaching/${slug}`,
    ...(image ? { image } : {}),
    provider: {
      "@type": "Organization",
      name: "Clear Cutoff",
      url: "https://clearcutoff.in",
      sameAs: "https://clearcutoff.in",
    },
  };
}
