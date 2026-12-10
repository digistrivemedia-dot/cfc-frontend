import { useDayStatsResource, useProfileResource } from "./profile-store";
import { clearAllJobsCaches } from "./jobs-store";
import {
  invalidateEarningsCaches,
  usePayoutDestinationsResource,
} from "./earnings-store";
import { invalidateNotificationsCaches } from "./notifications-store";

/**
 * Every cached resource that holds PRO-SPECIFIC data, cleared together on
 * sign-out. A resource store is a module-level singleton, so it survives
 * sign-out in memory. `clear()`, not `invalidate()` — a different pro
 * signing in on the same browser must not see even a stale frame of the
 * previous pro's data while the refetch is in flight.
 *
 * **Not every store belongs here.** `useServiceAreasResource` (also in
 * `profile-store.ts`) is the service-area catalogue — the same list for
 * every pro, not tied to whoever is signed in, so clearing it on sign-out
 * would just force a pointless refetch for the next pro too. Same
 * reasoning as consumer's catalogue store, which isn't in its
 * `resetAllCaches()` either.
 *
 * Called from the two `signOut()` call sites directly (`settings/page.tsx`,
 * `profile/page.tsx`), not from `pro-session.ts`'s `signOut()` itself —
 * `profile-store.ts` needs `currentProId` from that file, so wiring this
 * call the other way round would be a circular import. Add each new store
 * holding pro-specific data from `ZUSTAND-MIGRATION-PLAN-PRO.md`'s later
 * phases to this list.
 */
export function resetAllCaches(): void {
  useProfileResource.getState().clear();
  useDayStatsResource.getState().clear();
  clearAllJobsCaches();
  invalidateEarningsCaches();
  // Not covered by `invalidateEarningsCaches` — that one's triggered by
  // `completeJob`, which has no reason to touch saved payout destinations.
  // Sign-out does: a different pro must not see the previous pro's bank/UPI
  // accounts.
  usePayoutDestinationsResource.getState().clear();
  invalidateNotificationsCaches();
}
