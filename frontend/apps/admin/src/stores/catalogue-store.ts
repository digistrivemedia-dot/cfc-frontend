import { getCategories, getServices, getSubCategories } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The service catalogue's three reference lists — categories, sub-categories,
 * and the full (unfiltered) service list. Each is independently fetched from
 * both its owning CRUD tab in `services/page.tsx` and read-only dropdowns
 * elsewhere (`promotions/page.tsx`). See `ZUSTAND-MIGRATION-PLAN-ADMIN.md`
 * Phase 1.
 *
 * `services/page.tsx`'s own filtered/searched `getServices(q)` call
 * (Admin's service list with a live search box) is deliberately NOT this
 * resource — a search query isn't a cacheable closed-set argument.
 */
export const useCategoriesResource = createResource(getCategories);
export const useSubCategoriesResource = createResource(getSubCategories);
export const useServicesResource = createResource(() => getServices());
