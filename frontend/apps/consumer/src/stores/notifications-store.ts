import { getNotifications, type NotificationFilter } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * Notifications, one resource per filter tab (a closed set of five — see
 * `ZUSTAND-MIGRATION-PLAN.md` Phase 4, same reasoning as bookings' and
 * wallet's per-tab resources). Single call site before this store existed,
 * so the win is revisit speed rather than deduplication.
 */
const BY_FILTER: Record<NotificationFilter, ReturnType<typeof createResource<Awaited<ReturnType<typeof getNotifications>>>>> = {
  all: createResource(() => getNotifications("all")),
  booking: createResource(() => getNotifications("booking")),
  quotation: createResource(() => getNotifications("quotation")),
  offer: createResource(() => getNotifications("offer")),
  reminder: createResource(() => getNotifications("reminder")),
};

/** Same unconditional-hook-order rule as `useBookingsResource`. */
export function useNotificationsResource(filter: NotificationFilter) {
  const all = BY_FILTER.all();
  const booking = BY_FILTER.booking();
  const quotation = BY_FILTER.quotation();
  const offer = BY_FILTER.offer();
  const reminder = BY_FILTER.reminder();
  return { all, booking, quotation, offer, reminder }[filter];
}

/**
 * Call after `markNotificationRead` / `markAllNotificationsRead`. One
 * notification can appear under "all" and under its own kind at once, so
 * both must drop together rather than just the currently-viewed filter.
 */
export function invalidateNotificationsCaches(): void {
  for (const filter of Object.keys(BY_FILTER) as NotificationFilter[]) {
    BY_FILTER[filter].getState().clear();
  }
}
