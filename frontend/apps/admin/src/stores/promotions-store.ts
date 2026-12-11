import { getBanners, getCoupons, getServiceAreas } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * Revisit-speed caches for `promotions/page.tsx`'s own tabs. Each is a
 * single no-arg owner call site. `createCoupon`/`updateCoupon`/
 * `createBanner`/`updateBanner`/`deleteBanner` don't exist as real
 * callers — reading `CouponDialog.save()` and `BannerDialog.save()`
 * directly shows both only update local state and toast, never persist —
 * so neither resource has anything real to invalidate on. See
 * `ZUSTAND-MIGRATION-PLAN-ADMIN.md` Phase 5.
 */
export const useCouponsResource = createResource(getCoupons);
export const useBannersResource = createResource(getBanners);
export const useServiceAreasResource = createResource(getServiceAreas);
