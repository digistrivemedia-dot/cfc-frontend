import {
  getCommissionRules,
  getGstReport,
  getPricingRules,
  getRefunds,
  getSettlements,
} from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * Revisit-speed caches for `services/page.tsx`'s pricing/commission tab and
 * `payments/page.tsx`'s settlement/refunds/GST tabs — each a single no-arg
 * owner call site, not dedup. See `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 5.
 *
 * None of these have a confirmed real mutation to invalidate on: reading
 * each tab's "save"/"decide" handler directly shows `updateCommissionRule`
 * and refund approve/reject never call a server mutation (local state +
 * toast only) — the same fake-mutation bug class as Phase 3's block/unblock
 * and wallet-adjustment findings, pre-existing and out of scope here.
 */
export const usePricingRulesResource = createResource(getPricingRules);
export const useCommissionRulesResource = createResource(getCommissionRules);
export const useSettlementsResource = createResource(getSettlements);
export const useRefundsResource = createResource(getRefunds);
export const useGstReportResource = createResource(getGstReport);
