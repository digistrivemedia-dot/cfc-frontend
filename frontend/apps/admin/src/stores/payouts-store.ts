import { getPayouts } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The full payout list — read-only everywhere it's used (`WalletTab` and
 * `WalletDetailPanel` in `pros/page.tsx`, each filtering/searching it
 * locally). Real payout mutations (`approvePayouts`, `sendPayoutTransfer`)
 * act on `getPayoutQueue`, a different, un-cached endpoint — out of scope
 * here. See `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 1.
 */
export const usePayoutsResource = createResource(getPayouts);
