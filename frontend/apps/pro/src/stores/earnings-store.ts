import {
  getEarningsSeries,
  getEarningsSummary,
  getPayoutBalance,
  getPayoutDestinations,
  getPendingSettlements,
} from "@cfc/mocks";
import type { EarningsPeriod } from "@cfc/types";
import { currentProId } from "@/lib/pro-session";
import { createResource } from "./create-resource";

/**
 * Earnings — `getPayoutBalance` is a real 2-site duplicate
 * (`earnings/page.tsx`, `earnings/payout/page.tsx`); the rest have one
 * call site each and are cached for revisit speed only, same judgement as
 * consumer's wallet domain. See `ZUSTAND-MIGRATION-PLAN-PRO.md` Phase 4.
 *
 * `getEarningsSummary`/`getEarningsSeries` are keyed by period — a closed
 * 4-value set (`EARNINGS_PERIODS` in `@cfc/types`: today/week/month/all,
 * `all` added alongside the backend's own unbounded-cutoff support), same
 * per-value `Record` pattern as bookings/wallet/notifications elsewhere.
 */
const SUMMARY_BY_PERIOD: Record<EarningsPeriod, ReturnType<typeof createResource<Awaited<ReturnType<typeof getEarningsSummary>>>>> = {
  today: createResource(() => getEarningsSummary(currentProId(), "today")),
  week: createResource(() => getEarningsSummary(currentProId(), "week")),
  month: createResource(() => getEarningsSummary(currentProId(), "month")),
  all: createResource(() => getEarningsSummary(currentProId(), "all")),
};

const SERIES_BY_PERIOD: Record<EarningsPeriod, ReturnType<typeof createResource<Awaited<ReturnType<typeof getEarningsSeries>>>>> = {
  today: createResource(() => getEarningsSeries(currentProId(), "today")),
  week: createResource(() => getEarningsSeries(currentProId(), "week")),
  month: createResource(() => getEarningsSeries(currentProId(), "month")),
  all: createResource(() => getEarningsSeries(currentProId(), "all")),
};

/** Same unconditional-hook-order rule as every other per-tab/per-filter resource in this app. */
export function useEarningsSummaryResource(period: EarningsPeriod) {
  const today = SUMMARY_BY_PERIOD.today();
  const week = SUMMARY_BY_PERIOD.week();
  const month = SUMMARY_BY_PERIOD.month();
  const all = SUMMARY_BY_PERIOD.all();
  return { today, week, month, all }[period];
}

export function useEarningsSeriesResource(period: EarningsPeriod) {
  const today = SERIES_BY_PERIOD.today();
  const week = SERIES_BY_PERIOD.week();
  const month = SERIES_BY_PERIOD.month();
  const all = SERIES_BY_PERIOD.all();
  return { today, week, month, all }[period];
}

export const usePayoutBalanceResource = createResource(() => getPayoutBalance(currentProId()));
export const usePendingSettlementsResource = createResource(() => getPendingSettlements(currentProId()));
export const usePayoutDestinationsResource = createResource(() => getPayoutDestinations(currentProId()));

/**
 * Call after `completeJob` — the one thing in this app that changes what a
 * pro has earned (see `jobs-store.ts`'s `completeJob` TODO, written when
 * Phase 3 shipped before this one existed).
 */
export function invalidateEarningsCaches(): void {
  for (const period of Object.keys(SUMMARY_BY_PERIOD) as EarningsPeriod[]) {
    SUMMARY_BY_PERIOD[period].getState().clear();
    SERIES_BY_PERIOD[period].getState().clear();
  }
  usePayoutBalanceResource.getState().clear();
  usePendingSettlementsResource.getState().clear();
}
