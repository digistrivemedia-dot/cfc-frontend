/**
 * Every cached resource holding merchant-specific data, cleared together
 * on sign-out — in principle. In practice **nothing calls this yet**:
 * grepped the whole app for `signOut`/`logout`/`removeItem` and found
 * none. `components/app-shell.tsx`'s "Sign out" is a plain
 * `<Link href="/login">` that never clears the session token
 * `verifyMerchantOtp` stores via `setToken(..., "session")` — a
 * pre-existing bug, not something this caching migration introduced or
 * is trying to fix (see `ZUSTAND-MIGRATION-PLAN-MERCHANT.md` §1.3).
 *
 * This function exists for consistency with consumer's and pro's
 * `reset-all.ts`, and so wiring it in later is a one-line change at
 * whatever the real sign-out handler ends up being, rather than another
 * thing to design from scratch. Until that's fixed, a merchant who signs
 * out and a different merchant who signs in on the same browser will see
 * the first merchant's cached data — same as every other piece of this
 * app's state, since there is currently no session boundary at all.
 */
import { useProfileResource } from "./profile-store";
import { useAllRequestsResource, useDashboardResource, usePendingPreviewResource } from "./requests-store";

export function resetAllCaches(): void {
  useProfileResource.getState().clear();
  useAllRequestsResource.getState().clear();
  useDashboardResource.getState().clear();
  usePendingPreviewResource.getState().clear();
}
