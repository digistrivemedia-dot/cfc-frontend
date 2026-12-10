import { getMyProProfile, getProDayStats, getServiceAreas } from "@cfc/mocks";
import { currentProId } from "@/lib/pro-session";
import { createResource } from "./create-resource";

/**
 * The pro's own profile, the catalogue of service areas, and today's day
 * stats — fetched independently from 3, 3, and 2 places respectively
 * before this store existed (`profile/page.tsx`, `profile/edit/page.tsx`,
 * `warnings/page.tsx`, `(auth)/profile-setup/page.tsx`,
 * `(auth)/register/page.tsx`, `dashboard/page.tsx`). See
 * `ZUSTAND-MIGRATION-PLAN-PRO.md` Phase 1.
 *
 * `getProDayStats` takes a `proId`, but a signed-in session only ever has
 * one — `currentProId()` is read inside the fetcher (lazily, only when
 * `ensure()` actually runs client-side) rather than making this a keyed
 * resource for an id that never varies within a session.
 */
export const useProfileResource = createResource(getMyProProfile);
export const useServiceAreasResource = createResource(getServiceAreas);
export const useDayStatsResource = createResource(() => getProDayStats(currentProId()));
