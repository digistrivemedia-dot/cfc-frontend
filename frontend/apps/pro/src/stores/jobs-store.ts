import * as React from "react";
import { getProActiveJobs, getProJob, getProJobCounts, getProJobs, getUnclaimedJobs } from "@cfc/mocks";
import type { ProJobTab } from "@cfc/types";
import { currentProId } from "@/lib/pro-session";
import { createResource } from "./create-resource";
import { createKeyedResource, useKeyedEntry } from "./create-keyed-resource";

/**
 * The jobs domain — a pro's single biggest, most-visited screen, and the
 * one with the most ways to go stale: 9 different mutating functions
 * (claim, start, quote, revise, withdraw, upload media, start quoted work,
 * add extra charge, complete) all change what's cached here. See
 * `ZUSTAND-MIGRATION-PLAN-PRO.md` Phase 3 for the full invalidation map —
 * every one of those call sites imports `invalidateJobsCaches` from this
 * file.
 */

const JOBS_BY_TAB: Record<ProJobTab, ReturnType<typeof createResource<Awaited<ReturnType<typeof getProJobs>>>>> = {
  active: createResource(() => getProJobs(currentProId(), "active")),
  upcoming: createResource(() => getProJobs(currentProId(), "upcoming")),
  // Its own fetcher, not `getProJobs(proId, "unclaimed")` — unclaimed work
  // belongs to nobody, so the server decides eligibility on a separate
  // endpoint rather than this pro's own booking list.
  unclaimed: createResource(() => getUnclaimedJobs()),
  completed: createResource(() => getProJobs(currentProId(), "completed")),
  cancelled: createResource(() => getProJobs(currentProId(), "cancelled")),
};

/** Same unconditional-hook-order rule as consumer's `useBookingsResource`. */
export function useJobsListResource(tab: ProJobTab) {
  const active = JOBS_BY_TAB.active();
  const upcoming = JOBS_BY_TAB.upcoming();
  const unclaimed = JOBS_BY_TAB.unclaimed();
  const completed = JOBS_BY_TAB.completed();
  const cancelled = JOBS_BY_TAB.cancelled();
  return { active, upcoming, unclaimed, completed, cancelled }[tab];
}

export const useJobCountsResource = createResource(() => getProJobCounts(currentProId()));

/** The dashboard's short "what's next" list — a different shape than any one tab, so its own resource. */
export const useActiveJobsResource = createResource(() => getProActiveJobs(currentProId()));

const jobStore = createKeyedResource((jobId: string) => getProJob(currentProId(), jobId));

/** One job, by id — the 5 call sites a pro moves through across a single job's accept → quote → work → complete flow. */
export function useJobResource(jobId: string) {
  const entry = useKeyedEntry(jobStore, jobId);
  const ensure = React.useCallback(() => jobStore.getState().ensure(jobId), [jobId]);
  const invalidate = React.useCallback(() => jobStore.getState().invalidate(jobId), [jobId]);
  const clear = React.useCallback(() => jobStore.getState().clear(jobId), [jobId]);
  const set = React.useCallback(
    (data: Awaited<ReturnType<typeof getProJob>>) => jobStore.getState().set(jobId, data),
    [jobId],
  );
  return { data: entry.data, status: entry.status, ensure, invalidate, clear, set };
}

/**
 * Call after any job mutation. Clears (not just invalidates) every tab's
 * list, the counts, the dashboard's active-jobs list, and — when the
 * mutation names the job — that one job's own cache. Clearing rather than
 * invalidating: a pro who just accepted or completed a job should never
 * see it still sitting in its old tab for even one stale frame.
 *
 * Deliberately clears every tab rather than figuring out which one the
 * job moved to or from — a job's tab depends on its status, which this
 * file has no business recomputing; re-deriving that logic here would be
 * the exact kind of duplicated business rule `getProJobs` already owns
 * server-side (see its own tab-status mapping). Five cheap refetches cost
 * far less than getting that mapping wrong.
 */
export function invalidateJobsCaches(jobId?: string): void {
  for (const tab of Object.keys(JOBS_BY_TAB) as ProJobTab[]) {
    JOBS_BY_TAB[tab].getState().clear();
  }
  useJobCountsResource.getState().clear();
  useActiveJobsResource.getState().clear();
  if (jobId !== undefined) jobStore.getState().clear(jobId);
}

/** Every per-job entry, and every tab/counts/active-jobs resource. Sign-out only. */
export function clearAllJobsCaches(): void {
  for (const tab of Object.keys(JOBS_BY_TAB) as ProJobTab[]) {
    JOBS_BY_TAB[tab].getState().clear();
  }
  useJobCountsResource.getState().clear();
  useActiveJobsResource.getState().clear();
  jobStore.getState().clearAll();
}
