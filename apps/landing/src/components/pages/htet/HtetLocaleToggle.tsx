"use client";

import Button from "@clearcut/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/lib/i18n/config";

// The Hindi / English switch from the page designs. The URL is the only source
// of truth for the language (same page, other locale prefix).
export default function HtetLocaleToggle({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const toHindi = locale !== "hi";

  return (
    <Button asChild variant="outlined" size="sm" rounded="50px" className="shrink-0 !px-3.5">
      <Link href={pathname} locale={toHindi ? "hi" : "en"} hrefLang={toHindi ? "hi" : "en"}>
        {toHindi ? "हिन्दी" : "English"}
      </Link>
    </Button>
  );
}
