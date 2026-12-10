import { getProNotifications, getUnreadNotificationCount, type ProNotificationFilter } from "@cfc/mocks";
import { currentProId } from "@/lib/pro-session";
import { createResource } from "./create-resource";

/**
 * Notifications — one resource per filter (confirmed 6 values:
 * `ProNotificationFilter = "all" | ProNotificationKind`, and
 * `PRO_NOTIFICATION_KINDS` in `@cfc/types` names the other 5, rather than
 * assumed). Plus the shell's unread-count badge
 * (`components/pro-shell.tsx`), which was fetched once in the persistent
 * layout and never synced with this page before — marking something read
 * here left the bell dot showing stale until a full reload. See
 * `ZUSTAND-MIGRATION-PLAN-PRO.md` Phase 5.
 */
const BY_FILTER: Record<ProNotificationFilter, ReturnType<typeof createResource<Awaited<ReturnType<typeof getProNotifications>>>>> = {
  all: createResource(() => getProNotifications(currentProId(), "all")),
  job: createResource(() => getProNotifications(currentProId(), "job")),
  payout: createResource(() => getProNotifications(currentProId(), "payout")),
  quotation: createResource(() => getProNotifications(currentProId(), "quotation")),
  announcement: createResource(() => getProNotifications(currentProId(), "announcement")),
  warning: createResource(() => getProNotifications(currentProId(), "warning")),
};

/** Same unconditional-hook-order rule as every other per-filter resource in this app. */
export function useProNotificationsResource(filter: ProNotificationFilter) {
  const all = BY_FILTER.all();
  const job = BY_FILTER.job();
  const payout = BY_FILTER.payout();
  const quotation = BY_FILTER.quotation();
  const announcement = BY_FILTER.announcement();
  const warning = BY_FILTER.warning();
  return { all, job, payout, quotation, announcement, warning }[filter];
}

export const useUnreadCountResource = createResource(getUnreadNotificationCount);

/**
 * Call after `markProNotificationRead` / `markAllProNotificationsRead`.
 * One notification can appear under "all" and under its own kind at
 * once, so every filter drops together, not just the one being viewed —
 * and the shell's bell count has to follow, or it keeps showing a number
 * that's already wrong.
 */
export function invalidateNotificationsCaches(): void {
  for (const filter of Object.keys(BY_FILTER) as ProNotificationFilter[]) {
    BY_FILTER[filter].getState().clear();
  }
  useUnreadCountResource.getState().clear();
}
