"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { IoCalendarOutline, IoHomeOutline, IoLocationOutline, IoPersonOutline, IoStarOutline } from "react-icons/io5";
import { getMyBookingCounts, getMyBookings } from "@cfc/mocks";
import type { BookingStatus, ConsumerBooking } from "@cfc/types";
import type { BookingTab } from "@cfc/mocks";
import {
  Badge,
  EmptyState,
  ErrorState,
  Skeleton,
  cn,
  formatCurrency,
  formatDayShort,
  formatTime,
} from "@cfc/ui";
import { RequireAccount } from "@/components/require-account";

/**
 * Customer 25 — My bookings.
 *
 * Inventory: "Tabs: Upcoming / Ongoing / Completed / Cancelled."
 *
 * The tab lives in the URL so a customer who opens a booking and comes back
 * lands on the tab they left, rather than being dropped on Upcoming again.
 *
 * The grouping is in the API, not here: "Upcoming" spans two statuses —
 * a booking with no professional yet, and one with a professional already
 * travelling — and that mapping should not be duplicated on a screen.
 */

const TABS: { id: BookingTab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "ongoing", label: "Ongoing" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

const EMPTY: Record<BookingTab, { title: string; description: string }> = {
  upcoming: {
    title: "Nothing booked yet",
    description: "When you book a service it will appear here.",
  },
  ongoing: {
    title: "No job in progress",
    description: "A booking shows here while a professional is working.",
  },
  completed: {
    title: "No completed jobs yet",
    description: "Finished bookings and their invoices live here.",
  },
  cancelled: {
    title: "Nothing cancelled",
    description: "Cancelled bookings are kept here for your records.",
  },
};

function BookingsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = (params.get("tab") as BookingTab | null) ?? "upcoming";

  const [rows, setRows] = React.useState<ConsumerBooking[] | null>(null);
  const [counts, setCounts] = React.useState<Record<BookingTab, number> | null>(
    null,
  );
  const [error, setError] = React.useState(false);

  const load = React.useCallback(() => {
    setError(false);
    setRows(null);
    Promise.all([getMyBookings(tab), getMyBookingCounts()])
      .then(([list, c]) => {
        setRows(list);
        setCounts(c);
      })
      .catch(() => setError(true));
  }, [tab]);

  React.useEffect(() => load(), [load]);

  return (
    <div className="bg-canvas min-h-screen pb-20 pt-6">
      <div className="mx-auto w-full max-w-wrap px-4 md:px-6">
      <span className="cfc-eyebrow">Your bookings</span>
      <h1 className="mt-3 text-section text-ink">My bookings</h1>

      {/* Scrolls on a phone: four tabs with counts do not fit at 390px. */}
      <div
        role="tablist"
        aria-label="Booking status"
        className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none md:mx-0 md:px-0"
      >
        {TABS.map((t) => {
          const active = t.id === tab;
          const count = counts?.[t.id] ?? null;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => router.push(`/bookings?tab=${t.id}`)}
              className={cn(
                "flex h-touch shrink-0 items-center gap-2 rounded-pill px-3 text-small",
                "transition-colors duration-fast",
                active
                  ? "bg-action text-on-action"
                  : "bg-neutral-subtle text-ink hover:bg-action-subtle",
              )}
            >
              {t.label}
              {count !== null && count > 0 && (
                <span
                  className={cn(
                    "tabular rounded-pill px-1 text-caption font-semibold",
                    active ? "bg-on-action text-action" : "bg-neutral-subtle text-ink-muted",
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="mt-4">
          <ErrorState
            title="We could not load your bookings"
            description="Check your connection and try again."
            action={{ label: "Try again", onClick: load }}
          />
        </div>
      ) : rows === null ? (
        <div className="mt-4 space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-block-sm rounded-card" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-4 rounded-card bg-surface shadow-sm">
          <EmptyState
            icon={<IoCalendarOutline />}
            title={EMPTY[tab].title}
            description={EMPTY[tab].description}
            {...(tab === "upcoming"
              ? {
                  action: {
                    label: "Browse services",
                    onClick: () => router.push("/categories"),
                  },
                }
              : {})}
          />
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((b) => (
            <li key={b.id}>
              <BookingCard booking={b} />
            </li>
          ))}
        </ul>
      )}
      </div>
    </div>
  );
}

/**
 * Mobile collapses the backend's five statuses into the four tabs this
 * screen already groups by — "pending"/"assigned" both read as "Upcoming",
 * "in_progress" and "completed" both read as teal. One map, not a new status
 * colour system: `clock`/`action`/`neutral` are the same tone tokens every
 * other status pill in the app already uses.
 */
const STATUS_PILL: Record<BookingStatus, { label: string; bg: string; text: string }> = {
  pending: { label: "Upcoming", bg: "bg-clock-subtle", text: "text-clock-ink" },
  assigned: { label: "Upcoming", bg: "bg-clock-subtle", text: "text-clock-ink" },
  in_progress: { label: "In progress", bg: "bg-action-subtle", text: "text-action" },
  completed: { label: "Completed", bg: "bg-action-subtle", text: "text-action" },
  cancelled: { label: "Cancelled", bg: "bg-neutral-subtle", text: "text-ink-muted" },
};

function BookingStatusPill({ status }: { status: BookingStatus }) {
  const tone = STATUS_PILL[status];
  return (
    <span className={cn("shrink-0 rounded-pill px-2 py-1 text-caption font-semibold", tone.bg, tone.text)}>
      {tone.label}
    </span>
  );
}

/**
 * One booking, actionable from the list.
 *
 * Laid out the way mobile's own BookingCard is: an icon well, title and
 * reference, the status pill — then a divider, then the facts (slot,
 * address, professional), then a footer with what was paid. Not the previous
 * price-and-chevron-in-the-header shape, which put the status as a plain
 * badge instead of the coloured pill mobile uses.
 */
function BookingCard({ booking }: { booking: ConsumerBooking }) {
  const needsRating = booking.status === "completed" && !booking.rated;
  /**
   * A quotation waiting on this customer.
   *
   * Flagged on the card because a professional is standing in their house
   * waiting for the answer, and until now the only route to that decision was
   * a notification. A customer who opened their bookings list instead saw
   * nothing at all.
   */
  const needsQuoteDecision = booking.quotation?.status === "approved";

  return (
    <Link
      href={`/bookings/${booking.id}`}
      className={cn(
        "block rounded-card bg-surface p-4 shadow-sm",
        "transition-all duration-fast hover:-translate-y-1 hover:border-action hover:shadow-md",
      )}
    >
      <div className="flex items-center gap-3">
        <span className="flex size-tile shrink-0 items-center justify-center rounded-control bg-action-subtle text-action">
          <IoHomeOutline className="size-5" aria-hidden="true" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-body font-bold text-ink">{booking.serviceName}</p>
          <p className="truncate text-caption text-ink-muted">{booking.reference}</p>
        </div>

        <BookingStatusPill status={booking.status} />
      </div>

      {/* ORANGE, and the only orange on this card. Everything else here
          reports a state; these ask the customer to do something, and
          they are the one outstanding task on the screen. */}
      {(needsRating || needsQuoteDecision) && (
        <div className="mt-2 flex items-start gap-3">
          <span className="size-tile shrink-0" aria-hidden="true" />
          <div className="flex flex-1 flex-wrap gap-2">
            {needsRating && <span className="cfc-badge cfc-badge-promo">Rate this</span>}
            {needsQuoteDecision && <span className="cfc-badge cfc-badge-promo">Approval needed</span>}
          </div>
        </div>
      )}

      <div className="mt-3 space-y-2 border-t border-border-soft pt-3">
        <p className="tabular flex items-center gap-2 text-caption text-ink">
          <IoCalendarOutline className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
          {formatDayShort(booking.scheduledAt)}, {formatTime(booking.scheduledAt)}
        </p>

        <p className="flex items-start gap-2 text-caption text-ink">
          <IoLocationOutline className="mt-px size-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <span className="truncate">
            {booking.address.line1}, {booking.address.area}
          </span>
        </p>

        {/* The professional, once there is one. Before that, saying "finding
            a professional" is more use than an empty row. */}
        {booking.pro === null ? (
          <p className="flex items-center gap-2 text-caption text-ink-muted">
            <IoPersonOutline className="size-4 shrink-0" aria-hidden="true" />
            {booking.status === "cancelled"
              ? "No professional was assigned"
              : "Finding a professional near you"}
          </p>
        ) : (
          <div className="flex items-center gap-2 text-caption text-ink">
            <IoPersonOutline className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              {booking.pro.name} · <IoStarOutline className="-mt-px inline size-3 fill-star text-star" aria-hidden="true" /> {booking.pro.rating.toFixed(1)}
            </span>
            {booking.etaMinutes !== null && (
              <Badge tone="live" dot>
                {booking.etaMinutes} min away
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* What the job comes to, not the booking as first placed: with an
          accepted quotation or an on-site extra the two differ, and this list
          is where a customer scans for what they owe. */}
      <div className="mt-3 flex items-center justify-between border-t border-border-soft pt-3">
        <span className="text-caption text-ink-muted">
          {booking.status === "cancelled" ? "Refunded" : "Total paid"}
        </span>
        <span className="tabular text-body font-bold text-action">
          {formatCurrency(booking.amountPayablePaise ?? booking.totalPaise)}
        </span>
      </div>
    </Link>
  );
}

function BookingsPageInner() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-screen-lg px-4 py-6 md:px-6 lg:px-8">
          <Skeleton className="h-block-md rounded-card" />
        </div>
      }
    >
      <BookingsInner />
    </Suspense>
  );
}

/**
 * Everything on this screen is the signed-in customer's own. A visitor without
 * an account is offered one rather than being shown somebody else's.
 */
export default function BookingsPage() {
  return (
    <RequireAccount
      title="Sign in to see your bookings"
      description="Your upcoming, ongoing and past jobs live here once you have an account."
    >
      <BookingsPageInner />
    </RequireAccount>
  );
}
