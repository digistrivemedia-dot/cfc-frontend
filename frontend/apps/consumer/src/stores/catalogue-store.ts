import { getServices, getSubCategories } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The service catalogue — fetched independently from 5 places before this
 * store existed (`browse/page.tsx`, `categories/page.tsx`,
 * `(home)/use-catalogue.ts`, `(home)/app-shell.tsx`,
 * `banner-carousel.tsx`). Two resources, not one: `getServices()` and
 * `getSubCategories()` have different shapes and are fetched independently
 * at some call sites, so sharing a single resource would force every
 * consumer to depend on both. See `ZUSTAND-MIGRATION-PLAN.md` Phase 2.
 *
 * No invalidation trigger wired — nothing in the consumer app edits the
 * catalogue, so the default TTL is enough.
 */
export const useServicesResource = createResource(getServices);
export const useSubCategoriesResource = createResource(getSubCategories);
