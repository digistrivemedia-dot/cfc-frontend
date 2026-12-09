import Link from "next/link";
import type { IconType } from "react-icons";
import { IoChevronForwardOutline } from "react-icons/io5";

/**
 * All Services "Popular Services" row, ported from the mobile app's
 * `ServiceListRow` exactly: a small teal icon well, name over a one-line
 * summary, and a trailing chevron — distinct from `ServiceCard`, which is
 * card-grid shaped, not a list row.
 */
export function ServiceListRow({
  name,
  summary,
  icon: Icon,
  href,
}: {
  name: string;
  summary: string;
  icon: IconType;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-card border border-border bg-surface p-4 shadow-sm transition-all duration-base hover:border-action hover:shadow-md"
    >
      <span className="flex size-tile shrink-0 items-center justify-center rounded-control bg-action-subtle text-action">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-small font-bold text-ink">{name}</span>
        <span className="block truncate text-caption text-ink-muted">{summary}</span>
      </span>
      <IoChevronForwardOutline className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
    </Link>
  );
}
