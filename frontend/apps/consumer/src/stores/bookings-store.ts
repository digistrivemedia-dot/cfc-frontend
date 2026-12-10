import { getMyBookingCounts, getMyBookings, type BookingTab } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * My Bookings — fetched independently from `bookings/page.tsx` and
 * `profile/page.tsx`'s "Completed" stat before this store existed. See
 * `ZUSTAND-MIGRATION-PLAN.md` Phase 3.
 *
 * `getMyBookings` is parameterised by tab, so it gets one resource PER tab
 * rather than a generic keyed-cache abstraction — there are exactly four
 * tabs, a closed set, and a hardcoded `Record` is simpler than a generic
 * `createKeyedResource` nobody else needs yet.
 */
const BOOKINGS_BY_TAB: Record<BookingTab, ReturnType<typeof createResource<Awaited<ReturnType<typeof getMyBookings>>>>> = {
  upcoming: createResource(() => getMyBookings("upcoming")),
  ongoing: createResource(() => getMyBookings("ongoing")),
  completed: createResource(() => getMyBookings("completed")),
  cancelled: createResource(() => getMyBookings("cancelled")),
};

/**
 * Calls all four tab hooks unconditionally (consistent hook order every
 * render — never index into `BOOKINGS_BY_TAB` directly inside a component),
 * then returns the one the caller asked for.
 */
export function useBookingsResource(tab: BookingTab) {
  const upcoming = BOOKINGS_BY_TAB.upcoming();
  const ongoing = BOOKINGS_BY_TAB.ongoing();
  const completed = BOOKINGS_BY_TAB.completed();
  const cancelled = BOOKINGS_BY_TAB.cancelled();
  return { upcoming, ongoing, completed, cancelled }[tab];
}

export const useBookingCountsResource = createResource(getMyBookingCounts);

/**
 * Call after any mutation that can move a booking between tabs or change
 * the counts — cancel, pay/create, review submission, quotation
 * accept/decline. Clears rather than just marking stale, so the customer
 * never sees a booking still sitting in its old tab for a frame.
 */
export function invalidateBookingsCaches(): void {
  for (const tab of Object.keys(BOOKINGS_BY_TAB) as BookingTab[]) {
    BOOKINGS_BY_TAB[tab].getState().clear();
  }
  useBookingCountsResource.getState().clear();
}
