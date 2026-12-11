import { getPro } from "@cfc/mocks";
import { createKeyedResource } from "./create-keyed-resource";

/**
 * One pro's full detail (`getPro(id)`) — an open, unbounded set of ids like
 * pro app's `getProJob`, called from 4 structurally different places in
 * `pros/page.tsx`: bulk-fetched in `ApprovalsTab`/`DocumentsTab`
 * (`Promise.all(ids.map(ensure))`), single-fetched in `WalletDetailPanel`/
 * `ProDetailPanel`. See `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 3.
 */
export const useProDetailResource = createKeyedResource(getPro);
