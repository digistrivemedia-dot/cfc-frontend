import { getGoldenRules, getPenaltyStructure } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The Code of Conduct's golden rules and penalty structure — the same
 * static reference data shown word-for-word on both `(auth)/terms` (Pro 8,
 * onboarding) and `(app)/conduct` (Pro 35, the already-signed copy). See
 * `ZUSTAND-MIGRATION-PLAN-PRO.md` Phase 2.
 *
 * Not pro-specific, nothing in the app edits it, so it's not added to
 * `resetAllCaches()` — same reasoning as consumer's catalogue store and
 * this app's own `useServiceAreasResource`.
 */
export const useGoldenRulesResource = createResource(getGoldenRules);
export const usePenaltyStructureResource = createResource(getPenaltyStructure);
