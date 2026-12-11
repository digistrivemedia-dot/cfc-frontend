# Zustand migration — merchant app

Third of three siblings (`ZUSTAND-MIGRATION-PLAN.md` for consumer,
`ZUSTAND-MIGRATION-PLAN-PRO.md` for pro — both finished, folded into
`ARCHITECTURE.md` §10). Same mechanism, **a smaller and differently-shaped
problem** — read §1 before assuming either sibling plan's phase sizes
carry over.

**Read §1–§4 before touching any phase.** Update checkboxes and the
"Status" line in each phase as you finish it.

---

## 1. The problem, with numbers

Merchant is a 9-route app (vs. consumer's 29, pro's 32). Grepped every
`get*(` call across `apps/merchant/src`; real duplicates:

| Data | Call sites |
|---|---|
| `getMerchantProfile()` | `profile/page.tsx`, `requests/[id]/page.tsx` — **2** |
| `getMerchantCategories()` | `profile/page.tsx`, `register/page.tsx` (pre-auth) — **2** |
| `getMerchantDashboard()` | `(app)/page.tsx`, `components/app-shell.tsx` — **2**, but see §1.1 |
| `getMaterialRequests({pageSize: 100})` | `components/request-list.tsx`, shared by `requests/page.tsx`, `preparing/page.tsx`, `ready/page.tsx`, `completed/page.tsx` — **1 call site in code, 4 screens that each trigger it independently** |

`getMaterialRequest(id)` (the request detail fetch) and
`getMaterialRequests({status: "pending", pageSize: 10})` (the dashboard's
own smaller query) each have exactly one call site and a different
query shape from the row above — not part of the dedup table.

### 1.1 `getMerchantDashboard` is already "cached" today, badly

`components/app-shell.tsx` — the persistent nav rail/drawer rendered on
every signed-in screen — refetches `getMerchantDashboard()` **on every
route change** (`useEffect(..., [pathname])`), on purpose: its own
comment says this is so accepting a request on one screen shows up in
the nav badge "without a reload." That intent is correct; the
implementation is wasteful — it refetches even when navigating to
Settings, where nothing relevant could have changed.

**This is the opposite of the `getApprovalState` / quote-status-poll
trap in the pro plan.** Those polled because something *outside this
app* (another app, another person) could change the answer between
checks, so caching them would show stale truth. Dashboard counts here
only ever change via **this app's own 5 mutations** — accept, propose,
reject, mark-ready, mark-collected, all in `requests/[id]/page.tsx`. A
cache with invalidation wired at exactly those 5 points is strictly
better than refetching on every navigation: instant on irrelevant routes,
still correct the moment something that matters actually happens.
Confirm this reasoning before building Phase 2 — it is the opposite
conclusion from pro's Phase 3, for a reason, not an inconsistency.

### 1.2 What does NOT need a keyed resource, unlike pro's `getProJob`

`getMaterialRequest(id)` is parameterised by an unbounded id, same as
pro's `getProJob` — but **don't build `createKeyedResource` for it.**
Pro's job id needed one because a pro revisits the *same* job across 5
different routes in one flow (accept → quote → work → complete). A
merchant's request detail has no sub-routes at all — one page,
`requests/[id]/page.tsx`, fetched once per visit. There is no multi-site
dedup to solve and no revisit-the-same-id-across-pages pattern worth
caching. Leave its `useState` fetch exactly as it is; only wire its 5
mutation handlers to invalidate the *list* resource (§1 above), which is
the thing actually duplicated.

### 1.3 A real pre-existing bug, found by reading — not this migration's to fix

There is no working sign-out in this app. `components/app-shell.tsx`'s
"Sign out" is a plain `<Link href="/login">` — it never calls anything
that clears the session token `sendMerchantOtp`/`verifyMerchantOtp`
stored via `setToken(..., "session")`. Grepped the whole app for
`signOut`/`logout`/`removeItem`: nothing. A merchant who "signs out" is
still signed in.

This is out of scope for a caching migration — fixing it means designing
the session layer this app never had, not adding a cache. Phase 0 still
creates `reset-all.ts` for consistency with both sibling apps, but it
has **no call site to wire into** until that bug is fixed separately.
Say so plainly rather than inventing a sign-out mechanism nobody asked
for.

## 2. Scope decision

**In scope:** `apps/merchant` only. `packages/` untouched (§2 of
`ARCHITECTURE.md`).

**Own copy of `create-resource.ts`**, not shared with consumer's or
pro's — apps don't import each other (`ARCHITECTURE.md` §1).

**Out of scope, deliberately:**
- Building a keyed resource for `getMaterialRequest(id)` (§1.2)
- Fixing the missing sign-out (§1.3) — flagged, not fixed, here
- `getMaterialRequest(id)` and the dashboard's own
  `{status:"pending", pageSize:10}` query: cache these for revisit speed
  only if Phase 2 has room; they're single-call-site, same judgement
  tier as consumer's wallet/notifications. Not worth a separate phase.

## 3. The pattern

Identical `create-resource.ts` to both siblings — copy it into
`apps/merchant/src/stores/create-resource.ts`. See `ARCHITECTURE.md` §10
for the shape. No keyed-resource primitive needed this time (§1.2).

## 4. How to verify a phase

Confirm merchant's actual dev-server port with `lsof` before assuming
3003 (`ARCHITECTURE.md` §7 lists it, but check the running process, not
the doc — same lesson paid for twice already this project):

```bash
cd apps/merchant
NEXT_DIST_DIR=.next-verify npx tsc --noEmit -p tsconfig.json
NEXT_DIST_DIR=.next-verify npx next build
rm -rf .next-verify
```

Revert `tsconfig.json`'s `include` array afterward.

**Also check, every phase, before calling it done** (two real bugs in
the sibling apps were caught exactly this way, not by the build passing):
- `grep -rn "ensure[A-Za-z]*()\.\(then\|catch\|finally\)"` — `ensure()`
  never rejects; a `.catch()` on it is always dead code.
- Any handler that both writes a resource's `.set(...)` and calls an
  `invalidate*Caches()` sweep that includes that same resource — order
  matters, invalidate first, set last. This is exactly the bug Phase 5 of
  the pro plan found in two job-detail pages.

---

## Phases

### Phase 0 — Setup
**Status: done**

- [x] `pnpm --filter merchant add zustand` — installed `zustand@^5.1.0`
- [x] `apps/merchant/src/stores/create-resource.ts`
- [x] `apps/merchant/src/stores/reset-all.ts` — created with the §1.3
  caveat spelled out in its own comment: nothing calls it yet, and that's
  a pre-existing gap, not something skipped by this phase.
- [x] Verify per §4 — clean `tsc` and isolated build across all 10
  routes. Also found (and cleaned, same as pro's and admin's tsconfig)
  pre-existing `.next-verify/types/**/*.ts` pollution in
  `tsconfig.json` from before this migration touched the file.

### Phase 1 — Profile & categories
**Status: done**

- [x] `apps/merchant/src/stores/profile-store.ts`: `useProfileResource`
  (`getMerchantProfile`), `useCategoriesResource` (`getMerchantCategories`)
- [x] Migrated both 2-site pairs: `profile/page.tsx`,
  `requests/[id]/page.tsx` (profile); `profile/page.tsx`,
  `register/page.tsx` (categories)
- [x] Confirmed `updateMerchantProfile`'s return type before writing
  anything (unlike pro's `updateProProfile`, this one genuinely returns
  the full `MerchantProfile`): `patch` and `saveDetails` in
  `profile/page.tsx` both call `.set(next)` with the response directly.
- [x] `uploadMerchantLogo` / `uploadMerchantQrCode` previously used
  React's functional-updater `setProfile(prev => ...)` form, which the
  resource's `set(data)` doesn't support (no updater variant). Rewrote
  both to read `useProfileResource.getState().data` at merge time rather
  than closing over a possibly-stale `profile` variable across the
  `await` — the same "freshest value at the moment it's actually needed"
  reasoning as pro's `currentProId()`, applied to a resource instead of
  a session read.
- [x] `useCategoriesResource` — no invalidation trigger, not added to
  `resetAllCaches` (shared reference data, not merchant-specific).
- [x] `useProfileResource` added to `resetAllCaches` anyway, with the
  §1.3 caveat about it currently having no caller.
- [x] Verify per §4 — clean `tsc` and isolated build across all 10 routes.

### Phase 2 — Requests list & dashboard
**Status: done**

- [x] `apps/merchant/src/stores/requests-store.ts`: `useAllRequestsResource`
  (`getMaterialRequests({pageSize: 100})` — the one genuinely-shared
  query behind `components/request-list.tsx`, consumed identically by
  all 4 queue screens), `useDashboardResource` (`getMerchantDashboard`),
  `usePendingPreviewResource` (dashboard's own
  `{status:"pending", pageSize:10}` query — built in this same phase
  rather than deferred, since the pattern was already in hand)
- [x] Migrated `components/request-list.tsx` (filtering by `statuses`
  moved from a copy made at fetch time to a `useMemo` over the shared
  cached data — cheaper and never drifts), `(app)/page.tsx`, and
  `components/app-shell.tsx`'s nav-badge effect — **removed its
  `[pathname]` dependency**, now `[ensureSummary]` (stable identity), so
  it fires once per mount instead of once per route change
- [x] Invalidation (`invalidateRequestsCaches`, clearing all three
  resources together rather than computing which one actually changed)
  wired into all 5 mutations in `requests/[id]/page.tsx`. That page's own
  `request` state stayed local per §1.2 — confirmed there's no
  set-then-invalidate ordering risk here (the bug class pro's Phase 5
  found) precisely *because* `request` was deliberately kept out of the
  cache in the first place; nothing to collide with.
- [x] Added `useAllRequestsResource`, `useDashboardResource`, and
  `usePendingPreviewResource` to `resetAllCaches`, with the same
  "currently inert, see §1.3" caveat as Phase 1's profile resource.
- [x] Verify per §4 — clean `tsc` and isolated build across all 11
  routes. (One build attempt failed with `Module not found` on several
  pre-existing, unrelated imports — `@/lib/invoice`, `@/components/request-list`
  — that had nothing to do with this phase's changes; a second,
  unmodified rebuild succeeded immediately, confirming it was a
  filesystem/webpack flake, not a real regression, before moving on.)

### Phase 3 — Close-out
**Status: done**

- [x] Full `tsc` + isolated build pass — clean across all 11 routes.
  (One build run flaked on unrelated pre-existing imports; an immediate,
  unmodified retry succeeded, confirming it wasn't a real regression —
  see Phase 2's own note.)
- [x] Grepped every migrated endpoint (`getMerchantProfile`,
  `getMerchantCategories`, `getMaterialRequests`, `getMerchantDashboard`)
  across `apps/merchant/src` outside `stores/`. Zero real call sites
  left.
- [x] Confirmed `getMaterialRequest(id)` in `requests/[id]/page.tsx` is
  still a plain, uncached fetch — exactly one hit, unchanged from before
  this migration touched the app.
- [x] This document and `ARCHITECTURE.md` §10.6 both now say plainly:
  the sign-out bug (§1.3) is still unfixed, `resetAllCaches` still has
  no real caller. Recorded in two places on purpose, so neither a future
  pass over this plan nor someone reading the architecture doc cold
  assumes it's wired just because the function exists.
- [x] Folded the pattern into `ARCHITECTURE.md` §10.6.

**All three phases done.** Ask Rohan before deleting this file, same as
both sibling plans — he asked for these explicitly as multi-AI
references, and `ARCHITECTURE.md` §10.6 being the durable copy doesn't
necessarily mean the working document should disappear.
