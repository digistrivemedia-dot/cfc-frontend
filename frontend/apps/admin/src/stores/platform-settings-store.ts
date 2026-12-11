import { getPlatformSettings } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * `settings/page.tsx`'s `PlatformTab` — single no-arg owner call site.
 * Unlike most of Phase 5's other reads, this one has real mutations
 * (`savePlatformFeeBps`, `savePlatformCoverage`, confirmed genuine callers
 * in §1.7) — their handlers `set()` this resource directly with the
 * server's saved response. See `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 5.
 */
export const usePlatformSettingsResource = createResource(getPlatformSettings);
