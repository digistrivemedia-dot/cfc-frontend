import { getBookings, getDashboardKpis, getJobFeed, getPros, getQuotations } from "@cfc/mocks";
import type { BookingListItem, DashboardKpis, JobFeedItem, QuotationDetail } from "@cfc/types";
import { createResource } from "./create-resource";

export interface DashboardData {
  kpis: DashboardKpis;
  feed: JobFeedItem[];
  queue: QuotationDetail[];
  stalled: BookingListItem[];
  pendingPros: number;
}

/**
 * `(app)/page.tsx`'s main dashboard — 5 fixed-shape queries combined into
 * one derived snapshot. Each shape is its own, distinct from every other
 * screen's query over the same endpoint (`getQuotations({status:"pending",
 * pageSize:50})` here vs. `quotations/page.tsx`'s dynamic `{status,page,
 * pageSize}`; `getBookings({page:1,pageSize:200})` here vs.
 * `NeedsAttentionTab`'s `pageSize:10_000` vs. `AllBookingsTab`'s dynamic
 * query; `getPros({approvalStatus:"pending",pageSize:1})` here, used only
 * for its `.total`, vs. `ApprovalsTab`'s `pageSize:100`) — no dedup, pure
 * revisit-speed caching for when an admin navigates away and back to `/`.
 *
 * Deliberately NOT invalidated from `/quotations`, `/bookings`, or
 * `/pros`'s own mutation handlers — this is a summary snapshot with "quick
 * access" links to the real action queues on those screens, not an action
 * queue itself, so up to 5 minutes of staleness here is the same low-stakes
 * tradeoff Phase 2's analytics reports already accepted. See
 * `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 6.
 */
export const useDashboardResource = createResource<DashboardData>(async () => {
  const [kpis, feed, q, b, p] = await Promise.all([
    getDashboardKpis(),
    getJobFeed(6),
    getQuotations({ status: "pending", pageSize: 50 }),
    getBookings({ page: 1, pageSize: 200 }),
    getPros({ approvalStatus: "pending", pageSize: 1 }),
  ]);

  const queue = [...q.items].sort(
    (a, b2) => (a.minutesRemaining ?? 99) - (b2.minutesRemaining ?? 99),
  );

  const now = Date.now();
  const stalled = b.items.filter((row) => {
    const at = new Date(row.scheduledAt).getTime();
    if (row.status === "pending" && at < now) return true;
    if (row.status === "in_progress" && at < now - 3 * 3_600_000) return true;
    return false;
  });

  return { kpis, feed, queue, stalled, pendingPros: p.total };
});
