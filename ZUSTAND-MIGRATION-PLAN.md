# Zustand migration — consumer app

**Read §1–§3 before touching any phase.** Written so any AI agent (or
developer) can pick this up cold and continue from wherever the checkboxes
stop. Update the checkboxes and the "Status" line in each phase as you
finish it — that is the hand-off mechanism between sessions/agents.

---

## 1. The problem, with numbers

Every screen in `apps/consumer` fetches its own data with a local
`useState` + `useEffect` + `.then(mockFn)` — there is no cache, so
navigating away and back always refetches and always reshows the loading
skeleton, even for data that cannot have changed. Measured against the code
as of this plan's writing:

| Data | Independently fetched from |
|---|---|
| Consumer profile (`getConsumerProfile()`) | `app-header.tsx:62`, `home/mobile-header.tsx:33`, `profile/page.tsx:69`, `addresses/page.tsx:135`, `address-sheet.tsx:89`, `book/[id]/page.tsx:153`, `browse/page.tsx:186` — **7 call sites** |
| Catalogue (`getServices()` / `getSubCategories()`) | `browse/page.tsx:177`, `categories/page.tsx:94`, `(home)/use-catalogue.ts:239`, `(home)/app-shell.tsx:33`, `banner-carousel.tsx:37` — **5 call sites** |
| Bookings (`getMyBookings()` / `getMyBookingCounts()`) | `bookings/page.tsx:76`, `profile/page.tsx:70` — **2 call sites** |

A customer who opens Profile, taps into Addresses, and comes back has
fetched the same profile object three times and watched three loading
states for data that never changed. That is the "app feels slow, data
reloads every time" the migration is for.

## 2. Scope decision — read this before expanding the plan

**In scope:** a Zustand-backed cache for *server data* (profile, catalogue,
bookings, and the same-shaped domains below it). This is where the actual
"reloads every time" complaint lives, and it is the only thing this plan
fixes.

**Out of scope, deliberately:**

- **The four existing Context providers** (`session.tsx`, `cart.tsx`,
  `selected-address.tsx`, `area.tsx`) are **not** being migrated to Zustand.
  They already persist to `localStorage` and update synchronously — they are
  not the thing reloading slowly, and rewriting four working providers for a
  render-performance gain nobody asked for is scope creep. Leave them alone
  unless a future plan names a concrete problem with them.
- **pro and admin apps.** Rohan asked for consumer first. `packages/` is
  never touched by this plan (see `ARCHITECTURE.md` §2 — a packages change
  silently changes all three apps). If the pattern proves out here, a
  follow-up plan can port it, as its own decision, later.
- **Replacing `@cfc/mocks`.** The fetch functions (`getConsumerProfile`,
  `getServices`, etc.) are untouched. Zustand wraps them; it does not
  replace them.

## 3. The pattern

One tiny generic helper, `createResource`, and one small store file per
data domain built on it. No Provider — Zustand stores are module-level
singletons, so a store file is just imported where it's needed.

```ts
// src/stores/create-resource.ts
import { create } from "zustand";

type Status = "idle" | "loading" | "loaded" | "error";

interface ResourceState<T> {
  data: T | null;
  status: Status;
  fetchedAt: number | null;
  /** Fetches if never loaded, errored, or stale past `ttlMs`. No-ops otherwise — this is the cache. */
  ensure: () => Promise<void>;
  /** Forces the next `ensure()` to refetch, but keeps serving the current `data` until it resolves. Call after any mutation that changes this data. */
  invalidate: () => void;
  /** Drops `data` back to `null` immediately, not just marked stale. Use on sign-out. */
  clear: () => void;
  /** Writes a known-fresh value directly — e.g. a mutation's own response — without a round trip. */
  set: (data: T) => void;
}

export function createResource<T>(fetcher: () => Promise<T>, ttlMs = 5 * 60_000) {
  return create<ResourceState<T>>((set, get) => ({
    data: null,
    status: "idle",
    fetchedAt: null,
    ensure: async () => {
      const { status, fetchedAt } = get();
      const fresh = fetchedAt !== null && Date.now() - fetchedAt < ttlMs;
      if (status === "loading" || (status === "loaded" && fresh)) return;
      set({ status: "loading" });
      try {
        const data = await fetcher();
        set({ data, status: "loaded", fetchedAt: Date.now() });
      } catch {
        set({ status: "error" });
      }
    },
    invalidate: () => set({ fetchedAt: null }),
    clear: () => set({ data: null, status: "idle", fetchedAt: null }),
    set: (data) => set({ data, status: "loaded", fetchedAt: Date.now() }),
  }));
}
```

A consuming component:

```ts
const { data: profile, status, ensure } = useProfileResource();
React.useEffect(() => { void ensure(); }, [ensure]);
// profile === null while status is "idle"/"loading" on first load;
// on a revisit within the TTL, ensure() resolves immediately and
// `profile` is already populated — no skeleton flash.
```

`ensure` is a stable function identity (defined once by `create`), so it is
safe in a `useEffect` dependency array exactly like a ref.

**Cross-cutting rule — sign-out must clear every resource.** A resource
store is a module-level singleton, so it survives a sign-out in memory. Add
each new store's `clear()` (not `invalidate()` — see the interface above)
to `resetAllCaches()` in `src/stores/reset-all.ts`, already called from
`useSession`'s `signOut()`. Skip this and a different customer signing in
on the same browser sees the first customer's cached profile/bookings for
a frame before the refetch resolves. **Do not skip this when adding a
store** — it is the one correctness trap in this whole pattern.

## 4. How to verify a phase

This machine has a **live dev server already running** on port 3000 for
the consumer app (per `ARCHITECTURE.md` §7). Never run `next build` or
`next dev` into its `.next` directory — it will corrupt the running app.
Always verify in isolation:

```bash
cd apps/consumer
NEXT_DIST_DIR=.next-verify npx tsc --noEmit -p tsconfig.json
NEXT_DIST_DIR=.next-verify npx next build   # then inspect the route list for errors
rm -rf .next-verify
```

`next build`'s own tooling will add `.next-verify/types/**/*.ts` to
`tsconfig.json`'s `include` array as a side effect — revert that line
before finishing, or it pollutes the real diff.

---

## Phases

### Phase 0 — Setup
**Status: done**

- [x] `pnpm --filter consumer add zustand` (consumer's own `package.json`
  only — never touch `packages/`). Installed `zustand@^5.1.0`.
- [x] Create `src/stores/create-resource.ts` with the helper from §3 (ended
  up with `clear()` in addition to `invalidate()` — see §3, needed for
  correct sign-out behaviour)
- [x] Verify per §4

### Phase 1 — Profile store (proof of concept)
**Status: done**

- [x] `src/stores/profile-store.ts`: `export const useProfileResource = createResource(getConsumerProfile)`
- [x] Migrated all 7 call sites in §1's profile row to `useProfileResource()`:
  `app-header.tsx`, `home/mobile-header.tsx`, `profile/page.tsx`,
  `addresses/page.tsx`, `address-sheet.tsx`, `book/[id]/page.tsx`,
  `browse/page.tsx`. `updateConsumerProfile`'s caller (`profile/page.tsx`'s
  edit sheet) now calls `.set(next)` with the server's response instead of
  refetching.
- [x] `src/stores/reset-all.ts` added (`resetAllCaches()`, calls
  `useProfileResource.getState().clear()`), wired into `signOut()` in
  `src/lib/session.tsx`
- [x] Verify per §4 — clean `tsc` and isolated build across all 29 routes
- **Bug caught during migration, not just theoretical:** in both
  `addresses/page.tsx` and `address-sheet.tsx`, the profile fetch fed a
  derived `me` object that sits inside a `useEffect` dependency array in
  `address-sheet.tsx`. A fresh object literal every render (which is what a
  naive `const me = profile ? {...} : null` produces) would have re-run
  that effect — which resets the draft — on every render while the sheet is
  open, silently wiping whatever the customer was typing. Fixed with
  `React.useMemo(..., [fetchedProfile])` there. **If a later phase derives
  an object/array from a resource's `data` and that derived value feeds an
  effect or memo dependency array, memoize it** — this is not
  profile-specific, it will recur for catalogue/bookings too.

### Phase 2 — Catalogue store
**Status: done**

- [x] `src/stores/catalogue-store.ts`: two resources,
  `useServicesResource` (`getServices`) and `useSubCategoriesResource`
  (`getSubCategories`) — confirmed they're fetched independently at enough
  call sites that one shared resource would have forced unwanted coupling
- [x] Migrated all 5 call sites in §1's catalogue row: `browse/page.tsx`,
  `categories/page.tsx`, `(home)/use-catalogue.ts`, `(home)/app-shell.tsx`,
  `banner-carousel.tsx`
- [x] `getCategories()` turned out to be fetched in `browse/page.tsx` and
  its result **discarded** (destructured away, never read) — confirmed by
  grep before touching it, not a guess. Deleted the dead fetch rather than
  migrating it to a third resource nobody would ever read from.
- [x] No invalidation trigger wired — nothing in the consumer app edits
  the catalogue, default TTL is enough
- [x] Verify per §4 — clean `tsc` and isolated build across all 29 routes
- **Regression caught before shipping, not after:** pulling `getServices()`
  / `getSubCategories()` out of `browse/page.tsx`'s and `categories/page.tsx`'s
  batched `Promise.all` also pulled their failure mode out of the page's
  single `error` boolean — a catalogue fetch failure would have rendered
  empty sections forever with no retry, instead of the error screen it used
  to get. Fixed by folding each resource's own `status === "error"` into
  the page's error check and into the "Try again" handler. **Same thing to
  check in Phase 3** — bookings' error handling is already split two ways
  (`getMyBookings` vs `getMyBookingCounts`), so this will come up again.

### Phase 3 — Bookings store
**Status: done**

- [x] `src/stores/bookings-store.ts`. Decided against a generic
  keyed-cache abstraction for `getMyBookings(tab)` — there are exactly four
  tabs (a closed set), so it's four explicit `createResource` instances in
  a `Record<BookingTab, …>`, selected via `useBookingsResource(tab)`, which
  calls all four hooks unconditionally every render (consistent hook order)
  and picks the right one by plain object lookup afterward.
  `getMyBookingCounts()` got its own single resource,
  `useBookingCountsResource`.
- [x] Migrated `bookings/page.tsx` (both reads) and `profile/page.tsx`'s
  `completedCount`.
- [x] Invalidation wired at every booking-mutating call site, found by
  grepping `@cfc/mocks` for exports and then grepping the app for their
  callers rather than assuming the list in this plan's first draft was
  complete: `cancelBooking` and `payBooking` (both in
  `bookings/[id]/page.tsx`), `createBooking` (`book/[id]/page.tsx`),
  `submitReview` (`bookings/[id]/review/page.tsx`), `acceptQuotation` /
  `declineQuotation` (`quotes/[id]/page.tsx`). Deliberately **not**
  invalidated: `approveMaterialPriceProposal` /
  `declineMaterialPriceProposal` in the same file — they change a
  quotation's line items, which nothing the bookings list renders reads;
  invalidating there would be cache-busting for a field nobody displays.
- [x] `resetAllCaches()` extended to call the new
  `invalidateBookingsCaches()` on sign-out.
- [x] Verify per §4 — clean `tsc` and isolated build across all 29 routes.

### Phase 4 — Remaining domains (lower priority, do opportunistically)
**Status: partially done**

- [x] Confirmed by grep before writing anything: `getWalletBalance`,
  `getWalletTransactions`, `getNotifications`, `getReferralProgramme`,
  `getSupportFaqs`, `getMyTickets` each have **exactly one** call site. The
  "N places fetching the same thing" problem this whole plan exists for
  does not apply to any of them — whatever is done here is purely for
  revisit speed, not deduplication.
- [x] Wallet: `src/stores/wallet-store.ts` —
  `useWalletTransactionsResource(filter)` (one resource per filter, four
  known values, same closed-set reasoning as bookings) and
  `useWalletBalanceResource`. Invalidated on `addMoney`.
- [x] Notifications: `src/stores/notifications-store.ts` —
  `useNotificationsResource(filter)` (five known filters). Invalidated on
  both `markNotificationRead` and `markAllNotificationsRead` — a
  notification can appear under "all" and under its own kind at once, so a
  read on one filter has to drop every filter's cache, not just the one
  being viewed.
- [x] Both wired into `resetAllCaches()`.
- [x] Verify per §4 — clean `tsc` and isolated build across all 29 routes.
- [ ] **Referral programme and Support (FAQs/tickets): deliberately
  skipped**, per this phase's own original judgement call. Genuinely
  static-feeling data, one call site each, and nobody has reported a
  reload complaint on either screen specifically. Building a store for
  these now would be speculative — do it if and when that complaint shows
  up, not before.

### Phase 5 — Close-out
**Status: done**

- [x] Full `tsc` + isolated build pass per §4 — clean across all 29 routes
- [x] Grepped every migrated endpoint (`getConsumerProfile`,
  `getServices`, `getSubCategories`, `getMyBookings`,
  `getMyBookingCounts`, `getWalletBalance`, `getWalletTransactions`,
  `getNotifications`) across `apps/consumer/src` outside `stores/`. One
  hit — a code comment in `session.tsx`, not an actual call. Nothing
  missed.
- [x] Folded the surviving pattern (§3 of this document) into
  **`ARCHITECTURE.md` §10 — "Consumer's data cache (Zustand)"**, per the
  repo's own convention that architecture decisions live there, not in a
  standalone plan once the plan is finished.

**All five phases done.** This document's job — letting any AI agent pick
up the migration cold — is finished; `ARCHITECTURE.md` §10 is now the
durable reference. Ask Rohan before deleting this file: he asked for it
explicitly so other AI sessions could use it, and that intent may outlast
the migration itself.
