import { getSubAdmins } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The sub-admin/area-admin roster — fetched independently from 3 places
 * before this store existed: `settings/page.tsx`'s own `SubAdminsTab`
 * (which owns every mutation on this data) and two read-only dropdowns
 * in `support/page.tsx` (the ticket list and ticket detail's agent
 * assignment). See `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 1.
 */
export const useSubAdminsResource = createResource(getSubAdmins);
