import { getMerchantCategories, getMerchants } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * `merchants/page.tsx`'s own list and `MerchantDialog`'s category dropdown
 * — both single, no-arg owner call sites. See
 * `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 6.
 */
export const useMerchantsResource = createResource(getMerchants);
export const useMerchantCategoriesResource = createResource(getMerchantCategories);
