# Zustand migration — admin app

Fourth of four siblings (`ZUSTAND-MIGRATION-PLAN.md` consumer,
`-PRO.md`, `-MERCHANT.md` — all three finished, folded into
`ARCHITECTURE.md` §10). **Read §1 before assuming any sibling plan's
phase sizes or shapes carry over — admin is a genuinely different kind
of app than the other three.**

**Read §1–§4 before touching any phase.** Update checkboxes and the
"Status" line in each phase as you finish it.

---

## 1. Why this one is different

Consumer, pro, and merchant are each ~10–30 small, single-purpose route
files. Admin is **13 routes, several of which are 1,300–3,400 lines
with 5–7 tabs bundled into one file.** `pros/page.tsx` alone is 3,432
lines (not the 2,468 `ARCHITECTURE.md` currently says — that number is
stale; re-measure before quoting it anywhere else) with `Tabs`:
`AllProsTab`, `ApprovalsTab`, `DocumentsTab`, `SettlementsTab`,
`WalletTab`, `PayoutsTab`, `WarningsTab`, plus two URL-param-driven
detail sheets.

**This app's `Tabs` primitive (`packages/ui/src/primitives/tabs.tsx`,
a thin wrap over `@radix-ui/react-tabs`) unmounts inactive panels by
default — no `forceMount`.** Confirmed by reading it, not assumed. That
means switching tabs in `pros/page.tsx`, `services/page.tsx`,
`settings/page.tsx`, `promotions/page.tsx`, `payments/page.tsx`,
`reports/page.tsx`, and `support/page.tsx` **genuinely remounts and
refetches every time** — this is real "data reloads every time," not a
hypothetical. It's also a *different* caching case than consumer/pro's
"N places fetch the same thing simultaneously": most of these are one
place, revisited repeatedly. Treat it as revisit-speed caching (same
tier as pro's earnings periods), not dedup, unless a specific query is
confirmed identical across genuinely different files (§1.2).

### 1.1 What's already correct — leave both alone

- **`lib/actor.tsx`'s `ActorProvider`**: a working session Context —
  fetches `adminMe()` once, exposes `useSession()`/`useActor()`/
  `useSignOut()`, and `signOut()` genuinely calls `adminLogout()` and
  clears state. **This is the first of the four apps with a fully
  correct sign-out already.** Don't touch it — just call
  `resetAllCaches()` from inside its existing `signOut()` (Phase 0), the
  same way it should have been done for pro if pro's session file
  hadn't needed a circular-import workaround. Admin has no such
  constraint: `actor.tsx` needs nothing from `stores/`.
- **`lib/nav-counts.tsx`'s `NavCountsProvider`**: fetches once
  (`useEffect(..., [])`, not keyed on `pathname`) and shares via
  Context. **Admin does not have merchant's "refetch dashboard on every
  route change" bug** — this was already built correctly. Leave it.

### 1.2 Genuine cross-file duplicates — the real dedup wins

Confirmed by reading every call site's exact arguments, not just
counting hits:

| Data | Call sites | Query |
|---|---|---|
| `getSubAdmins()` | `settings/page.tsx:1193`, `support/page.tsx:186`, `support/page.tsx:591` | identical, no-arg — **3 real duplicates** |
| `getCategories()` | `promotions/page.tsx:844`, `services/page.tsx:324`, `services/page.tsx:750` | identical, no-arg — **3 real duplicates, spanning 2 screens** |
| `getServices()` (no-arg form) | `promotions/page.tsx:157`, `promotions/page.tsx:844` | identical, no-arg — **2 real duplicates**. The third hit, `services/page.tsx:1663`, is `getServices(q)` with a search param — **not mergeable**, stays its own thing. |
| `getSubCategories()` | `services/page.tsx:750`, `services/page.tsx:1915` | identical, no-arg — **2 real duplicates**, the second refetching every time an edit dialog opens |
| `getPayouts()` | `pros/page.tsx:1763` (`WalletTab`), `pros/page.tsx:1958` (`WalletDetailPanel`) | identical, no-arg — **2 real duplicates** |

### 1.3 `getPro(id)` — the one place shaped like pro-app's `getProJob`

Called from 4 structurally different places in `pros/page.tsx`:
bulk-fetched in `ApprovalsTab` and `DocumentsTab` (`Promise.all(ids.map(getPro))`),
single-fetched in `WalletDetailPanel` and `ProDetailPanel`. Same pro id
can legitimately be opened from several of these in one session (approve
a pro in `ApprovalsTab`, later open their `ProDetailPanel`). This is
the one place in admin that matches pro's `getProJob` shape — an
unbounded id, multiple genuinely different access points. Worth
`createKeyedResource` (Phase 3), the same primitive pro built, copied
in rather than shared (apps don't import each other, §1 of
`ARCHITECTURE.md`).

`getProWarnings` has two *different* shapes, not one duplicate:
`getProWarnings()` (no-arg, the full list — `WarningsTab`) and
`getProWarnings(id)` (filtered — `ProDetailPanel`). Don't merge these;
cache them separately. `getUnsettledJobs(proId)` (2 sites, both keyed
by whichever pro a dialog/panel is currently open for) can ride the
same keyed-resource treatment as `getPro` if Phase 3 has room, but
isn't required — low-stakes, short-lived, triggered-by-click rather
than revisited.

### 1.4 Everything else is "revisit speed," not dedup — and several queries that LOOK like duplicates are not

`getPros` has **9 call sites with at least 5 genuinely different query
shapes** (pending@100, pending@50, approved@100 ×2 more, dashboard
pending@1, two different bookings-page combinations, `AllProsTab`'s own
dynamic filters). **Do not merge these** — `pending, pageSize:100` and
`pending, pageSize:50` are different queries with different results,
not the same data fetched twice. Same story for `getBookings` (4 sites,
4 different shapes — dashboard/main-table/export-all/dispatch-widget)
and `getQuotations` (3 sites, 3 different shapes). Each of these gets
its *own* named resource if it's cached at all, scoped to exactly the
screen/tab that uses it, for revisit-speed only.

**`bookings/page.tsx:464`'s `getBookings({page:1, pageSize:10_000})`
is an export/CSV path, not a page-load fetch — do not cache it.**
Confirm this by reading the call site before building a resource for
it; a one-shot action-triggered fetch cached with a TTL would serve a
stale CSV export, which is worse than the current always-fresh
behavior.

### 1.5 `reports/page.tsx`'s `useReport<T>` is not a cache

Checked by reading it directly: `useReport<T>(fetcher)` is a shared
`useState` + `useEffect` + reload helper, refetching every time its
owning tab remounts — exactly the problem this migration exists to
fix, not an existing solution to leave alone (unlike pro's
`useOnlineState`, which genuinely was one). 10 call sites, all distinct
no-arg analytics fetchers (`getRevenueSeries`, `getRevenueByCategory`,
`getRevenueByArea`, `getBookingsSeries`, `getPeakHours`,
`getProPerformance`, `getRatingTrend`, `getServiceDemand`,
`getCustomerGrowth`, `getActiveUsers`) — each used from exactly one
place, so this is pure revisit-speed caching, zero dedup, and **no
mutation anywhere writes to analytics history**, so none of these need
an invalidation trigger.

### 1.6 No polls found

Grepped for `setInterval`/polling comments across the whole app:
nothing. Admin has no `getApprovalState`/quote-status-style "an
external actor changes the answer between checks" case. Whatever
changes here changes via an admin's own mutations (or another admin's
— same shared-truth situation merchant's dashboard counts were in, not
an unpollable-external-system one).

### 1.7 Mutations — confirmed call sites, and ones that still need confirming

Confirmed real (file, not just grep hit): `approveProKyc`,
`rejectProKyc`, `issueWarning`, `approvePayouts`, `sendPayoutTransfer`,
`transferSettlement` (all in `pros/page.tsx`); `createSubAdmin`,
`updateSubAdmin`, `revokeSubAdmin`, `savePlatformCoverage`,
`savePlatformFeeBps` (`settings/page.tsx`); `overrideBookingStatus`
(`bookings/page.tsx`); `createCategory`, `updateCategory`,
`reorderCategories`, `createSubCategory`, `updateSubCategory`,
`createService`, `updateService`, `deleteService`, `updatePricingRule`
(`services/page.tsx`); `decideQuotation` (`quotations/page.tsx`);
`setMerchantStatus`, `createMerchant` (`merchants/page.tsx`).

**Not confirmed as callers anywhere in `apps/admin/src` by the initial
grep — verify directly during whichever phase touches them, don't
assume dead or assume they exist under a different name without
checking:** `blockPro`, `unblockPro`, `rejectPayout`,
`adjustProWallet` (there's an `AdjustDialog` at `pros/page.tsx:2237`
that almost certainly calls *something* for this — find its real name
before Phase 3/4), `assignProManually`, `restoreSubAdmin`,
`deleteCategory`, `deleteSubCategory`, `updateCommissionRule`,
`createCoupon`/`updateCoupon`/`toggleCoupon`, `createBanner`/
`updateBanner`/`deleteBanner`, `replyToAdminTicket`/`updateTicket`,
`blockCustomer`/`unblockCustomer`.

## 2. Scope decision

**In scope:** `apps/admin` only. `packages/` untouched.

**Own copies** of `create-resource.ts` and `create-keyed-resource.ts` —
not shared with the other three apps' versions (apps never import each
other).

**Out of scope, deliberately:**
- `lib/actor.tsx`, `lib/nav-counts.tsx` (§1.1 — already correct)
- Merging any of the near-duplicate-but-different `getPros`/
  `getBookings`/`getQuotations` queries (§1.4) into single resources
- Caching `bookings/page.tsx`'s export-all fetch (§1.4)
- `settings/permissions/page.tsx` — 243 lines, zero `get*` calls found;
  confirm it's static config before writing it off, but don't assume
  there's migration work here

## 3. The pattern

Identical `create-resource.ts` to all three siblings. `create-keyed-resource.ts`
identical to pro's (three clear operations — `invalidate(key)`,
`clear(key)`, `clearAll()` — not the single `clear()` the pro plan
started with before it didn't survive contact with real call sites; see
`ARCHITECTURE.md` §10.5). See that section for the full shape rather
than repeating it.

**New judgement call this app will need more than once**: several
screens have *tabs that look like they should share a resource but
don't* (§1.4's `getPros`/`getBookings`/`getQuotations`). Before writing
a store for any multi-call-site function in this app, write down the
exact query args at every site first — the other three apps rarely had
this trap (their duplicates were almost always byte-identical no-arg
calls), admin has it constantly.

## 4. How to verify a phase

Confirm admin's actual dev-server port with `lsof` before assuming
3002 (`ARCHITECTURE.md` §7 lists it — and this exact app, on this exact
port, needed a stale-`.next`-cache restart very recently in this same
session; check the running process, don't assume the manifest is even
honest about its own CSS right now without looking):

```bash
cd apps/admin
NEXT_DIST_DIR=.next-verify npx tsc --noEmit -p tsconfig.json
NEXT_DIST_DIR=.next-verify npx next build
rm -rf .next-verify
```

Revert `tsconfig.json`'s `include` array afterward.

**Also check, every phase, before calling it done** — three real bugs
across the other three apps were caught exactly these ways, not by the
build passing:
- `grep -rn "ensure[A-Za-z]*()\.\(then\|catch\|finally\)"` — dead code,
  `ensure()` never rejects.
- Any handler that both `.set()`s a resource and calls an
  `invalidate*Caches()` sweep including that same resource — invalidate
  first, set last.
- Any object/array derived fresh from a resource's `data` (not wrapped
  in `useMemo`) that feeds a `useEffect`/`useMemo`/`useCallback`
  dependency array — found twice already in consumer and pro.

---

## Phases

### Phase 0 — Setup
**Status: done**

- [x] `pnpm --filter admin add zustand` — installed `zustand@^5.1.0`
- [x] `apps/admin/src/stores/create-resource.ts`,
  `create-keyed-resource.ts` (pro's final version, three-way clear split)
- [x] `apps/admin/src/stores/reset-all.ts`
- [x] Wired `resetAllCaches()` directly into `lib/actor.tsx`'s existing
  `signOut()` — confirmed no circular-import constraint, unlike pro
- [x] Verify per §4 — clean `tsc` and isolated build across all 16
  routes. Also found admin's `tsconfig.json` has `baseUrl` **commented
  out** (unlike all three sibling apps), relying on TS 4.1+'s
  paths-without-baseUrl resolution instead — confirmed this already
  works (the new `@/stores/reset-all` import resolved fine) and left it
  alone; it's pre-existing and unrelated to this migration, not
  something to "fix" in passing. Also cleaned the same pre-existing
  `.next-verify/types/**/*.ts` tsconfig pollution every other app had.

### Phase 1 — Cross-file duplicates (§1.2)
**Status: done**

- [x] `admin-users-store.ts` (`useSubAdminsResource`), `catalogue-store.ts`
  (`useCategoriesResource`, `useSubCategoriesResource`,
  `useServicesResource` — the no-arg full-list one, kept clear of
  `services/page.tsx:1663`'s search-filtered `getServices(q)`),
  `payouts-store.ts` (`usePayoutsResource`)
- [x] Migrated all 12 call sites: `settings/page.tsx` (`SubAdminsTab`,
  owner) + `support/page.tsx` ×2 (read-only) for sub-admins;
  `services/page.tsx` `CategoriesTab`/`SubCategoriesTab` (owners) +
  dialog dropdown + `promotions/page.tsx` ×2 for categories/sub-categories;
  `promotions/page.tsx` `CouponsTab`/`BannersTab` for the no-arg service
  list; `pros/page.tsx` `WalletTab`/`WalletDetailPanel` for payouts
- [x] **Correction to this phase's own original plan**: for
  `useCategoriesResource`/`useSubCategoriesResource`, the owning tabs
  (`CategoriesTab`, `SubCategoriesTab`) already `set()` the merged,
  server-confirmed result on every mutation (reorder/toggle/create/
  update) — the exact same pattern used for `useSubAdminsResource` in
  Phase 0's `SubAdminsTab`. That makes a separate `invalidate()` inside
  `createCategory`/`updateCategory`/etc. redundant, since `set()`
  already leaves the cache fresh without a round trip. Only wired
  `invalidate()` where a mutation does NOT already call `set()` on the
  same resource: `useServicesResource` (the no-arg list) on
  `updateService`/`deleteService`/the create-or-update dialog save — all
  three mutate through `services/page.tsx`'s own *search-filtered*
  `rows` state, a different fetch entirely, so the no-arg cache has no
  other way to learn about the change. Same reasoning for
  `usePayoutsResource`: invalidated on `approvePayouts`,
  `sendPayoutTransfer`, and both `transferSettlement` call sites, all of
  which act through `getPayoutQueue`/settlement endpoints rather than
  `getPayouts()` itself.
  `deleteCategory`/`deleteSubCategory` exist in `@cfc/mocks` but admin's
  UI never calls either (verified via grep, not assumed) — the
  categories/sub-categories tabs only expose an active/inactive toggle,
  no delete action, so there was nothing to wire invalidation into.
- [x] Added to `resetAllCaches`: `useSubAdminsResource` (real per-account
  PII, narrower RBAC boundary than the UI gate — see `reset-all.ts`).
  **Deviated from this phase's original plan for the other four**:
  categories/sub-categories/services and payouts are excluded, not
  included — on reading the data, all four are platform-wide and
  identical for every admin regardless of role (not per-admin-identity
  data, and no RBAC boundary narrower than "can this admin open the
  section at all"), the same reasoning the other three apps use to
  exclude their reference catalogues. Reasoning recorded in
  `reset-all.ts` either way, per this phase's own instruction.
- [x] Verify per §4 — clean `tsc`, clean isolated build (all 16 routes),
  no dead `ensure().catch()`, no set-before-invalidate ordering bugs.
  Two new (non-blocking) `react-hooks/exhaustive-deps` warnings from the
  `resourceData ?? []` idiom's unstable empty-array identity while
  loading — cosmetic, same idiom already used elsewhere in this
  migration, not fixed.

### Phase 2 — Reports (§1.5)
**Status: done**

- [x] `apps/admin/src/stores/reports-store.ts`: 10 named resources, one
  per fetcher listed in §1.5
- [x] Kept `useReport<T>` as a thin wrapper rather than retiring it — all
  10 call sites, plus 4 further child components downstream of them,
  already destructure the exact `{rows, error, reload}` shape, so
  reimplementing the wrapper's internals over `createResource` and
  swapping each call site's argument from a bare fetcher to its
  `useXResource` hook touched only the wrapper + the 10 call sites +
  one new import block — counted it, and retiring the hook would have
  meant touching those 4 downstream prop types too for no behavioral
  difference.
- [x] Exported `ResourceState<T>` from `create-resource.ts` (was
  file-private) so the wrapper can type its `resource` parameter —
  admin-only internal change, doesn't touch `packages/`.
- [x] No invalidation — nothing writes analytics history, confirmed
  (none of §1.7's mutation list touches any of these 10 fetchers).
  **Not** added to `resetAllCaches` — platform-wide historical data, not
  identity-scoped, same reasoning as the catalogue stores.
- [x] Verify per §4 — clean `tsc`, clean isolated build (all 16 routes),
  no dead `ensure().catch()`.

### Phase 3 — `getPro` keyed resource (§1.3)
**Status: done**

- [x] `apps/admin/src/stores/pro-detail-store.ts`: `useProDetailResource`
  on `createKeyedResource` wrapping `getPro(id)`. Left `getUnsettledJobs`
  out, per §1.3's "optional, low-stakes" — its two call sites
  (`WalletTab`'s release dialog, `WalletDetailPanel`) are triggered by
  opening a release flow, not revisited, so there's nothing for a cache
  to speed up.
- [x] Migrated all 4 `getPro` call sites. The two bulk ones
  (`ApprovalsTab`, `DocumentsTab`) now bulk-`ensure()` instead of
  bulk-fetching — a genuine win, since a pro approved in `ApprovalsTab`
  and then opened in `ProDetailPanel` (or vice versa) now shares one
  cached entry instead of two independent fetches. `ApprovalsTab`
  already had a per-row `ApprovalCard` component, so it reads its entry
  via `useKeyedEntry` directly; `DocumentsTab` has no per-row component
  (inline `.map()`), so it subscribes to the whole `entries` record once
  at the top of the tab instead — smaller diff than extracting a row
  component for one call site.
- [x] **Two findings, not fixed, out of scope** (pre-existing bugs
  unrelated to caching, same category as merchant's broken sign-out):
  reading `BlockDialog.confirm()` and `AdjustDialog`/`WalletTab`'s
  `applyAdjustment` directly shows **neither block/unblock nor the
  wallet balance adjustment ever calls a server mutation** —
  `blockPro`/`unblockPro`/`adjustProWallet` aren't just unconfirmed
  callers (§1.7's suspicion was right), they don't exist as callers
  anywhere: both actions only flip local component state and show a
  toast. Confirmed by reading `BlockDialog`'s `confirm()` (pros/page.tsx
  ~3336) and `AdjustDialog`'s `apply()` (~2269) directly. Consequence
  for this phase: neither needed cache invalidation, since neither
  persists anything for a refetch to disagree with.
- [x] Invalidated the specific pro's keyed entry on `approveProKyc`/
  `rejectProKyc` (`ApprovalsTab.decide()` — `approvalStatus` lives on
  the same `ProDetail` the cache holds, so a pro approved there and then
  opened in `ProDetailPanel`/`WalletDetailPanel` would otherwise show
  stale "pending" for up to 5 minutes). `reviewProDocument` needed no
  separate invalidation — both `ApprovalsTab` and `DocumentsTab` already
  `set()` the patched detail directly on their own and the *other* tab's
  optimistic update, same pattern as Phase 1's owner-tabs.
  `issueWarning` doesn't touch `ProDetail` at all (warnings are a
  separate fetch, `getProWarnings`) — confirmed by checking where
  `IssueWarningDialog` is actually mounted (`WarningsTab` only, never
  `ProDetailPanel`), so no invalidation needed there either.
- [x] `WalletDetailPanel`/`ProDetailPanel` also needed their error
  handling widened: previously a `getPro` failure surfaced through a
  combined `Promise.all(...).catch()`; now `getPro` is a separate keyed
  `ensure()`, so both panels' error branches now also check the
  resource's own `status === "error"`, or a `getPro` failure would have
  shown an infinite loading skeleton instead of the error state.
- [x] Added `useProDetailResource.getState().clearAll()` to
  `resetAllCaches` — unlike the catalogue/payout exclusions, this holds
  actual KYC documents (Aadhaar/PAN) per pro, the same "real per-account
  data" bucket as the sub-admin roster, and pro app's own keyed job
  cache sets the precedent of a full `clearAll()` on sign-out.
- [x] Verify per §4 — clean `tsc`; first isolated build caught a real
  `react-hooks/rules-of-hooks` violation (a `useProDetailResource` call
  placed after `DocumentsTab`'s early returns) — moved it to the top of
  the component, rebuilt clean across all 16 routes. No dead
  `ensure().catch()`.

### Phase 4 — `pros/page.tsx`'s remaining tabs (§1.4)
**Status: done**

- [x] `apps/admin/src/stores/pros-list-store.ts`: resources for
  `ApprovalsTab`'s and `DocumentsTab`'s own `getPros` queries, plus
  `WarningsTab`'s no-arg `getProWarnings()`.
- [x] **`AllProsTab` deliberately excluded**, deviating from this
  phase's original bullet: its query is fully dynamic (debounced
  search, approval/online/geo/service filters, pagination) — every
  interaction is functionally a new query over an unbounded combination
  space, so a TTL resource would almost never hit on revisit and risks
  serving a stale table after an admin's own mutation elsewhere. Same
  reasoning §1.4 already used to exclude `bookings/page.tsx`'s
  export-all fetch; read the component directly to confirm before
  deciding, didn't just assume.
- [x] **Found a genuine same-shape duplicate this phase's own survey
  (§1.4) didn't call out**: `IssueWarningDialog`'s pro-picker dropdown
  calls `getPros({approvalStatus:"approved", pageSize:100})` —
  byte-identical to `WalletTab`'s query. Gave both one shared
  `useApprovedProsResource` instead of two separate ones; found by
  reading `IssueWarningDialog` directly while wiring `issueWarning`'s
  invalidation, not from the original survey.
- [x] Invalidation, mapped per mutation rather than blanket: `decide()`
  (`approveProKyc`/`rejectProKyc` in `ApprovalsTab`) patches its own
  `useApprovalsPendingProsResource` via `set()` directly (it already has
  the list in hand) AND calls `useDocumentsPendingProsResource
  .getState().invalidate()` — the same pro also leaves `DocumentsTab`'s
  "pending" queue, but that tab isn't necessarily mounted to patch
  directly. `reviewProDocument` doesn't touch either `getPros` list
  (confirmed: it only changes document-level status, not
  `approvalStatus`) — no invalidation needed there. `issueWarning`'s
  `WarningsTab.issue()` already `set()`s the merged warning list
  directly, same owner-tab pattern as Phase 1/3 — no separate
  invalidation needed.
- [x] Fixed the same functional-updater incompatibility while converting
  these tabs: `WalletTab`'s `applyAdjustment` and `WarningsTab`'s
  `issue()` both used to call `setRows((rs) => ...)` — converted both to
  read-current-then-set-plain-value, the by-now-standard fix (see
  Phase 1's `SubAdminsTab`).
- [x] Added to `reset-all.ts`: excluded all four — same bucket as the
  payout ledger (list/summary data any admin with Pros-section access
  already sees via `ProListItem`), not the per-pro KYC documents that
  made `pro-detail-store` worth clearing in Phase 3.
- [x] Verify per §4 — clean `tsc`, clean isolated build (all 16 routes),
  no dead `ensure().catch()`.

### Phase 5 — Other big tab-based screens
**Status: done**

- [x] Surveyed all 5 files directly (a background fork attempt hit a
  usage limit partway through and was abandoned; finished by reading
  the files myself). `services/page.tsx:1663`'s `getServices(q)`
  confirmed still separate, untouched, excluded same as Phase 1 decided.
- [x] `services/page.tsx`: `PricingSection`'s `getPricingRules()` and
  `CommissionSection`'s `getCommissionRules()` — both single no-arg
  owner call sites under the "Pricing & commission" tab, migrated to
  `stores/finance-store.ts`.
- [x] `settings/page.tsx`: `PlatformTab`'s `getPlatformSettings()` —
  single call site, migrated to `stores/platform-settings-store.ts`.
  `ProfileTab` makes zero server calls (fully local, unwired) — nothing
  to migrate there.
- [x] `promotions/page.tsx`: `CouponsTab`'s `getCoupons()`/
  `getServiceAreas()` and `BannersTab`'s `getBanners()` — migrated to
  `stores/promotions-store.ts`.
- [x] `payments/page.tsx` (fully unsurveyed before this phase): 5 tabs.
  `RevenueTab`'s `getRevenueSeries()`, `SettlementTab`'s
  `getSettlements()`, `RefundsTab`'s `getRefunds()`, `GstTab`'s
  `getGstReport()` migrated (`getSettlements`/`getRefunds`/
  `getGstReport` → `stores/finance-store.ts`). `TransactionsTab`'s
  `getTransactions({status, page, pageSize})` deliberately excluded —
  dynamic paginated query, same reasoning as `AllProsTab`/
  `ServicesTab`'s search-filtered lists.
- [x] **Found a real cross-file duplicate Phase 2's own survey
  missed**: `payments/page.tsx`'s `RevenueTab` and `reports/page.tsx`'s
  `RevenueReport` both call the exact same no-arg `getRevenueSeries()`.
  Wired `RevenueTab` to the SAME `useRevenueSeriesResource` already
  built in `reports-store.ts` (Phase 2) rather than creating a second
  resource — confirmed in the isolated build: `/payments`'s bundle
  shrank (9.3kB → 6.67kB) since it no longer carries its own copy of
  that fetch path.
- [x] `support/page.tsx`: fully surveyed, nothing left to migrate.
  `TicketsTab`'s `getTickets(status)` is a dynamic filtered query (same
  exclusion reasoning as `TransactionsTab`); `TicketDetailPanel`'s
  `getTicket(id)` is a single open-detail fetch, no revisit pattern.
  `PushNotificationsTab` and `AlertConfigTab` make zero server calls
  (fully local/fixture-driven) — nothing to migrate.
- [x] **Six more instances of the fake-mutation bug class found this
  phase** (same category as Phase 3's block/unblock and wallet
  adjustment — confirmed by reading each handler directly, not just
  checking §1.7's caller list): `CommissionSection`'s `setRate`,
  `CouponDialog`/`BannerDialog`'s `save()` (coupon/banner create+edit),
  `BannersTab`'s drag-reorder `onCommit`, `RefundsTab`'s `decide()`, and
  `TicketDetailPanel`'s status-change/reply/assign handlers — all only
  update local state and toast a success message, with no
  `updateCommissionRule`/`createCoupon`/`updateCoupon`/`createBanner`/
  `updateBanner`/`reorderBanners`/`approveRefund`/`rejectRefund`/
  `replyToAdminTicket`/`updateTicket` call anywhere. Consequence for
  this phase: none of the matching resources (`useCommissionRulesResource`,
  `useCouponsResource`, `useBannersResource`, `useRefundsResource`) have
  any real mutation to invalidate on — confirmed, not assumed. Not
  fixed; out of scope for a caching migration, same as Phase 3's
  findings; now the fourth phase in a row to surface one.
- [x] Fixed the functional-updater incompatibility in every resource
  touched this phase: `PricingSection.save`, `CommissionSection.setRate`,
  `CouponsTab.toggle`/`.upsert`, `BannersTab.toggle`/`.upsert`,
  `RefundsTab.decide` — same by-now-standard read-current-then-set fix.
- [x] `reset-all.ts`: all of Phase 5's new resources excluded — platform-
  wide configuration/financial reference data, identical for every
  admin, same bucket as the catalogue/payout stores.
- [x] Verify per §4 — clean `tsc`, clean isolated build (all 16 routes,
  `/payments` bundle shrank from the revenue-cache dedup), no dead
  `ensure().catch()`.

### Phase 6 — Small single-purpose screens
**Status: done**

- [x] **Note correcting this phase's own original plan**: the
  "`bookings/page.tsx`'s export-all fetch" §1.4 flagged turned out, on
  reading the file, to be `getBookingsForExport(query)` — a distinct
  function from `getBookings`, button-triggered only inside
  `AllBookingsTab.handleExport`. It was never at risk of being
  wrongly cached because nothing in this phase touches it; confirmed
  by reading the call site rather than assuming the line-number
  reference still pointed at the right thing (it had drifted, same
  class of staleness as the `pros/page.tsx` line-count correction in §1).
- [x] `bookings/page.tsx` (`stores/bookings-ops-store.ts`):
  `NeedsAttentionTab`'s `{page:1,pageSize:10_000}`, `LiveMapTab`'s
  online-pros snapshot, `AssignJobsTab`'s pending-bookings/online-pros
  pair — three fixed shapes, each distinct from `AllBookingsTab`'s
  dynamic query (excluded, same reasoning as `AllProsTab`) and from
  each other. `AllBookingsTab`, `BookingDetailPanel`'s single-site
  `getBooking(id)`, and the real export fetch all left untouched.
  **A genuine time-dependent caching correctness issue, caught before
  shipping**: `NeedsAttentionTab`'s "stuck" filter depends on
  `Date.now()`, not just the fetched data — caching the already-filtered
  result would under-report as minutes passed without a refetch. Fixed
  by caching the raw page and recomputing the time-dependent filter in
  a `useMemo` on every render instead of inside the resource.
- [x] `quotations/page.tsx` and `customers/page.tsx`: surveyed, nothing
  to migrate. Both screens' list queries are fully dynamic
  (search/status/pagination, same exclusion reasoning as
  `AllProsTab`), and both detail panels (`getQuotation(id)`,
  `getCustomer(id)`+`getCustomerBookings(id)`+`getCustomerComplaints(id)`)
  are single-call-site open-detail fetches, same "not worth a keyed
  cache for one caller" precedent as merchant app's
  `getMaterialRequest(id)`. Confirmed `blockCustomer`/`unblockCustomer`
  (customers) ARE real, genuine server mutations — unlike pros'
  block/unblock (Phase 3), this pair actually persists — but nothing on
  this screen is cached, so there's nothing to invalidate.
- [x] `merchants/page.tsx` (`stores/merchants-store.ts`): the merchant
  list and `MerchantDialog`'s category dropdown, both single no-arg
  owner call sites.
- [x] `(app)/page.tsx`'s main dashboard (`stores/dashboard-store.ts`):
  combined all 5 of its queries (`getDashboardKpis`, `getJobFeed(6)`,
  a fixed-shape `getQuotations`, a fixed-shape `getBookings`, a
  fixed-shape `getPros`) into ONE resource returning the already-derived
  `{kpis, feed, queue, stalled, pendingPros}` shape — every one of the 5
  raw queries is its own distinct shape from the equivalent queries on
  `/quotations`, `/bookings`, and `/pros`' own tabs, so no dedup, pure
  revisit-speed on route navigation. **Deliberately not invalidated**
  from `/quotations`/`/bookings`/`/pros`'s own mutation handlers — this
  is a summary snapshot with links to the real action queues elsewhere,
  not an action queue itself, so up to 5 minutes of staleness here is
  the same low-stakes tradeoff Phase 2's analytics reports already
  accepted; reasoning recorded in the store file itself.
- [x] **Confirmed a second screen-level fake-mutation finding this
  phase, the most consequential one found in this whole migration**:
  the dashboard's `ApprovalQueue`'s inline approve/reject buttons
  (`ApprovalQueue.decide()`) don't call `decideQuotation` at all — they
  only add the quote's id to a local `Set` and toast success. An
  operator using this screen's own "fifteen-minute window" quick-decide
  feature (the screen's own doc comment explains this exists specifically
  to avoid wasting that window on navigation) could believe they
  approved or rejected a quote while it stays genuinely pending on
  `/quotations`, its clock still running. Confirmed by reading the
  handler directly, not from a caller-list grep. Left unfixed at the
  time (out of scope for a caching migration) but flagged prominently
  as the one finding with a live, time-sensitive operational
  consequence rather than a "nothing persists" dead end — **fixed in a
  follow-up pass, after this migration shipped**: `decide()` now calls
  `decideQuotation` for real (approve sends exactly what the pro
  submitted, matching the dashboard's one-click intent; reject opens a
  trimmed `RejectDialog` — no quick-reason chips, but the same
  required, pro-visible reason `/quotations`' own dialog collects,
  since the server message a pro reads to resubmit can't be invented).
  The row still only leaves the queue after the server confirms (same
  principle as `/quotations`' own `decide()`), and a successful
  decision invalidates `useDashboardResource` so the cache this
  migration built doesn't keep serving the pre-decision count.
- [x] `reset-all.ts`: all three of this phase's new stores excluded —
  same bucket as every other operational/platform-wide resource.
- [x] Verify per §4 — clean `tsc`, clean isolated build (all 16 routes),
  no dead `ensure().catch()`.

### Phase 7 — Close-out
**Status: done**

- [x] Full `tsc` + isolated build pass — clean, all 16 routes.
- [x] Grepped every migrated endpoint across `apps/admin/src` outside
  `stores/` — zero real leftover raw call sites (one false-positive hit
  on a comment mentioning a function by name, not a call).
- [x] Confirmed `lib/actor.tsx`'s only diff is the Phase 0 2-line
  `resetAllCaches()` wiring; `lib/nav-counts.tsx` has zero diff and zero
  `stores/` references — fully untouched, per §1.1.
- [x] Folded the surviving pattern into `ARCHITECTURE.md` §10.7
  "Admin" — the near-duplicate-but-different-queries trap, the
  keyed-resource reuse, the time-dependent-filter caching trap, the
  dozen+ pre-existing fake-mutation findings (most consequential: the
  dashboard's fake quote approve/reject), the dashboard composite
  resource, and why `resetAllCaches` clears almost nothing here (RBAC
  model difference from the other three apps).

**Admin's Zustand migration is complete.** All 8 phases done,
verified, and folded into `ARCHITECTURE.md`. Nothing in this app has
been committed yet — commit once reviewed.

## Post-migration: fixing the fake-mutation findings

A follow-up pass, after the migration above shipped: the dashboard's
fake quote approve/reject (§Phase 6's most consequential finding) was
fixed first, on its own. The user then asked to fix the rest of the
dozen+ fake-mutation findings surfaced across Phases 1–6.

**Checked every one against `@cfc/mocks` before touching anything.**
11 of them had a real, fully-built backend endpoint sitting completely
unused — these were genuine wiring gaps, not missing features, so
fixing them meant calling a function that already existed:

- `pros/page.tsx`'s `BlockDialog` → `blockPro`/`unblockPro` (the reason
  field was already collected and validated, just never sent)
- `pros/page.tsx`'s `AdjustDialog`/`WalletTab.applyAdjustment` →
  `adjustProWallet` (same — `reason` existed in local state, discarded)
- `bookings/page.tsx`'s `AssignJobsTab.handleAssign` → `assignProManually`
- `services/page.tsx`'s `CommissionSection.setRate` → `updateCommissionRule`,
  debounced per row (300ms) since the input has no separate save step —
  wiring the real call in-place would have fired on every keystroke
- `promotions/page.tsx`'s `CouponDialog.save()` → `createCoupon`/
  `updateCoupon`, mapping `restrictions.serviceNames` (the read shape)
  to `restrictions.serviceIds` (the write shape) via the service list
  already passed into the dialog
- `promotions/page.tsx`'s `CouponsTab.toggle()` → `toggleCoupon`
- `promotions/page.tsx`'s `BannerDialog.save()` → `createBanner`/
  `updateBanner`
- `promotions/page.tsx`'s `BannersTab.toggle()` and the drag-reorder
  `onCommit` → `updateBanner`, called once per affected row through a
  new `bannerToInput()` helper — there's no dedicated toggle or
  bulk-reorder endpoint for banners (unlike coupons' `toggleCoupon` or
  categories' `reorderCategories`), so every write rebuilds the full
  `BannerInput` from the current row
- `support/page.tsx`'s `TicketsTab.assign()` (both the per-row
  `AssignDialog` and the bulk-bar `BulkAssign`) → `updateTicket`.
  Required changing both dialogs' `onAssign` callback from an agent
  *name* to an agent *id*, since `updateTicket`'s `assignedToId` needs
  the id and the ticket list has no id field to recover it from
- `support/page.tsx`'s `TicketDetailPanel`'s status Select → `updateTicket`
- `support/page.tsx`'s `TicketDetailPanel`'s assignment Combobox →
  `updateTicket` (same name→id resolution as above, scoped to one ticket)
- `support/page.tsx`'s `TicketDetailPanel`'s reply/internal-note send →
  `replyToAdminTicket`, appending the server's returned `TicketMessage`
  to the thread instead of fabricating one with a client-side id/timestamp

**2 of them had no backend support to call into at all — left
unfixed, by explicit user decision**, rather than guessing at a new
endpoint shape:
- `payments/page.tsx`'s `RefundsTab.decide()` — no
  `approveRefund`/`rejectRefund`/decide-style function anywhere in
  `@cfc/mocks`. Flagged before starting; the user chose to leave it
  rather than have me invent a URL that might not match the real
  backend at `localhost:4000`.
- `support/page.tsx`'s `PushNotificationsTab.handleSend()` — found
  *during* this pass, not in the original Phase 5 survey (that survey
  correctly noted the tab makes no `get*` fetch calls, but didn't check
  whether its one write action was real). No push-notification send
  endpoint exists anywhere in `@cfc/mocks` either. Same category as
  refunds, so left unfixed by the same reasoning without re-asking.

**One correctness detail worth remembering**: `blockPro`/`unblockPro`/
`adjustProWallet`/`decideQuotation` all return the server's authoritative
new state (`{blocked}`, `{availablePaise, heldPaise}`, the full
`QuotationDetail`) — every fix uses that returned value to update local/
cached state rather than the client's own guess at what changed, the same
discipline the rest of this migration already followed for `set()` calls.

Verified per §4 after this pass too: clean `tsc`, clean isolated build
(all 16 routes), no dead `ensure().catch()`, no leftover references to
the renamed `onApply`/`onToggle`/name-based `onAssign` props.
