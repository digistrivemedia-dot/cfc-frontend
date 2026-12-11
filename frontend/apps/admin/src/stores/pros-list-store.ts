import { getProWarnings, getPros } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * `pros/page.tsx`'s fixed-shape `getPros` queries, each scoped to exactly
 * the one tab that uses it — revisit-speed caching, not dedup, since each
 * shape is genuinely different (§1.4 of `ZUSTAND-MIGRATION-PLAN-ADMIN.md`).
 * `AllProsTab`'s own query is deliberately excluded: every filter/search/page
 * change is functionally a new query over an unbounded combination space, so
 * a TTL cache would almost never hit and risks serving a stale table after
 * an admin's own mutation elsewhere — the same reasoning that excludes
 * `bookings/page.tsx`'s export-all fetch.
 *
 * `getPros({approvalStatus:"approved", pageSize:100})` is used identically
 * by both `WalletTab` and `IssueWarningDialog`'s pro picker — a genuine
 * same-shape duplicate found while reading `IssueWarningDialog` directly
 * (not called out in the plan's original survey), so it shares one resource
 * rather than getting two.
 */
export const useApprovalsPendingProsResource = createResource(() =>
  getPros({ approvalStatus: "pending", pageSize: 100 }).then((r) => r.items),
);
export const useDocumentsPendingProsResource = createResource(() =>
  getPros({ approvalStatus: "pending", pageSize: 50 }).then((r) => r.items),
);
export const useApprovedProsResource = createResource(() =>
  getPros({ approvalStatus: "approved", pageSize: 100 }).then((r) => r.items),
);
export const useProWarningsResource = createResource(getProWarnings);
