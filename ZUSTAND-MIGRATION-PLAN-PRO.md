# Zustand migration — pro app

Sibling to `ZUSTAND-MIGRATION-PLAN.md` (consumer, now finished and folded
into `ARCHITECTURE.md` §10). Same mechanism, **not the same shape of
problem** — read §1 before assuming this is a copy-paste of that plan.

**Read §1–§4 before touching any phase.** Update checkboxes and the
"Status" line in each phase as you finish it.

---

## 1. The problem, with numbers — and how it differs from consumer

Consumer's problem was mostly **N places fetching the same thing**. Pro's
is different: grepped every `get*(` call across `apps/pro/src` and most
functions have **exactly one call site**. The few real duplicates:

| Data | Call sites |
|---|---|
| `getMyProProfile()` | `profile/page.tsx`, `profile/edit/page.tsx`, `warnings/page.tsx` — **3** |
| `getServiceAreas()` | `profile/edit/page.tsx`, `(auth)/profile-setup/page.tsx`, `(auth)/register/page.tsx` — **3**, spans both route groups |
| `getProDayStats(proId)` | `dashboard/page.tsx`, `profile/page.tsx` — **2** |
| `getGoldenRules()` / `getPenaltyStructure()` | `conduct/page.tsx`, `(auth)/terms/page.tsx` — **2 each**, always fetched together |
| `getPayoutBalance(proId)` | `earnings/page.tsx`, `earnings/payout/page.tsx` — **2** |
| `getProJob(proId, jobId)` | `jobs/[id]/page.tsx`, `.../complete`, `.../quote`, `.../quote/status`, `.../work` — **5**, all the SAME job as a pro moves through its accept → quote → work → complete flow |

Everything else in the jobs/earnings/notifications domains has one call
site. Caching those is justified the same way consumer's wallet/
notifications were in Phase 4 there: **revisit speed and mutation-sync**,
not deduplication. Call that out explicitly per phase below rather than
pretending it's the same justification as the table above.

### 1.1 `getProJob` needs a genuinely different primitive

Consumer never needed a generic keyed-cache — every parameterised fetch
there was over a **closed set** (4 booking tabs, 4 wallet filters, 5
notification filters), so a hardcoded `Record` of named resources was
simpler than a generic abstraction.

`getProJob(proId, jobId)` is keyed by **job id — an open, unbounded set**.
A hardcoded `Record` does not fit. This is the one place in either app
where a real `createKeyedResource` helper is justified, not speculative —
build it in Phase 3, not before, so it's shaped by an actual need rather
than a guess.

### 1.2 What must NOT be cached, and why — found by reading, not assumed

`getApprovalState(proId)` is called from `splash`, `otp`, and
`approval` — 3 sites, which looks like a Phase-1-style duplicate. **It is
not one.** Read `pro-onboarding.ts`: this is a status **poll** during the
pre-approval flow — an admin approves a pro's documents between visits,
and the whole point of checking at each of those 3 screens is to see that
change. Caching it would make a newly-approved pro keep seeing "pending"
until the TTL expired. **Do not build a resource for this.**

### 1.3 What already works and must be left alone

`src/lib/pro-session.ts`'s `useOnlineState` is already a hand-rolled
version of exactly what Zustand provides — a module-level store read via
`useSyncExternalStore`, with listeners and an optimistic-write-then-revert
mutation. It is not broken, it predates this plan, and rewriting a working
thing to use a library instead of the pattern the library is based on is
motion without a destination. **Do not touch it.**

`components/pro-shell.tsx`'s `usePro()` reads the signed-in pro's id/name
from `tokenActor()` synchronously — no fetch at all. This already *is*
the fix for a bug `getPro(currentProId())` used to cause (see that file's
own comment, line ~59): calling an **admin** route with a pro's token,
403ing silently on every navigation. There is nothing to migrate here;
confirm this stays a comment-only hit before each phase (§5's grep
discipline), so a future edit doesn't accidentally reintroduce that call.

## 2. Scope decision

**In scope:** `apps/pro` only. Same as consumer's own rule — `packages/`
is never touched (ARCHITECTURE.md §2).

**Not shared with consumer's store code.** `create-resource.ts` gets its
own copy in `apps/pro/src/stores/` rather than importing consumer's —
apps never import each other (ARCHITECTURE.md §1). It's ~35 lines with
zero app-specific logic; duplicating it is cheaper and safer than
inventing a cross-app import path that breaks the "apps deploy
independently" rule for a trivial file.

**Out of scope, deliberately:**
- `useOnlineState` / `pro-session.ts`'s online-state mechanism (§1.3)
- `getApprovalState` (§1.2)
- Profile sub-forms with one call site and no revisit pattern worth
  caching: `getProServices`, `getProAvailability`, `getProPincodes` and
  their save functions. These are edit forms a pro visits rarely and
  leaves immediately after saving — unlike consumer's wallet/notifications,
  there's no "keeps coming back to glance at it" pattern here to justify
  a cache. Skip unless a real complaint shows up, exactly consumer's
  referral/support judgement call.

## 3. The pattern

Identical to consumer's `create-resource.ts` (`ensure` / `invalidate` /
`clear` / `set`, 5-minute default TTL) — copy it verbatim into
`apps/pro/src/stores/create-resource.ts`. See `ARCHITECTURE.md` §10 for
the full shape rather than repeating it here.

**New this time** (§1.1): `apps/pro/src/stores/create-keyed-resource.ts`,
for `getProJob`. Implemented shape (three ways to clear, not one — see
Phase 3's own notes for why a single `clear()` didn't survive contact
with the actual invalidation call sites):

```ts
interface Entry<T> { data: T | null; status: Status; fetchedAt: number | null; }

export function createKeyedResource<T>(fetcher: (key: string) => Promise<T>, ttlMs = 5 * 60_000) {
  return create<{
    entries: Record<string, Entry<T>>;
    ensure: (key: string) => Promise<void>;
    invalidate: (key: string) => void;   // one key, keeps its data until refetch resolves
    clear: (key: string) => void;        // one key, drops its data to null now — use after a mutation on it
    clearAll: () => void;                // every key — sign-out only
    set: (key: string, data: T) => void;
  }>(...);
}

// Paired helper, since a keyed store's own hook returns the whole `entries`
// map — components need one key's entry, not the map:
export function useKeyedEntry<T>(resource: ReturnType<typeof createKeyedResource<T>>, key: string): Entry<T>;
```

`invalidate` and `set` take a key here — unlike the per-tab `Record`
pattern, there's no fixed list of resources to loop over. `clear()` (no
key) still drops everything, for sign-out.

**Cross-cutting rule, same as consumer**: every new store's cache-clearing
function gets added to one `resetAllCaches()` in
`apps/pro/src/stores/reset-all.ts`, called from `pro-session.ts`'s
**`signOut()` directly** — simpler than consumer's version, since pro has
one `signOut()` function both call sites (`settings`, `profile`) already
share, not a hook to extend.

## 4. How to verify a phase

Same discipline as consumer (`ARCHITECTURE.md` §7, `ZUSTAND-MIGRATION-PLAN.md`
§4) — **check which port pro's dev server is actually running on before
assuming 3001** (`ARCHITECTURE.md` §7 lists it, but confirm with `lsof`
against the running process, not the doc, the same lesson consumer's
`verify-against-port-4000` memory already paid for once):

```bash
cd apps/pro
NEXT_DIST_DIR=.next-verify npx tsc --noEmit -p tsconfig.json
NEXT_DIST_DIR=.next-verify npx next build
rm -rf .next-verify
```

Revert `tsconfig.json`'s `include` array afterward — `next build` adds
`.next-verify/types/**/*.ts` to it as a side effect every time.

---

## Phases

### Phase 0 — Setup
**Status: done**

- [x] `pnpm --filter pro add zustand` — installed `zustand@^5.1.0`
- [x] `apps/pro/src/stores/create-resource.ts` — copy of consumer's
- [x] `apps/pro/src/stores/reset-all.ts` — created, filled in during Phase 1
  (not left empty — see the correctness issue below)
- [x] Verify per §4
- **Plan correction, found while wiring, not before:** the plan said wire
  `resetAllCaches()` into `pro-session.ts`'s `signOut()`. Doing that creates
  a circular import once Phase 1's `profile-store.ts` exists:
  `reset-all.ts` → `profile-store.ts` → `pro-session.ts` (for
  `currentProId`) → `reset-all.ts`. Build succeeded anyway (webpack/Next
  resolved it, nothing calls across the cycle until `signOut()` actually
  runs), but relying on a circular import resolving correctly is exactly
  the kind of thing not to ship when "no mistakes" is the bar. Fixed by
  **not** importing `reset-all.ts` into `pro-session.ts` at all — both
  real `signOut()` call sites (`settings/page.tsx`, `profile/page.tsx`)
  call `resetAllCaches()` directly alongside `signOut()` instead. See the
  comment left in `pro-session.ts` explaining why, so a future edit
  doesn't "simplify" it back into the cycle.

### Phase 1 — Profile domain
**Status: done**

- [x] `apps/pro/src/stores/profile-store.ts`: `useProfileResource`
  (`getMyProProfile`), `useServiceAreasResource` (`getServiceAreas`),
  `useDayStatsResource` (`getProDayStats(currentProId())`, read lazily
  inside the fetcher rather than passed in — see Phase 0's circular-import
  note for why this file imports `pro-session.ts` one-directionally)
- [x] Migrated all 3 + 3 + 2 call sites from §1's table: `profile/page.tsx`,
  `profile/edit/page.tsx`, `warnings/page.tsx` (profile); those plus
  `(auth)/profile-setup/page.tsx`, `(auth)/register/page.tsx` (service
  areas); `dashboard/page.tsx` (day stats). Each page's *other* fetch that
  shared a `Promise.all` with a migrated one (`getProActiveJobs` in
  dashboard, `getRegisterableServices` in register) was deliberately left
  as a plain fetch — that's Phase 3 scope, not half-migrated here.
- [x] `updateProProfile`'s caller (`profile/edit/page.tsx`) calls
  `invalidate()`, not `.set()` — unlike consumer's equivalent,
  `updateProProfile` returns the edit payload, not the full
  `ProOwnProfile`, so there isn't enough in the response to `.set()`
  correctly. The plan assumed `.set()` without checking the return type
  first; corrected after reading it.
- [x] Added `useProfileResource` and `useDayStatsResource` to
  `resetAllCaches()`. **Not** `useServiceAreasResource` — that's the
  service-area catalogue, the same list for every pro, not sign-out
  material. The plan's original phase text didn't call this distinction
  out; it's recorded in `reset-all.ts`'s own comment now.
- [x] **Bug caught and fixed, not shipped:** `ensure()` never rejects — a
  failed fetch resolves into `status`, it doesn't throw — so
  `ensureProfile().catch(() => toast.error(...))`, written the same way
  consumer's `.then().catch()` chains were, is dead code: the `.catch`
  never fires even on a genuine failure. Found by grepping for this exact
  shape (`ensure*().catch`) across **both** apps after noticing it once in
  `profile-setup/page.tsx`, fixed all 3 occurrences by watching `status`
  in its own effect instead, and confirmed zero remain anywhere in either
  app's migrated code.
- [x] Verify per §4 — clean `tsc` and isolated build across all 32 routes,
  zero remaining direct calls to any of the three migrated endpoints
  outside `stores/`

### Phase 2 — Static reference data
**Status: done**

- [x] `apps/pro/src/stores/conduct-store.ts`: `useGoldenRulesResource`,
  `usePenaltyStructureResource`
- [x] Migrated both pairs of call sites (`conduct/page.tsx`,
  `(auth)/terms/page.tsx`)
- [x] No invalidation trigger — nothing in the app edits these, default
  TTL is fine. **Not added to `resetAllCaches()`** — this isn't
  pro-specific data, no reason to clear it on sign-out (same reasoning as
  consumer's catalogue store)
- [x] Verify per §4 — clean `tsc` and isolated build, zero remaining
  direct calls outside `stores/`

### Phase 3 — Jobs domain (the big one — read §1.1 again before starting)
**Status: done**

- [x] `apps/pro/src/stores/create-keyed-resource.ts` per §3, refined
  during implementation: split into `invalidate(key)` (keep that one key's
  data, mark it stale), `clear(key)` (drop one key's data — used after a
  mutation on that specific job), and `clearAll()` (drop every key — the
  plan's original design only had one `clear()`, which couldn't express
  "just this job" vs "every job" cleanly for the mutation-invalidation
  case this phase turned out to need constantly).
- [x] `apps/pro/src/stores/jobs-store.ts`: `useJobResource(jobId)` (keyed,
  `getProJob`), `useJobsListResource(tab)` (confirmed the tab set by
  reading `PRO_JOB_TABS` in `@cfc/types` rather than guessing —
  active/upcoming/unclaimed/completed/cancelled; `unclaimed` routes to its
  own `getUnclaimedJobs()` fetcher, not `getProJobs(proId, "unclaimed")`),
  `useJobCountsResource`, `useActiveJobsResource` (dashboard's shorter
  list — confirmed it's a genuinely different shape/limit than any tab,
  not reusable).
- [x] Migrated `jobs/page.tsx`, `dashboard/page.tsx`, and all 5
  `getProJob` call sites.
- [x] Invalidation wired at all 9 mutating functions, exactly the list
  this phase named, via one `invalidateJobsCaches(jobId?)` that clears
  every tab, counts, active-jobs, and (when given an id) that one job —
  deliberately not trying to compute which single tab a job moved to;
  see `jobs-store.ts`'s own comment for why five cheap refetches beat
  re-deriving `getProJobs`' tab-status mapping on the client.
- [x] `completeJob`'s handler carries the `// TODO Phase 4` exactly as
  planned, since Phase 3 shipped first.
- [x] `clearAllJobsCaches()` added to `resetAllCaches()`.
- [x] Verify per §4 — clean `tsc` and isolated build across all 32
  routes, zero circular-import warnings, zero remaining direct calls to
  any of the five migrated endpoints outside `stores/` **except one,
  confirmed deliberate**.
- **Found a second must-not-cache poll, by reading the file's own
  comments rather than assuming the migration pattern applies uniformly:**
  `jobs/[id]/quote/status/page.tsx` polls `getProJob` every 15 seconds
  while a quotation decision is outstanding (the file's own header
  comment explains why — the approval arrives from another app, and a web
  app can't be woken by a push). Using `useJobResource` there would make
  `ensure()` a no-op for most of the wait because of the 5-minute TTL —
  the exact `getApprovalState` trap from §1.2, recurring in a different
  file. Left this one as a plain, uncached fetch, and added one line that
  calls `invalidateJobsCaches(jobId)` once the poll observes the decision
  settle, so the job-detail cache isn't stale when the pro goes back to
  it.
- **Found a pre-existing decoupling, left alone rather than "fixed":**
  `jobs/[id]/work/page.tsx`'s extra-charges list (`extras`) is local state
  seeded to `[]`, never populated from `job.extraCharges` — a pro
  revisiting the work screen wouldn't see previously-added charges. This
  predates the migration and isn't a caching problem; fixing it would be
  scope creep on a correctness bug nobody asked about. Only added
  `invalidateJobsCaches` after a successful `addExtraCharge`, so *other*
  screens reading this job's total stay correct.
- **Bug class from Phase 1 checked again, found none:** grepped for
  `ensure*().catch` across every file this phase touched before calling
  it done — zero occurrences.

### Phase 4 — Earnings
**Status: done**

- [x] `apps/pro/src/stores/earnings-store.ts`: `usePayoutBalanceResource`
  (real dedup, 2 sites) plus, for revisit speed only — same judgement as
  consumer's wallet — `useEarningsSummaryResource(period)` and
  `useEarningsSeriesResource(period)` (confirmed `EARNINGS_PERIODS` in
  `@cfc/types` is a closed 3-value set — today/week/month — before
  building the per-period `Record`, not assumed), `usePendingSettlementsResource`,
  `usePayoutDestinationsResource`
- [x] Fulfilled Phase 3's `completeJob` TODO: it now calls
  `invalidateEarningsCaches()` alongside `invalidateJobsCaches()`
- [x] **Found a mutation the plan's own table never listed:**
  `earnings/payout/page.tsx`'s `requestPayout` — moves money out of the
  available balance, so it needed its own invalidation. Not in the
  original 9-mutation jobs list because it isn't a jobs-domain mutation
  at all; found only by reading this file fully rather than assuming the
  earlier survey was exhaustive for every domain.
- [x] `invalidateEarningsCaches()` deliberately does **not** clear
  `usePayoutDestinationsResource` — that's triggered by `completeJob`,
  which has no reason to touch saved bank/UPI accounts. Sign-out does
  need to clear it though (a different pro must not see the previous
  pro's payout destinations), so `resetAllCaches()` clears it separately
  rather than folding it into `invalidateEarningsCaches`.
- [x] Added to `resetAllCaches()`
- [x] **Bug caught again, not shipped:** `earnings/payout/page.tsx`'s
  "pick the bank destination by default" logic used to run inside the
  fetch's `.then()`, which only fired once per real fetch. With
  `destinations` now possibly already populated on mount (cached from an
  earlier visit), that effect needed the same "seed once via a ref, not
  on every render" treatment as `profile/edit/page.tsx` got in Phase 1 —
  applied here too rather than copy-pasting the naive version.
- [x] Verify per §4 — clean `tsc` and isolated build, zero circular-import
  warnings, zero remaining direct calls to any of the five migrated
  endpoints outside `stores/`

### Phase 5 — Notifications
**Status: done**

- [x] `apps/pro/src/stores/notifications-store.ts`: `useUnreadCountResource`
  (`getUnreadNotificationCount`, previously isolated in `pro-shell.tsx`'s
  persistent layout, desynced from the notifications page — marking
  something read there didn't clear the shell's bell dot without a full
  reload) and `useProNotificationsResource(filter)` (confirmed 6 values —
  `"all"` plus the 5 `PRO_NOTIFICATION_KINDS`, not assumed).
- [x] Invalidated on both `markProNotificationRead` and
  `markAllProNotificationsRead`, with the optimistic local update
  (dim the row immediately, same as before) now written through the
  resource's `set()` instead of local state — this is the one phase where
  the win is correctness (the bell syncing live) as much as speed.
- [x] Added to `resetAllCaches()`.
- [x] Verify per §4 — clean `tsc` and isolated build, zero circular-import
  warnings.
- **Found a serious, actively-shipping bug while writing this phase's
  optimistic update — not hypothetical, this was already live in Phase 3's
  code:** `set(next); invalidateJobsCaches(jobId);` — in that order — in
  both `jobs/[id]/page.tsx` and `jobs/[id]/work/page.tsx`. The invalidate
  call clears that exact job's keyed cache entry, so it wiped out the
  fresh data `set()` had just written, one line earlier. A pro starting a
  job or starting quoted work would see the job detail page go blank
  (`job === null` → the page renders nothing) right after the action
  succeeded, with no way to recover short of leaving and coming back.
  **Fixed by swapping the order** (invalidate first, then set — see the
  comments left at both call sites) rather than redesigning the clear
  semantics. Caught it because writing notifications' own optimistic
  update forced reasoning through the same set-then-invalidate sequence
  explicitly; then grepped every file in both apps that calls any
  `invalidate*Caches` alongside a resource `set(` to confirm these were
  the only 3 instances (the third being notifications' own code, fixed
  the same way before it ever shipped).

### Phase 6 — Close-out
**Status: done**

- [x] Full `tsc` + isolated build pass — clean, zero circular-import
  warnings, across all 32 routes.
- [x] Grepped every migrated endpoint (profile, service areas, day
  stats, golden rules, penalty structure, all 5 job-domain functions,
  all 5 earnings functions, both notification functions) across
  `apps/pro/src` outside `stores/`. One hit total, in
  `jobs/[id]/quote/status/page.tsx` — the deliberate, documented polling
  exception from Phase 3, confirmed still the only one.
- [x] Confirmed `getPro(currentProId())` in `pro-shell.tsx`'s `usePro()`
  is still comment-only — this migration never touched that function.
- [x] Folded the pattern into `ARCHITECTURE.md` §10 as a "Pro" subsection.

**All six phases done.** Pro's migration is complete, verified the same
way consumer's was: clean builds at every phase boundary, a final grep
sweep with zero stray call sites, and — this time — a real bug found and
fixed by reasoning through an edge case explicitly rather than assuming
the pattern from earlier phases carried over safely. Ask Rohan before
deleting this file, same as the consumer plan.
