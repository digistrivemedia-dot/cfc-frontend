"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BellOff, CalendarCheck, FileText, Tag } from "lucide-react";
import { IoCheckmarkDoneOutline, IoTimeOutline } from "react-icons/io5";
import { markAllNotificationsRead, markNotificationRead } from "@cfc/mocks";
import type { NotificationFilter } from "@cfc/mocks";
import type { AppNotification } from "@cfc/types";
import {
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  cn,
  formatSchedule,
} from "@cfc/ui";
import { RequireAccount } from "@/components/require-account";
import { ScreenHeader } from "@/components/screen-header";
import {
  invalidateNotificationsCaches,
  useNotificationsResource,
} from "@/stores/notifications-store";

/**
 * Customer 39 — Notifications.
 *
 * Inventory: "All alerts — bookings, offers, quotations, reminders."
 *
 * Those four are the filter tabs and the icons, from one `kind` field, so a
 * category cannot exist in the tab strip and not in the data.
 *
 * Every row navigates. A notification that opens nothing tells a customer
 * something happened and then leaves them to go and find it — which is worse
 * than not telling them.
 */

const FILTERS: { id: NotificationFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "booking", label: "Bookings" },
  { id: "quotation", label: "Quotations" },
  { id: "offer", label: "Offers" },
  { id: "reminder", label: "Reminders" },
];

const KIND_META: Record<
  AppNotification["kind"],
  { icon: React.ComponentType<{ className?: string }>; tint: string }
> = {
  booking: { icon: CalendarCheck, tint: "bg-action-subtle text-action" },
  // A quotation is the one that needs a decision, so it is the only kind that
  // spends colour.
  quotation: { icon: FileText, tint: "bg-clock-subtle text-clock-ink" },
  // ORANGE on offers, and only on offers. A promotion is the one kind here
  // that is trying to persuade rather than inform, and in neutral grey it read
  // as the least important row in a list it is meant to lead.
  offer: { icon: Tag, tint: "bg-promo-subtle text-promo" },
  reminder: { icon: IoTimeOutline, tint: "bg-neutral-subtle text-ink-muted" },
};

function NotificationsInner() {
  const router = useRouter();
  const params = useSearchParams();
  const filter = (params.get("kind") as NotificationFilter | null) ?? "all";

  const { data: rows, status, ensure } = useNotificationsResource(filter);
  const [busy, setBusy] = React.useState(false);
  const error = status === "error";

  React.useEffect(() => { void ensure(); }, [ensure]);

  const unread = rows?.filter((n) => !n.read).length ?? 0;

  const open = (n: AppNotification) => {
    // Marked read on the way out, not on render: a customer who scrolls past
    // something has not dealt with it.
    if (!n.read) {
      void markNotificationRead(n.id).then(invalidateNotificationsCaches);
    }
    if (n.href !== null) router.push(n.href);
  };

  const markAll = () => {
    setBusy(true);
    markAllNotificationsRead()
      .then(() => {
        invalidateNotificationsCaches();
        void ensure();
      })
      .finally(() => setBusy(false));
  };

  if (error) {
    return (
      <div className="mx-auto max-w-screen-md px-4 py-12 md:px-6">
        <ErrorState
          title="We could not load your notifications"
          action={{ label: "Try again", onClick: () => void ensure() }}
        />
      </div>
    );
  }

  return (
    <div className="bg-canvas min-h-screen px-4 pb-20 pt-6 md:px-6">
      <div className="mx-auto max-w-screen-md">
      {/* Reached only from Profile on mobile — see wallet/page.tsx. The
          "mark all read" action rides along as the header's trailing icon
          there, same as Services' filter icon does. */}
      <div className="cfc-md:hidden">
        <ScreenHeader
          title="Notifications"
          backHref="/profile"
          {...(unread > 0
            ? { actionIcon: IoCheckmarkDoneOutline, actionLabel: "Mark all read", onAction: markAll }
            : {})}
        />
      </div>
      <div className="hidden flex-wrap items-center justify-between gap-2 cfc-md:flex">
        <h1 className="text-title font-bold text-ink">Notifications</h1>
        {unread > 0 && (
          <Button
            variant="ghost"
            size="sm"
            loading={busy}
            onClick={markAll}
          >
            Mark all read
          </Button>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Filter notifications"
        className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none md:mx-0 md:px-0"
      >
        {FILTERS.map((f) => {
          const active = f.id === filter;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() =>
                router.push(
                  f.id === "all" ? "/notifications" : `/notifications?kind=${f.id}`,
                )
              }
              className={cn(
                "flex h-touch shrink-0 items-center rounded-pill border px-3 text-small",
                "transition-colors duration-fast",
                active
                  ? "border-action bg-action text-on-action"
                  : "border-border bg-surface text-ink hover:border-action-line hover:bg-action-subtle",
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {rows === null ? (
        <div className="mt-3 space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-block-xs rounded-card" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="mt-3 rounded-card bg-surface shadow-sm">
          <EmptyState
            icon={<BellOff />}
            title={
              filter === "all"
                ? "Nothing here yet"
                : "Nothing in this category"
            }
            description={
              filter === "all"
                ? "Updates about your bookings and offers will appear here."
                : "Try another category."
            }
          />
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((n) => (
            <li key={n.id}>
              <NotificationRow notification={n} onOpen={() => open(n)} />
            </li>
          ))}
        </ul>
      )}
      </div>
    </div>
  );
}

/**
 * One notification.
 *
 * Unread carries a tinted background and a dot rather than bold text: bold on
 * a two-line body is heavy, and the dot survives being scanned at speed.
 */
function NotificationRow({
  notification,
  onOpen,
}: {
  notification: AppNotification;
  onOpen: () => void;
}) {
  const meta = KIND_META[notification.kind];
  const Icon = meta.icon;
  const interactive = notification.href !== null;

  const body = (
    <>
      <span
        className={cn(
          "flex size-tile shrink-0 items-center justify-center rounded-control",
          meta.tint,
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span
            className={cn(
              "min-w-0 flex-1 text-small",
              notification.read ? "text-ink" : "font-semibold text-ink",
            )}
          >
            {notification.title}
          </span>
          {!notification.read && (
            <span
              className="mt-1 size-2 shrink-0 rounded-full bg-action"
              aria-label="Unread"
            />
          )}
        </span>
        <span className="mt-px block text-caption text-ink-muted">
          {notification.body}
        </span>
        <span className="tabular mt-1 block text-caption text-ink-faint">
          {formatSchedule(notification.at)}
        </span>
      </span>
    </>
  );

  const classes = cn(
    "flex w-full items-start gap-3 rounded-card border p-4 text-left",
    "transition-colors duration-fast",
    notification.read
      ? "border-border bg-surface"
      : "border-action-line bg-action-subtle",
    interactive && "hover:border-action-line",
  );

  if (!interactive) {
    return <div className={classes}>{body}</div>;
  }

  return (
    <Link href={notification.href ?? "#"} className={classes} onClick={onOpen}>
      {body}
    </Link>
  );
}

function NotificationsPageInner() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-screen-md px-4 py-6 md:px-6">
          <Skeleton className="h-block-md rounded-card" />
        </div>
      }
    >
      <NotificationsInner />
    </Suspense>
  );
}

/**
 * Everything on this screen is the signed-in customer's own. A visitor without
 * an account is offered one rather than being shown somebody else's.
 */
export default function NotificationsPage() {
  return (
    <RequireAccount
      title="Sign in to see your notifications"
      description="Booking updates, quotations and reminders arrive here once you have an account."
    >
      <NotificationsPageInner />
    </RequireAccount>
  );
}
