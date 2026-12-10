import { create } from "zustand";

type Status = "idle" | "loading" | "loaded" | "error";

interface ResourceState<T> {
  data: T | null;
  status: Status;
  fetchedAt: number | null;
  /**
   * Fetches if never loaded, errored, or stale past `ttlMs`. No-ops
   * otherwise — this is the cache. Safe to call from every consumer's
   * `useEffect` on every mount; only the first caller within the TTL
   * actually hits the network.
   */
  ensure: () => Promise<void>;
  /** Forces the next `ensure()` to refetch, but keeps serving the current `data` until it resolves. Call after any mutation that changes this data. */
  invalidate: () => void;
  /** Drops `data` back to `null` immediately, not just marked stale. Use on sign-out — a different pro must never see the previous one's cached data. */
  clear: () => void;
  /** Writes a known-fresh value directly — e.g. a mutation's own response — without a round trip. */
  set: (data: T) => void;
}

/**
 * One cached server-data resource, backed by a Zustand store.
 *
 * Same file as consumer's `apps/consumer/src/stores/create-resource.ts` —
 * duplicated rather than shared, since apps never import each other
 * (`ARCHITECTURE.md` §1) and this is ~35 lines of app-agnostic logic, not
 * worth a cross-app dependency. See `ZUSTAND-MIGRATION-PLAN-PRO.md` at the
 * repo root for why this exists and the rule about clearing every resource
 * on sign-out.
 */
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
