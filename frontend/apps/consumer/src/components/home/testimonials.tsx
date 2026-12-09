import { IoStar } from "react-icons/io5";
import { SnapScroller, initials } from "@cfc/ui";
import type { Review } from "@cfc/types";
import { SectionHeader } from "./section-header";

/**
 * Customer reviews, ported from the mobile app's `TestimonialCard` exactly:
 * a single star + bold score (not a five-star row), a 3-line quote, then a
 * round teal avatar with initials beside the name and service. No quote
 * icon, no divider — mobile's card carries neither. Shared between the home
 * page and `/browse`.
 */
export function Testimonials({ reviews }: { reviews: Review[] }) {
  return (
    <section className="mt-8">
      <SectionHeader title="What Our Customers Say" />
      <SnapScroller columns={3} aria-label="Customer testimonials">
        {reviews.map((r) => (
          <TestimonialCard key={r.id} review={r} />
        ))}
      </SnapScroller>
    </section>
  );
}

function TestimonialCard({ review }: { review: Review }) {
  return (
    <figure className="flex h-full flex-col rounded-card border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-center gap-1 text-small text-ink-muted">
        <IoStar className="size-3 text-star" aria-hidden="true" />
        <span className="font-bold text-ink">{review.rating.toFixed(1)}</span>
      </div>

      <blockquote className="mt-2 line-clamp-3 text-small leading-relaxed text-ink">
        {review.body}
      </blockquote>

      <figcaption className="mt-4 flex items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-pill bg-action text-caption font-bold text-on-action">
          {initials(review.authorName)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-small font-bold text-ink">{review.authorName}</p>
          <p className="truncate text-caption text-ink-muted">{review.serviceName}</p>
        </div>
      </figcaption>
    </figure>
  );
}
