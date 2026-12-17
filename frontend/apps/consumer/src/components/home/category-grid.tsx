import Link from "next/link";
import { cn } from "@cfc/ui";
import type { CategoryTile } from "@/app/(home)/use-catalogue";

/**
 * A grid of solid-tone icon tiles, matching the mobile app's `CategoryGrid`
 * (icon + label, no photography). Two variants, matching mobile's own two
 * call sites:
 *
 * `home` (default) — the 4-column, taller tile the Home screen's four
 * curated categories use. Mobile assigns the tone per CATEGORY there, not by
 * position — its own `homeCategories` fixture is teal/blue/teal/teal for
 * Cleaning/Plumbing/Electrician/Pest control, so "Plumbing" is the one tile
 * that is ever blue.
 *
 * `services` — the 3-column, near-square tile the All Services screen's
 * full catalogue uses. Mobile auto-cycles the tone there by position
 * (`TONE_CYCLE`, 4 closely-related teal/blue shades per group) because it is
 * showing every sub-category, not four hand-picked ones. This ports that as
 * a 2-tone teal/blue alternation — mobile's extra two shades are 1-2 hex
 * steps from the other two and read as the same colour on a screen, so a
 * 4-way cycle isn't worth the extra tokens.
 *
 * Distinct from `SubCategoryTile` (`src/components/subcategory-tile.tsx`),
 * which is a photographic tile used elsewhere on `/browse` — a different
 * section with a different job.
 */
const BLUE_TILES = new Set(["Plumbing"]);

export function CategoryGrid({
  tiles,
  variant = "home",
}: {
  tiles: Pick<CategoryTile, "name" | "label" | "icon" | "href">[];
  variant?: "home" | "services";
}) {
  return (
    <div
      className={cn(
        "grid gap-2 sm:gap-3",
        variant === "services" ? "grid-cols-3" : "grid-cols-4 cfc-md:grid-cols-6",
      )}
    >
      {tiles.map((t, i) => {
        const blue = variant === "services" ? i % 2 === 1 : BLUE_TILES.has(t.name);
        return (
          <Link
            key={t.name}
            href={t.href}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-card p-2 text-center",
              variant === "services" ? "aspect-tile-wide" : "aspect-tile",
              "transition-transform duration-base hover:-translate-y-1",
              blue ? "bg-clock text-on-structure" : "bg-action text-on-action",
            )}
          >
            <t.icon className="size-8" aria-hidden="true" />
            <span className="line-clamp-2 text-caption font-bold leading-tight">
              {t.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
