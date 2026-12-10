import { getConsumerProfile } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The signed-in customer's profile — fetched from 7 independent places
 * before this store existed (`app-header.tsx`, `mobile-header.tsx`,
 * `profile/page.tsx`, `addresses/page.tsx`, `address-sheet.tsx`,
 * `book/[id]/page.tsx`, `browse/page.tsx`). One cache now; see
 * `ZUSTAND-MIGRATION-PLAN.md` Phase 1.
 */
export const useProfileResource = createResource(getConsumerProfile);
