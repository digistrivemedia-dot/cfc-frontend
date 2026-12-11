import { getBookings, getPros } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * `bookings/page.tsx`'s fixed-shape owner queries — `NeedsAttentionTab`'s
 * `{page:1, pageSize:10_000}` (fetches everything to filter stuck bookings
 * client-side; distinct from `AllBookingsTab`'s dynamic query and the
 * dashboard's own `{page:1, pageSize:200}`, so no dedup), `LiveMapTab`'s
 * online-pros snapshot, and `AssignJobsTab`'s pending-bookings/online-pros
 * pair. Each is a single owner call site, revisit-speed only.
 *
 * `AssignJobsTab`'s `handleAssign` doesn't call a real mutation — reading
 * it directly shows it only updates local state and toasts, no
 * `assignProManually` anywhere (same fake-mutation bug class as elsewhere
 * in this app) — so nothing here has a confirmed real invalidation trigger
 * except `overrideBookingStatus`, wired from `StatusOverrideDialog`
 * against `useNeedsAttentionBookingsResource` specifically (the only one
 * of these three whose data a status override actually changes). See
 * `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 6.
 */
export const useNeedsAttentionBookingsResource = createResource(() =>
  getBookings({ page: 1, pageSize: 10_000 }).then((r) => r.items),
);
export const useOnlineProsMapResource = createResource(() =>
  getPros({ online: "online", pageSize: 100 }).then((r) => r.items),
);
export const useAssignJobsBookingsResource = createResource(() =>
  getBookings({ status: "pending", page: 1, pageSize: 100 }).then((r) => r.items),
);
export const useAssignJobsProsResource = createResource(() =>
  getPros({ online: "online", approvalStatus: "approved", pageSize: 100 }).then(
    (r) => r.items,
  ),
);
