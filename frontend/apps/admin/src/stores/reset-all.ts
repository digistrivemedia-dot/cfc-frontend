/**
 * Every cached resource, cleared together on sign-out.
 *
 * A resource store is a module-level singleton, so it survives sign-out
 * in memory. `clear()`, not `invalidate()` — a different admin signing
 * in on the same browser must not see even a stale frame of the previous
 * admin's cached data while the refetch is in flight.
 *
 * Called directly from `lib/actor.tsx`'s `signOut()` — unlike pro's
 * version of this file, admin has no circular-import constraint forcing
 * the call out to individual page call sites: `actor.tsx` has no
 * dependency on anything in `stores/`. Add each new store from
 * `ZUSTAND-MIGRATION-PLAN-ADMIN.md`'s later phases to this list.
 */
import { useSubAdminsResource } from "./admin-users-store";
import { useProDetailResource } from "./pro-detail-store";

export function resetAllCaches(): void {
  // The sub-admin roster isn't per-admin data (it's the same platform-wide
  // list regardless of who's signed in), so this is a judgement call rather
  // than the obvious "my own data" case. It's cleared anyway: it carries
  // names, roles, and active/suspended status tied to real admin accounts,
  // and the module-level cache isn't gated by the viewing admin's RBAC
  // section visibility the way the UI is — so a stale frame surviving
  // into a lower-permission admin's session is a real (if narrow) leak.
  useSubAdminsResource.getState().clear();

  // Categories, sub-categories, and the service list (`catalogue-store.ts`)
  // are excluded on purpose — they're the platform's shared service
  // catalogue, identical for every admin regardless of who's signed in, the
  // same reasoning that excludes the equivalent reference catalogues in
  // consumer's, pro's, and merchant's `reset-all.ts`.

  // The payout list (`payouts-store.ts`) is excluded for the same reason:
  // it's the platform's full payout ledger, not scoped to the viewing
  // admin, and any admin who can reach the Pros section can see all of it —
  // unlike the sub-admin roster, there's no narrower RBAC boundary a stale
  // cache could leak across.

  // Pro detail (`pro-detail-store.ts`) IS cleared, same bucket as the
  // sub-admin roster rather than the catalogue/payout exclusions above:
  // `getPro(id)` carries each pro's actual KYC documents (Aadhaar/PAN),
  // not just operational numbers, and pro's own equivalent keyed job
  // cache sets the precedent of a full `clearAll()` on sign-out rather
  // than leaving per-key data to expire on its own.
  useProDetailResource.getState().clearAll();

  // `pros-list-store.ts`'s four resources (pending/approved pro lists,
  // pro warnings) are excluded — same bucket as the payout ledger: list
  // and summary data (names, services, balances, warning counts) any
  // admin with Pros-section access already sees via `ProListItem`
  // elsewhere, not the per-pro KYC documents that made `pro-detail-store`
  // worth clearing above.

  // Phase 5's resources — `finance-store.ts` (pricing/commission rules,
  // settlements, refunds, GST report), `promotions-store.ts` (coupons,
  // banners, service areas), and `platform-settings-store.ts` (platform
  // fee, coverage) — are all excluded for the same reason as the
  // catalogue/payout stores above: platform-wide configuration and
  // financial reference data, identical for every admin regardless of
  // who's signed in, not scoped to one admin's identity.

  // Phase 6's resources — `bookings-ops-store.ts` (needs-attention/
  // live-map/assign-jobs snapshots), `merchants-store.ts` (merchant list
  // and categories), `dashboard-store.ts` (the main dashboard's combined
  // KPI/queue/feed snapshot) — same bucket again: operational data every
  // admin with the relevant section access already sees, not scoped to
  // the signed-in admin's own identity.

  // `reports-store.ts`'s 10 analytics resources (Phase 2) are excluded
  // too — platform-wide historical data (revenue, bookings, ratings,
  // demand trends), identical for every admin regardless of who's
  // signed in. This decision was recorded in the plan doc at the time
  // but never actually written here; added during the post-migration
  // audit so every store's reasoning lives in one place, not split
  // between this file and the plan doc.
}
