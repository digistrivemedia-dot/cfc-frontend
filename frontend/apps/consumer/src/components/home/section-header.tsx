import Link from "next/link";

/**
 * A home-screen section title with an optional "See all" link, matching the
 * mobile app's `SectionHeader` — used by every section here that has one
 * (Browse Categories, Top Services, Most Booked).
 */
export function SectionHeader({
  title,
  seeAllHref,
  seeAllCount,
}: {
  title: string;
  seeAllHref?: string | undefined;
  /** Appended after "See all", e.g. the real service count. Omitted entirely leaves plain "See all". */
  seeAllCount?: number | undefined;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="text-title font-bold tracking-tight text-ink">{title}</h2>
      {seeAllHref && (
        <Link href={seeAllHref} className="shrink-0 text-small font-semibold text-action">
          See all{seeAllCount ? ` ${seeAllCount}` : ""}
        </Link>
      )}
    </div>
  );
}
