import { create } from "zustand";

type Status = "idle" | "loading" | "loaded" | "error";

interface Entry<T> {
  data: T | null;
  status: Status;
  fetchedAt: number | null;
}

interface KeyedResourceState<T> {
  entries: Record<string, Entry<T>>;
  /** Same cache semantics as `createResource`, per key. */
  ensure: (key: string) => Promise<void>;
  /** Marks one key stale — keeps serving its current data until the next `ensure()` resolves. */
  invalidate: (key: string) => void;
  /** Drops one key's data to `null` immediately. Use after a mutation on that one job. */
  clear: (key: string) => void;
  /** Drops every key. Use on sign-out only — see `invalidate`/`clear` for the single-key versions a mutation should use instead. */
  clearAll: () => void;
  /** Writes a known-fresh value for one key directly, e.g. a mutation's own response. */
  set: (key: string, data: T) => void;
}

const EMPTY_ENTRY: Entry<never> = { data: null, status: "idle", fetchedAt: null };

/**
 * Like `createResource`, but keyed by an open, unbounded set of values —
 * built for `getProJob(proId, jobId)`, where `jobId` is not a closed set
 * the way booking tabs or wallet filters are. See
 * `ZUSTAND-MIGRATION-PLAN-PRO.md` §1.1 and §3 for why this exists and why
 * it's a second primitive rather than forcing `createResource`'s `Record`
 * pattern onto an unbounded key space.
 */
export function createKeyedResource<T>(fetcher: (key: string) => Promise<T>, ttlMs = 5 * 60_000) {
  return create<KeyedResourceState<T>>((set, get) => ({
    entries: {},
    ensure: async (key) => {
      const entry = get().entries[key] ?? EMPTY_ENTRY;
      const fresh = entry.fetchedAt !== null && Date.now() - entry.fetchedAt < ttlMs;
      if (entry.status === "loading" || (entry.status === "loaded" && fresh)) return;
      set((s) => ({ entries: { ...s.entries, [key]: { ...entry, status: "loading" } } }));
      try {
        const data = await fetcher(key);
        set((s) => ({ entries: { ...s.entries, [key]: { data, status: "loaded", fetchedAt: Date.now() } } }));
      } catch {
        set((s) => ({
          entries: { ...s.entries, [key]: { ...(s.entries[key] ?? EMPTY_ENTRY), status: "error" } },
        }));
      }
    },
    invalidate: (key) =>
      set((s) => {
        const entry = s.entries[key];
        if (entry === undefined) return s;
        return { entries: { ...s.entries, [key]: { ...entry, fetchedAt: null } } };
      }),
    clear: (key) =>
      set((s) => ({ entries: { ...s.entries, [key]: { data: null, status: "idle", fetchedAt: null } } })),
    clearAll: () => set({ entries: {} }),
    set: (key, data) =>
      set((s) => ({ entries: { ...s.entries, [key]: { data, status: "loaded", fetchedAt: Date.now() } } })),
  }));
}

/** Reads one key's entry out of a keyed resource's store, defaulting to the empty entry. */
export function useKeyedEntry<T>(
  resource: ReturnType<typeof createKeyedResource<T>>,
  key: string,
): Entry<T> {
  return resource((s) => s.entries[key] as Entry<T> | undefined) ?? (EMPTY_ENTRY as Entry<T>);
}
