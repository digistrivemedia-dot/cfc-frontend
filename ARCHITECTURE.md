# CFC — Architecture

**Read this before changing anything.** It covers how the three apps fit
together, how styling is layered, the traps that fail silently, and what is
deliberately unfinished.

Written for a developer or an AI agent arriving cold. Every number here was
measured against the code.

---

## 1. What this is

An Indian home-services marketplace, built as **three separate web
applications** sharing one foundation.

```
cfc/
├── frontend/
│   ├── apps/
│   │   ├── consumer/     29 routes — the customer books a service
│   │   ├── pro/          33 routes — the professional does the job
│   │   └── admin/        13 routes — the back office
│   ├── packages/         shared by all three — see §2
│   └── pnpm-workspace.yaml
├── cfcplatform.pdf       the client's screen specification
├── SCREEN-INVENTORY.md   the screen contract derived from that PDF
├── PLATFORM-FACTS.md     the business rules — cited by 16 source files
└── ARCHITECTURE.md       this file
```

Each app deploys independently. They never import each other — they share only
**types** and **mock data**.

| App | Files | Lines | Avg lines/file |
|---|---|---|---|
| consumer | 61 | 18,867 | 309 |
| pro | 47 | 12,285 | 261 |
| admin | 24 | 16,649 | 693 |

---

## 2. The shared packages — and the rule that protects them

| Package | Holds |
|---|---|
| `packages/ui` | Every reusable component — Button, Badge, Card, Input, Sheet, EmptyState, Skeleton, Avatar, charts |
| `packages/mocks` | All fake data **and the fake API**. There is no backend; every screen reads from here |
| `packages/types` | The domain shapes — Booking, Service, Customer, Pro |
| `packages/config` | The Tailwind preset — see §4 |
| `packages/tokens` | Raw CSS colour and spacing variables |

> ### Never edit `frontend/packages/`
>
> All three apps import from here. A change made for one **silently changes the
> other two**, including apps you are not testing.
>
> If a shared package genuinely needs a new value, add a **named token** — never
> an arbitrary value — and prove it is additive: build the other two apps before
> and after, and confirm their CSS output is byte-identical. Scales inside
> `extend` add names without altering existing ones; scales outside it replace
> the defaults entirely.

---

## 3. How the styling is layered

### 3.1 The load order is deliberate

`apps/consumer/src/app/layout.tsx` loads three stylesheets in this order:

```tsx
import "@cfc/ui/styles.css";      // 1. shared — from packages/, do not edit
import "./brand.css";             // 2. the consumer's own colour values
import "../styles/patterns.css";  // 3. what Tailwind cannot express
```

**The order carries meaning:**

1. **`@cfc/ui/styles.css`** — the shared design system, used by all three apps.
2. **`brand.css`** loads *after* it, so the consumer's teal overrides the shared
   palette **for this app only**. Pro and Admin never import it and keep the
   shared colours. This is how the consumer is re-branded without touching
   `packages/`.
3. **`patterns.css`** loads last, so the tokens it references already exist.

`app/(home)/layout.tsx` then adds one more, for two pages only:

```tsx
import "../../styles/landing/index.css";
```

### 3.2 What each stylesheet is for

| File | Lines | Scope |
|---|---|---|
| `app/brand.css` | 248 | **Colour values only**, whole consumer app |
| `styles/patterns.css` | 334 | The 21 `(app)` screens — see §5 |
| `styles/landing/` | ~1,950 | `/` and `/home` only — **read its `README.md`** |

**`brand.css` is not where you write styling.** It redefines token *values*
("teal means `#02BABC` here"). Layout and appearance are written as Tailwind
classes in the component.

**`styles/landing/` is the approved marketing pages' stylesheet**, and it is
the one place in this app that is not Tailwind.

Its **page** rules serve `/` and `/home` only: `grep -rl "cfc-page" app/(app)/`
returns zero files. But the file itself is **loaded on all 21 `(app)` screens**,
because `AppShell` wraps them in `.cfc-chrome` — an alias that carries the
design tokens without the bare-element resets. The header and footer those
screens share are styled from here. See the note at the end of this section
before assuming a change here cannot reach them.

It used to be five files split across two folders, with the entry point sitting
in `app/(home)/` while the files it imported lived in `styles/`. They are in one
folder now, with a `README.md` that answers the question a new reader actually
has: *why does this exist when the other 21 screens have no CSS at all?*

The short version: these pages came from a client-approved HTML prototype, and
this stylesheet **is** that approved design. Converting it was measured — 392
live rules using 149 distinct values, 71 of them used exactly once, on a 2px
grid where this repo's Tailwind preset is 4px and deliberately closed. A value
used once cannot earn a token name, so it converts to `pt-[54px]`: the same
number, harder to read, moved into JSX. The conversion was stopped on purpose.
The `README.md` shows the before-and-after so the next person can judge it.

What *was* fixed in these pages: `(home)/interactions.js` (462 lines driving the
DOM behind React's back) is gone, replaced by hooks in
`app/(home)/use-landing.ts`; search no longer suggests services the catalogue
does not contain; inline styles halved, 16 → 8; and 76 lines of dead CSS
removed. Every change verified by
diffing the browser's **computed style** for every element at nine viewport
widths — zero differences.

**There is a second script, and it is still live.**
`app/(home)/home/interactions.js` (225 lines) drives the signed-in home and the
app header — the address panel, the account menu, the category rail. It is
imported by `app-shell.tsx`, so it runs on **every** `(app)` screen, not just
`/home`. It is not the same file as the deleted `(home)/interactions.js`, and it
has not been ported.

Its search and voice sections *were* removed, because they held a crash:
`pick()` called an `add()` that went with the old cart drawer and was defined
nowhere, so clicking any header suggestion threw a ReferenceError on all 21
screens. Those sections are now `app/(home)/header-search.tsx`. What remains in
the script still reaches into the DOM directly, and porting it is the same work
Phase 1 did for the landing page.

**On CSS scope, read §3.2 carefully.** No `(app)` screen uses `.cfc-page`, but
`AppShell` wraps them all in `.cfc-chrome` — an alias declared in
`styles/landing/` that carries the design tokens **without** the bare-element
resets (`h1`, `p`). So that stylesheet *is* loaded and *does* apply on all 21
screens; what it does not do is restyle their headings and paragraphs. Widening
`cfc-chrome` to include the element rules would change typography app-wide.

### 3.3 Route groups

Next.js uses `(brackets)` to group routes **without adding to the URL**.
`app/(app)/cart/page.tsx` serves `/cart`, not `/app/cart`.

| Group | Screens | Note |
|---|---|---|
| `(home)` | `/` and `/home` | **Client-approved. Changes need sign-off.** |
| `(app)` | the 21 working screens | Header + footer from `layout.tsx` |
| `(auth)` | login, register, OTP, forgot | Centred card, no nav |

---

## 4. The closed Tailwind preset — the most expensive trap

`packages/config/tailwind-preset.js` defines a **fixed** set of allowed classes.
`colors`, `spacing`, `fontSize`, `borderRadius`, `boxShadow` and `screens` are
**replaced**, not extended.

> **A class that is not in the preset compiles to nothing.**
> No error. No warning. No red underline. The style simply does not apply, and
> the page looks subtly wrong with nothing to explain why.

Ordinary-looking classes that generate no CSS in this repo:

```
text-white   h-11      py-3.5    min-h-touch
rounded-lg   gap-1.5   px-1.5    size-7
border-1.5   w-24      z-dropdown
```

`text-white` is the instructive one: there is no `white` key, so a button label
written that way keeps whatever ink it inherited.

**Two habits that prevent this:**

- Copy a class from a neighbouring file rather than typing one from memory of
  standard Tailwind.
- After a styling change, confirm in the browser that it applied. A change that
  did nothing looks identical to a change you forgot to save.

Neither `pnpm typecheck` nor `pnpm lint` catches this.

**Also:** opacity modifiers do not work on colour tokens. They are authored as
hex, so `bg-action/90` generates nothing — add a dedicated token instead.

The preset defines a `coarse:` variant (`@media (pointer: coarse)`) for touch
targets. It is a **pointer** query, not a width one, so a narrow desktop window
keeps tight spacing and only a finger gets the 44px minimum.

---

## 5. Styling a screen

**Use Tailwind.** That is the answer for layout, spacing, colour and type on
every screen.

`src/styles/patterns.css` holds a small set of classes for things the closed
preset genuinely cannot express:

| Class | Why it exists |
|---|---|
| `.cfc-radio` / `.cfc-check` | Sibling-driven controls. The checked state comes from `input:checked + .cfc-radio`, and the tick is **drawn** with a rotated border in `::after` rather than set as a glyph — a font tick sits differently in every typeface. Tailwind has no utility for either. |
| `.cfc-badge`, `.cfc-chip`, `.cfc-eyebrow`, `.cfc-info`, `.cfc-row`, `.cfc-price`, `.cfc-card-pad` | Off-grid values — 11px type, 9px and 18px padding, 1.5px borders, 0.04em tracking. None has a token in the closed scale, and approximating them would shift every badge, price and row on screen. |

> **Do not add to `patterns.css`.** If a value you need does not exist in the
> preset, add a **named token** to `packages/config/tailwind-preset.js` and
> prove it is additive, per §2.

An example of that proof: `maxWidth.wrap: "1180px"` exists because the page
container must match the app bar exactly, and nothing sat between
`max-w-screen-lg` (1024px) and `max-w-screen-xl` (1280px). Pro and Admin were
built with and without it and their CSS came out byte-identical.

---

## 6. The rules

1. **Never edit `frontend/packages/`** without the proof described in §2.
2. **Verify every new class against the preset** — unknown classes silently do
   nothing.
3. **`app/(home)/` is client-approved** — changes there need sign-off.
4. **Do not add to `patterns.css`** — add a named token instead.
5. **Screens import from `@cfc/mocks`**, never fixtures directly.
6. **Mobile is the same flow as desktop**, not a different one.
7. **Never run `next build` while `next dev` is running.** Both write to
   `.next`; the dev server's stylesheets start returning 404.

---

## 7. Running it

```bash
cd frontend
pnpm install
pnpm dev
```

| App | Port |
|---|---|
| consumer | 3000 |
| pro | 3001 |
| admin | 3002 |

A single app: `pnpm dev:consumer`

### 7.1 If the editor feels slow

It is not the source — 19,000 lines opens instantly. It is `node_modules`:
**35,775 files**, which VS Code, the TypeScript server and (on Windows)
Defender all walk.

- Add the repo folder to Windows Defender exclusions
- Set `files.watcherExclude` and `search.exclude` for `**/node_modules/**` and
  `**/.next/**`

### 7.2 If routes return 500 or 404 for no reason

Almost always an **orphaned dev server** still holding the port while serving
from a `.next` folder that was deleted underneath it. Symptoms are confusing:
some routes 500 with `Cannot find module './vendor-chunks/…'`, or every route
404s while the server looks like it started.

The `EADDRINUSE` line that explains it sits at the **top** of the startup log,
far above the errors you are reading. Check there first.

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

Then delete `.next` and start again. `pkill -f "next dev"` does **not**
reliably kill it on Windows, which is how the orphan survives.

Webpack may also log `ENOENT … .pack.gz`. That is its compressed cache being
held or removed mid-write — on Windows, usually the antivirus. Noisy rather
than fatal; the Defender exclusion above stops it.

---

## 8. What is not built

### 8.1 There is no backend

Every screen reads from `@cfc/mocks`. The cart, the session and the selected
area persist in `localStorage` only. Signing in flips a boolean.

Four flags in `packages/mocks` gate content that is deliberately placeholder.
Each puts a visible notice on screen; setting it to `false` removes the notice
and turns the feature on:

| Flag | Gates |
|---|---|
| `REVIEWS_ARE_PLACEHOLDER` | Review copy is written in-house. Turning it off enables the "Verified" badges. |
| `REFERRAL_TERMS_ARE_PLACEHOLDER` | ₹100 per referral above ₹500 is a placeholder shape. No programme is documented. |
| `AI_ASSISTANT_IS_SHELL` | The assistant is a scripted keyword responder. No model, no endpoint. |
| `PENALTY_AMOUNTS_NOT_SET` | The Pro penalty schedule. No rupee figure is documented anywhere. |

### 8.2 Open questions for the client — none can be invented

**Each is a promise the business would then have to honour.** These are gaps in
what the client documented, not gaps in the build.

| Question | Where it bites |
|---|---|
| **What is the cancellation and refund policy?** How late can someone cancel, and what is refunded? | Service detail FAQs, Booking detail, My Bookings |
| **What happens if the professional does not arrive?** | Same FAQs, Live tracking |
| **Are the reviews real?** | Home, Service detail, Pro profile |
| **How far ahead can a customer book?** The calendar is capped at 30 days as a guess. | Slot selection |
| **Are 2-hour arrival windows right?** 08:00–20:00 in 2-hour blocks is assumed. | Slot selection |
| **What are the referral terms?** No reward, minimum spend or cap is documented. | Refer and earn |
| **Is there a customer deadline on a quotation?** The 15-minute window is an admin rule; no customer deadline is stated, so no countdown is shown. | Quotation flow |
| **The legal wording must come from the client's lawyer.** Terms, privacy and refund policy are binding; an invented refund clause commits the business to honouring it. | Legal |
| **The 3 Golden Rules and penalty amounts (Pro).** The agreement names neither the rules nor any figure. | Pro conduct |

### 8.3 Spec clauses that cannot be honoured literally on the web

Flagged rather than faked. **Do not "fix" these by inventing the data** — each
was reasoned through and an alternative shipped instead.

| Clause | Why not | What is there |
|---|---|---|
| "Sort by distance" | No geo data on services, no customer location. A made-up distance puts a false number in front of a buying decision. | Sort by rating, price, popularity |
| "OTP auto-read" | Android SMS Retriever API. WebOTP is Chrome-on-Android only. | `autocomplete="one-time-code"` so the keyboard offers it |
| "Voice search" | Web Speech API — never Firefox. | Mic renders only where the API exists |
| "Real-time map" | Maps SDK is out of frontend scope; no API key. | `MapView`, built to be swapped for the SDK |
| "PDF download" (invoice) | Generated server-side per the agreement. | Print-styled route + `window.print()` |
| "Razorpay integration" | Frontend only, no keys. | Method picker + a stand-in dialog |
| "Detect location" | Geolocation returns coordinates, not an address. | Sets the pin, says *"Please still type the address"* |
| "AI Chat Assistant" | No model, no endpoint, no budget stated. | A chat UI stating it *"cannot see your bookings or make changes"* |
| "Add money" (wallet) | No payment gateway. | Real amount presets; an alert says nothing will be charged |
| "Photo upload" (profile) | No file store. | Button present but disabled, with the reason |
| Native share | `navigator.share` is absent on most desktops. | Share renders only where supported; **Copy link** always offered |
| "Book this professional" | Auto-assign offers a job to the three nearest pros; first to accept wins. | The profile answers *"who is coming?"* |

**One flagged for the backend team:** the invoice tax breakdown is *recomputed*,
not stored — a completed booking carries only `totalPaise`. The real endpoint
must return the stored breakdown, or a future fee change would retroactively
alter old invoices.

### 8.4 Deferred by decision

| Item | Note |
|---|---|
| **Multi-language** (EN/TA/KN/HI/TE) | Another team's scope. Copy is kept as JSX text so extraction is mechanical later. The switcher lists all five with English selected and the rest marked *Soon*. |
| **Dark mode** | The toggle is wired and persists, but `tokens.css` has **no dark block**, so `data-theme="dark"` changes nothing yet. Adding it is a values-only edit — but it affects **admin too**, so it is a shared decision. |
| **PWA service worker** | Manifest exists; the offline shell comes later. |
| **Splash + onboarding** | Client confirmed: not needed on web. |

### 8.5 Known technical debt

- **No automated tests and no CI.** Nothing catches a regression before it
  reaches main. Given §4 — styling that fails silently — this is the highest
  gap in the repo.
- Nine consumer files exceed 600 lines; `book/[id]/page.tsx` is 1,166.
- Three admin files exceed 1,400 lines; `pros/page.tsx` is 2,468.
- `(auth)/otp/page.tsx` hand-rolls a 6-digit input. Pro needs an `OtpDisplay`
  too; the two should become siblings in `@cfc/ui`.
- `ServiceCard` uses a raw `<img>` **deliberately** — it lives in `@cfc/ui`,
  which must not depend on `next/image`.

---

## 9. Where the screen numbers come from

Code comments cite screens by number — *"Customer 12"*, *"Pro 35"*,
*"Admin 4"*. Those come from **`SCREEN-INVENTORY.md`**, derived from
**`cfcplatform.pdf`** (the client's specification, committed at the repo root).

**`PLATFORM-FACTS.md`** holds the business rules the code depends on — warranty
period, fee structure, what is documented versus assumed. **16 source files
cite it.** When a screen needs a number the client has not given, it goes into
that document as an open question rather than into the code as a guess.

---

## 10. Data caching with Zustand

All four apps — `apps/consumer`, `apps/pro`, `apps/merchant`, and
`apps/admin` — have `zustand` as their own dependency, added deliberately
outside `packages/` (§2's rule); none of the four share this code, each
has its own copy of `create-resource.ts`, because apps never import each
other (§1).

§10.1–§10.4 below are consumer's. §10.5 is pro's — a smaller migration
with a different shape of problem (one new primitive, one real bug caught
before it shipped). §10.6 is merchant's — smaller still, no new
primitive needed, and one genuine pre-existing bug found and *deliberately
left unfixed* because fixing it was outside this migration's scope. §10.7
is admin's — the largest and most tangled of the four, with the highest
concentration of near-duplicate-but-not-identical queries and pre-existing
fake mutations found anywhere in this migration. Each covered on its own
rather than folded into consumer's numbers.

### 10.1 Why

Before this, every screen fetched its own data with `useState` +
`useEffect` + `.then(mockFn)` — no cache, so navigating away and back
always refetched and always reshowed the loading skeleton. Measured
before the fix: the consumer profile was fetched independently from **7**
places, the catalogue from **5**, bookings from **2**.

### 10.2 The pattern

`src/stores/create-resource.ts` wraps one `@cfc/mocks` fetch function in a
small cache:

```ts
const { data, status, ensure, invalidate, clear, set } = someResource();
```

- `ensure()` — fetches if never loaded, errored, or stale past the TTL
  (default 5 minutes). No-ops otherwise. Safe to call from every
  consumer's `useEffect` on every mount; only the first caller within the
  TTL hits the network.
- `invalidate()` — forces the next `ensure()` to refetch, but keeps
  serving the current `data` until it resolves. Call after a mutation.
- `clear()` — drops `data` to `null` immediately. Used on sign-out only —
  `invalidate()` would still show the previous customer's cached data for
  a frame.
- `set(data)` — writes a known-fresh value directly, e.g. a mutation's own
  response, without a round trip.

One store file per domain in `src/stores/`: `profile-store.ts`,
`catalogue-store.ts` (`getServices` / `getSubCategories` — two resources,
not one; they're fetched independently and have different shapes),
`bookings-store.ts`, `wallet-store.ts`, `notifications-store.ts`.

**Parameterised fetches over a closed set of values** (bookings' four
tabs, wallet's four filters, notifications' five filters) get one
`createResource` instance per value in a `Record`, not a generic
keyed-cache abstraction — selected via a small wrapper hook that calls
every instance unconditionally (consistent hook order) and picks the
right one by plain object lookup afterward. See `useBookingsResource` in
`bookings-store.ts` for the shape to copy.

### 10.3 The one correctness trap

A resource store is a module-level singleton — it survives sign-out in
memory. `src/stores/reset-all.ts`'s `resetAllCaches()` calls `clear()` on
every resource and is wired into `useSession`'s `signOut()`. **Any new
store must add itself to that list**, or a different customer signing in
on the same browser sees the previous customer's cached data.

### 10.4 What is deliberately not cached

Referral programme and Support (FAQs/tickets) each have exactly one fetch
call site — the "N places fetching the same thing" problem this exists
for does not apply to them, and nobody has reported either screen
reloading slowly. Caching them anyway would be speculative. The four
original Context providers (`session.tsx`, `cart.tsx`,
`selected-address.tsx`, `area.tsx`) were also left alone — they already
persist to `localStorage` and update synchronously, so they were never
the thing reloading slowly.

### 10.5 Pro

Pro's version of the problem was smaller — almost every fetch in the app
has exactly one call site; only profile, service areas, day-stats, golden
rules/penalty structure, and payout balance were genuine duplicates.
`apps/pro/src/stores/` follows the same `create-resource.ts` pattern as
consumer, plus two things consumer never needed:

**A second primitive, `create-keyed-resource.ts`.** `getProJob(proId,
jobId)` is called from 5 places as a pro moves through one job's accept →
quote → work → complete flow, but `jobId` is an open, unbounded set —
unlike every closed-set case elsewhere in either app (booking tabs,
wallet filters, job tabs, earnings periods, notification filters), a
hardcoded `Record` doesn't fit. `createKeyedResource` has three ways to
clear, not one: `invalidate(key)` (keep that key's data, mark it stale),
`clear(key)` (drop one key now — after a mutation on it), `clearAll()`
(sign-out only). A single `clear()` didn't survive contact with the
actual call sites once there were 9 different job-mutating functions to
wire up.

**Two must-not-cache polls, found by reading each screen's own comments
rather than trusting the migration pattern to apply uniformly:**
`getApprovalState` (pre-approval onboarding status) and
`jobs/[id]/quote/status/page.tsx`'s `getProJob` polling loop (a
quotation decision arriving from another app). Both stay plain, uncached
fetches — a 5-minute TTL would make either poll effectively dead for most
of its wait.

**A real bug, caught before it shipped, not after:** `jobs/[id]/page.tsx`
and `jobs/[id]/work/page.tsx` both write a mutation's response straight
into the job cache with `set(next)`, then call `invalidateJobsCaches(jobId)`
to refresh the tab lists it affects. In that order, the invalidate call's
sweep clears that *same* job's keyed entry, wiping out the `set()` one
line earlier — a pro starting a job would see its detail page go blank
right after the action succeeded. Fixed by invalidating first, then
setting. Worth remembering for any future store: when a mutation
updates one resource directly and invalidates a broader sweep that
includes it, order the sweep first.

### 10.6 Merchant

Merchant is the smallest of the three apps (9 routes) and needed no new
primitive at all — every parameterised fetch in it is either a closed set
(none, as it turns out) or doesn't need caching in the first place.

**The real duplicate was a shared component, not N independent call
sites.** `components/request-list.tsx` backs all 4 queue screens
(requests/preparing/ready/completed) with the exact same query
(`getMaterialRequests({pageSize: 100})`, filtered client-side per screen)
— one line of code, four independent fetches every time a merchant
switched tabs. `useAllRequestsResource` fixed that; the per-screen
filtering became a `useMemo` over the shared cache instead of a copy
made at fetch time.

**A cache that's an improvement over the status quo, not a risk — the
opposite lesson from pro's polls.** `components/app-shell.tsx`'s nav
badge refetched `getMerchantDashboard()` on *every route change*
(`useEffect(..., [pathname])`), on purpose, so that answering a request
on one screen was reflected in the rail immediately. Unlike pro's
`getApprovalState` or quote-status poll — where an *external* system
changes the answer between checks, so caching would show stale truth —
dashboard counts here only ever change via this app's own 5 mutations.
Caching with invalidation wired at those 5 points is strictly better:
instant on every route where nothing relevant could have changed, still
correct the moment something that matters actually happens. Confirm
which kind of "keeps refetching" problem is in front of you before
copying either lesson.

**No keyed resource for `getMaterialRequest(id)`, even though the id
space is unbounded like pro's `getProJob`.** Pro needed one because a
pro revisits the *same* job across 5 different routes in one flow.
Merchant's request detail has no sub-routes — one page, fetched once per
visit, no multi-site dedup and no revisit-the-same-id pattern worth
caching. Left as a plain `useState` fetch; only the shared list and
dashboard counts (above) needed the cache, and its 5 mutation handlers
invalidate those without touching the detail page's own state at all —
which also means there's no `set()`-then-`invalidate()` ordering trap to
worry about here, unlike pro's §10.5: nothing in this file writes to a
resource that a sweep could also clear.

**A real, pre-existing bug found and deliberately left unfixed.** This
app has no working sign-out. "Sign out" in `app-shell.tsx` is a plain
`<Link href="/login">` — it never clears the session token
`verifyMerchantOtp` stores. Grepped the whole app for
`signOut`/`logout`/`removeItem`: nothing exists to wire a cache-reset
into. `resetAllCaches()` was still written, for parity with consumer's
and pro's, but it currently has no caller — fixing the missing session
layer is a real task, just not this one. Don't assume a future pass
already covered it because the function exists.

### 10.7 Admin

Admin is a different shape of problem from all three siblings: 13 routes,
several 1,300–3,400 lines with 5–7 Radix `Tabs` panels bundled into one
file (`pros/page.tsx` alone is 3,432 lines), and `Tabs` unmounts inactive
panels by default (`packages/ui/src/primitives/tabs.tsx`, no
`forceMount`) — so switching tabs genuinely remounts and refetches every
time. That made this mostly a **revisit-speed** migration (one place,
revisited repeatedly), not a dedup one — the opposite emphasis from
consumer's "N places fetch the same thing simultaneously." Surveyed and
migrated in 6 phases (`ZUSTAND-MIGRATION-PLAN-ADMIN.md` has the full
phase-by-phase record); only the highlights below.

**The dominant trap here, absent from the other three apps: queries that
look like duplicates by name but aren't.** `getPros` has 9 call sites
across the app with at least 6 genuinely different `{approvalStatus,
pageSize}`/filter combinations — merging any of them would silently
change what each screen shows. Same story for `getBookings` (4+ distinct
shapes), `getQuotations`, and `getTransactions`. Each kept its own
resource, or stayed uncached entirely when the query was fully dynamic
(live search, pagination, filters changing on every interaction — same
reasoning as consumer's "don't cache what changes every keystroke").
**The real dedup wins were narrower and easy to miss**: `getSubAdmins`
(3 call sites, 2 different files), `getCategories`/`getSubCategories`/
`getServices` (no-arg form), `getPayouts` — all byte-identical arguments
across genuinely separate files. One cross-file duplicate wasn't caught
until the phase after the one it belonged to: `payments/page.tsx`'s
`RevenueTab` and `reports/page.tsx`'s `RevenueReport` both called the
same no-arg `getRevenueSeries()` — found by reading the later file
directly, not by re-running the earlier survey. Worth re-checking a
"done" phase's queries against a later phase's screens before assuming
the dedup pass was complete.

**`getPro(id)` got the keyed-resource treatment** — same primitive as
pro app's `getProJob` (§10.5), copied in rather than shared, for the same
reason: an unbounded id, called from 4 structurally different places
(`ApprovalsTab`/`DocumentsTab` bulk-fetch via `Promise.all(ids.map(...))`,
`WalletDetailPanel`/`ProDetailPanel` single-fetch), and the same pro can
legitimately be opened from more than one of those in a session.

**A real, time-dependent caching correctness trap, caught before
shipping.** `NeedsAttentionTab`'s "stuck booking" filter depends on
`Date.now()`, not just the fetched page — caching the already-filtered
result would have under-reported newly-stalled bookings for up to 5
minutes after every fetch. Fixed by caching the raw page and recomputing
the time-dependent filter in a `useMemo` on every render instead of
inside the resource's fetcher. Worth checking for on any resource whose
derived value depends on wall-clock time, not just on its own data.

**Far more pre-existing fake mutations than any other app — a dozen+
instances, confirmed by reading each handler directly rather than
trusting a caller-list grep.** Block/unblock and wallet-balance
adjustment on pros; commission-rate edits; coupon and banner
create/edit/reorder; refund approve/reject; support-ticket status
change/reply/assignment — all of these only update local component state
and toast a success message, with zero matching mutation function ever
called. None of them needed cache invalidation as a result (nothing
persists for a refetch to disagree with), which is itself a tell: a
resource with a "confirmed real" mutation in the plan's own survey still
needs its actual handler read before wiring invalidation, because the
survey's grep for the mutation *function's existence* doesn't prove it's
*called*. All but two were fixed in follow-up passes once the migration
shipped, checking each against `@cfc/mocks` first: the dashboard's
`ApprovalQueue` quick-decide buttons (the most consequential instance —
an operator using the screen's own time-saving shortcut could believe a
quote was approved or rejected while its real 15-minute window kept
running on `/quotations`) now call `decideQuotation` for real; pros'
block/unblock and wallet adjustment now call `blockPro`/`unblockPro`/
`adjustProWallet`; commission-rate edits call `updateCommissionRule`,
debounced per row since the input has no separate save step; coupon and
banner create/edit/toggle/reorder call `createCoupon`/`updateCoupon`/
`toggleCoupon`/`createBanner`/`updateBanner`; support-ticket status,
reply, and assignment call `updateTicket`/`replyToAdminTicket`. Every
one of these had a real, already-built backend endpoint sitting unused —
genuine wiring gaps, not missing features. Each fix uses the server's
returned authoritative state (not a client-side guess) to update local
or cached state, the same discipline this migration already used for
every `set()` call elsewhere.

**Two fake mutations were left unfixed, on purpose**: `RefundsTab.decide()`
and `PushNotificationsTab.handleSend()` have no matching backend
endpoint anywhere in `@cfc/mocks` — fixing either for real would mean
guessing at a URL shape rather than wiring up something already built,
a materially riskier change than the rest. Flagged rather than silently
invented; left for whoever confirms the real endpoint shape with the
backend.

**One dashboard composite resource**, not five separate ones:
`(app)/page.tsx`'s main dashboard combines `getDashboardKpis`,
`getJobFeed(6)`, and three further fixed-shape queries (each its own
distinct shape from the equivalent query on `/quotations`, `/bookings`,
`/pros`) into a single resource returning the page's own already-derived
`{kpis, feed, queue, stalled, pendingPros}` shape — deliberately not
invalidated from any of those other screens' mutation handlers, since
this is a summary snapshot with links to the real queues, not an action
queue itself; up to 5 minutes of staleness here is the same tradeoff
§10.1's reports accepted.

**`resetAllCaches()` cleared almost nothing** — only the sub-admin
roster and the keyed pro-detail cache, both real per-account data (names,
roles, active status; KYC documents) with a narrower RBAC boundary than
the UI itself gates on. Every other resource in this app — catalogue,
payouts, pricing/commission rules, coupons/banners, platform settings,
pros/bookings/merchants lists, the dashboard snapshot, the 10 analytics
reports — is platform-wide reference or operational data, identical for
every admin regardless of who's signed in, so sign-out leaves it cached.
This is a different split from consumer/pro (where almost everything is
"my own data" and gets cleared) and from merchant (which has no working
sign-out at all) — admin's RBAC model, where most data is visible to
every admin who can reach a section rather than scoped to one admin's
identity, is what makes the split land here.
