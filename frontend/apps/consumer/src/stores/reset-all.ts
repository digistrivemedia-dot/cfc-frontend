import { useProfileResource } from "./profile-store";
import { invalidateBookingsCaches } from "./bookings-store";
import { invalidateWalletCaches } from "./wallet-store";
import { invalidateNotificationsCaches } from "./notifications-store";

/**
 * Every cached resource, cleared together on sign-out.
 *
 * A resource store is a module-level singleton, so it survives sign-out in
 * memory. `clear()`, not `invalidate()` — a different customer signing in
 * on the same browser must not see even a stale frame of the previous
 * customer's data while the refetch is in flight. Add each new store from
 * `ZUSTAND-MIGRATION-PLAN.md`'s later phases to this list.
 */
export function resetAllCaches(): void {
  useProfileResource.getState().clear();
  invalidateBookingsCaches();
  invalidateWalletCaches();
  invalidateNotificationsCaches();
}
