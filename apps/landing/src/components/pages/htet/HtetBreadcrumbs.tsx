import { Link } from "@/i18n/navigation";
import type { HtetCrumb } from "./HtetShell";

// Plain "Home › HTET › Page" trail from the designs (12px, muted). The JSON-LD
// BreadcrumbList for the same crumbs is rendered by HtetShell.
export default function HtetBreadcrumbs({ items }: { items: HtetCrumb[] }) {
  return (
    <nav aria-label="breadcrumbs" className="body-small text-text-gray-muted">
      <ol className="flex flex-wrap items-center gap-x-1.5">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <li key={item.name} className="flex items-center gap-x-1.5" aria-current={last ? "page" : undefined}>
              {item.url && !last ? <Link href={item.url}>{item.name}</Link> : <span>{item.name}</span>}
              {!last && <span aria-hidden="true">›</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
