import {
  getActiveUsers,
  getBookingsSeries,
  getCustomerGrowth,
  getPeakHours,
  getProPerformance,
  getRatingTrend,
  getRevenueByArea,
  getRevenueByCategory,
  getRevenueSeries,
  getServiceDemand,
} from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The ten analytics reports on `reports/page.tsx` — each used from exactly
 * one tab, so this is pure revisit-speed caching (Radix `Tabs` unmounts on
 * switch, §1 of `ARCHITECTURE.md`), not dedup. Nothing mutates analytics
 * history, so none of these are invalidated anywhere, and none belong in
 * `resetAllCaches` (platform-wide historical data, not per-admin).
 * See `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 2.
 */
export const useRevenueSeriesResource = createResource(getRevenueSeries);
export const useRevenueByCategoryResource = createResource(getRevenueByCategory);
export const useRevenueByAreaResource = createResource(getRevenueByArea);
export const useBookingsSeriesResource = createResource(getBookingsSeries);
export const usePeakHoursResource = createResource(getPeakHours);
export const useProPerformanceResource = createResource(getProPerformance);
export const useRatingTrendResource = createResource(getRatingTrend);
export const useServiceDemandResource = createResource(getServiceDemand);
export const useCustomerGrowthResource = createResource(getCustomerGrowth);
export const useActiveUsersResource = createResource(getActiveUsers);
