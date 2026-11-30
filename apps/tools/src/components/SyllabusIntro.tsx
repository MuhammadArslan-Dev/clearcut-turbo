import Breadcrumbs from "@clearcut/ui/breadcrumbs";
import HomeIcon from "@clearcut/ui/icons/HomeIcon";
import Text from "@clearcut/ui/text";
import { getSyllabusStrings } from "@/lib/syllabusTrackerStrings";
import { SYLLABUS_FOCUS_SCRIPT } from "@/lib/syllabusFocus";
import type { Locale } from "@/lib/dictionary";

/**
 * Server-rendered top of the Syllabus Tracker: breadcrumb, the page's only
 * <h1> and one line of explanation. The tracker below is client-only, so this
 * is what a crawler (or a visitor on a slow phone) reads first.
 */
export default function SyllabusIntro({ locale = "en" }: { locale?: Locale }) {
  const t = getSyllabusStrings(locale);

  return (
    <div data-cc-intro="" className="max-w-[1080px] mx-auto px-4 pt-4 md:pt-6">
      <script dangerouslySetInnerHTML={{ __html: SYLLABUS_FOCUS_SCRIPT }} />
      <Breadcrumbs data-cc-aside="" aria-label="breadcrumbs" className="body-small text-text-gray-muted mb-3 md:mb-4">
        <a href="https://clearcutoff.in" className="flex items-center gap-2 hover:text-brand">
          <HomeIcon size={12} color="currentColor" aria-hidden="true" />
          {t.crumbHome}
        </a>
        {/* Absolute: the tools hub is English only (/hi/tools redirects to it). */}
        <a href="https://clearcutoff.in/tools" className="hover:text-brand">
          {t.crumbTools}
        </a>
        <span aria-current="page" className="text-text-gray-normal">{t.crumbTracker}</span>
      </Breadcrumbs>
      <Text as="h1" data-cc-title="" variant="heading-large" weight="semibold" color="gray-normal">
        {t.pageTitle}
      </Text>
      <Text as="p" data-cc-aside="" variant="body-medium" color="gray-muted" className="mt-1">
        {t.pageSubtitle}
      </Text>
    </div>
  );
}
