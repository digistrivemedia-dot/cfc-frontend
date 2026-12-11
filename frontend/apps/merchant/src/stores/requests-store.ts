import { getMaterialRequests, getMerchantDashboard } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The material-requests queue and the dashboard counts.
 *
 * `useAllRequestsResource` wraps the one query
 * (`getMaterialRequests({pageSize: 100})`) that
 * `components/request-list.tsx` makes — shared by the 4 queue screens
 * (requests/preparing/ready/completed), each of which used to trigger it
 * independently. `useDashboardResource` wraps `getMerchantDashboard()`,
 * previously refetched on **every route change** in
 * `components/app-shell.tsx` (see `ZUSTAND-MIGRATION-PLAN-MERCHANT.md`
 * §1.1 for why that was wasteful, not just uncached, and why caching it
 * properly is actually *more* correct, not less, once invalidation is
 * wired at the 5 mutation points below).
 *
 * `usePendingPreviewResource` wraps the dashboard's own smaller query
 * (`{status: "pending", pageSize: 10}`) — a different shape from
 * `useAllRequestsResource`, single call site, cached for revisit speed
 * only, same tier as consumer's wallet/notifications.
 */
export const useAllRequestsResource = createResource(() => getMaterialRequests({ pageSize: 100 }));
export const useDashboardResource = createResource(getMerchantDashboard);
export const usePendingPreviewResource = createResource(() =>
  getMaterialRequests({ status: "pending", pageSize: 10 }),
);

/**
 * Call after any of the 5 material-request mutations
 * (`acceptMaterialRequest`, `proposeMaterialRequestPrice`,
 * `rejectMaterialRequest`, `markMaterialRequestReady`,
 * `markMaterialRequestCollected`) — all in `requests/[id]/page.tsx`.
 * Each one can move a request between queues and change every count on
 * the dashboard, so all three resources clear together rather than
 * trying to compute which one actually changed.
 */
export function invalidateRequestsCaches(): void {
  useAllRequestsResource.getState().clear();
  useDashboardResource.getState().clear();
  usePendingPreviewResource.getState().clear();
}
