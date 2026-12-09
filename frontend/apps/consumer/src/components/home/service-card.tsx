import Link from "next/link";
import type { IconType } from "react-icons";
import { IoStar } from "react-icons/io5";
import { cn } from "@cfc/ui";

/**
 * The home screen's service card, matching the mobile app's `ServiceCard`
 * exactly: icon well and title side by side in one row, the rating indented
 * to sit under the title rather than the icon, then a full-width footer.
 *
 * `price`: bold "Starts at ₹x · duration" line only (the first Top Services
 * card). `inlineAction`: duration beside a "Book Now" pill, same row (the
 * second Top Services card). `priceAndAction`: the price line with a
 * full-width "Book Now" button stacked beneath it (every Most Booked card) —
 * a narrower strip card has no room for the price and the pill on one line.
 */
export function ServiceCard({
  name,
  icon: Icon,
  iconTint = "teal",
  rating,
  priceLabel,
  durationLabel,
  bookingLabel,
  href,
  footer = "price",
}: {
  name: string;
  icon: IconType;
  /** Alternates per card, same as mobile's `index % 2` tint. */
  iconTint?: "teal" | "blue";
  rating: number | null;
  priceLabel: string;
  durationLabel?: string | undefined;
  bookingLabel?: string | undefined;
  href: string;
  footer?: "price" | "inlineAction" | "priceAndAction";
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex h-full flex-col rounded-card border border-border bg-surface p-4 shadow-sm",
        "transition-all duration-base hover:-translate-y-1 hover:border-action hover:shadow-md",
        "focus-visible:outline-none focus-visible:outline-focus",
      )}
    >
      <div className="flex-1">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "flex size-tile shrink-0 items-center justify-center rounded-control",
              iconTint === "blue"
                ? "bg-clock-subtle text-clock-ink"
                : "bg-action-subtle text-action",
            )}
          >
            <Icon className="size-6" aria-hidden="true" />
          </span>

          <p className="line-clamp-2 text-body font-bold leading-snug text-ink">
            {name}
          </p>
        </div>

        {/* Indented under the title, not the icon — same as mobile. The
            spacer matches the icon well's own width, so the two line up
            exactly without an arbitrary margin value. */}
        <div className="mt-1 flex items-center gap-3">
          <span className="size-tile shrink-0" aria-hidden="true" />
          <p className="flex items-center gap-1 text-small text-ink-muted">
            {rating === null ? (
              "New"
            ) : (
              <>
                <IoStar className="size-3 text-star" aria-hidden="true" />
                <span className="font-bold text-ink">{rating.toFixed(1)}</span>
              </>
            )}
            {bookingLabel && <>({bookingLabel})</>}
          </p>
        </div>
      </div>

      {footer === "inlineAction" ? (
        <div className="mt-3 flex items-center justify-between gap-2">
          {durationLabel && (
            <span className="text-small font-bold text-ink">{durationLabel}</span>
          )}
          <span className="inline-flex items-center rounded-pill bg-action px-4 py-2 text-small font-bold text-on-action">
            Book Now
          </span>
        </div>
      ) : (
        <>
          <p className="mt-3 text-small font-bold text-ink">
            Starts at {priceLabel}
            {durationLabel && ` · ${durationLabel}`}
          </p>
          {footer === "priceAndAction" && (
            <span className="mt-3 flex items-center justify-center rounded-control bg-action py-3 text-small font-bold text-on-action">
              Book Now
            </span>
          )}
        </>
      )}
    </Link>
  );
}
