import { getMerchantCategories, getMerchantProfile } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The shop's own profile and the category catalogue — fetched
 * independently from 2 places each before this store existed
 * (`profile/page.tsx` + `requests/[id]/page.tsx` for profile;
 * `profile/page.tsx` + `register/page.tsx` for categories). See
 * `ZUSTAND-MIGRATION-PLAN-MERCHANT.md` Phase 1.
 *
 * `useCategoriesResource` is reference data shared by every merchant —
 * not added to `resetAllCaches` (same reasoning as consumer's catalogue
 * store and pro's service-areas resource). `useProfileResource` IS
 * merchant-specific and belongs there in principle; see that file's own
 * comment for why nothing calls it yet.
 */
export const useProfileResource = createResource(getMerchantProfile);
export const useCategoriesResource = createResource(getMerchantCategories);
