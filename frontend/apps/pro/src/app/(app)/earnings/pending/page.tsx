"use client";

import * as React from "react";
import Link from "next/link";
import { IoArrowBackOutline, IoCheckmarkCircleOutline, IoTimeOutline, IoWarningOutline } from "react-icons/io5";
import { getPendingSettlements, type PendingSettlement } from "@cfc/mocks";
import { SETTLEMENT_DAYS } from "@cfc/types";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  cn,
  formatCurrency,
} from "@cfc/ui";
import { currentProId } from "@/lib/pro-session";

/**
 * Pro 25 — pending payments.
 *
 * "Jobs completed but payment pending. Status tracking."
 *
 * The screen exists to answer one question and it should answer it in the first
 * line: **do I wait, or do I raise a ticket?** A pro who has finished five jobs
 * and been paid for two needs to know whether that is the system working
 * normally or something going wrong.
 *
 * ## This is not a timer
 *
 * Settlement used to auto-credit the wallet on a 48-hour clock, so "clears in
 * 9 hours" was a countdown something was actually doing. It is now CFC
 * releasing money by hand: a job is due within `SETTLEMENT_DAYS`, but nothing
 * credits it when that date arrives. So every row says "due by" rather than
 * counting down to it — a countdown implies an automatic process that does
 * not exist, and a pro who believed one would be wrong to.
 *
 * ## Overdue is treated as a real state
 *
 * A settlement past the quoted window is not a rounding error — it is CFC
 * failing its own stated commitment, and the pro is owed money. It is
 * coloured `critical`, sorted to the top, and given the support route
 * directly. Burying it in a list ordered by date would hide exactly the row
 * that needs acting on.
 */

export default function ProPendingPage() {
  const proId = React.useMemo(() => currentProId(), []);
  const [rows, setRows] = React.useState<PendingSettlement[] | null>(null);
  const [failed, setFailed] = React.useState(false);

  const load = React.useCallback(() => {
    setFailed(false);
    setRows(null);
    let cancelled = false;
    void getPendingSettlements(proId)
      .then((r) => {
        if (!cancelled) setRows(r);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [proId]);

  React.useEffect(() => load(), [load]);

  // Overdue first, then whatever is due soonest. A pro scanning this list is
  // looking for a problem, so the problems go at the top.
  const sorted = React.useMemo(
    () =>
      rows === null
        ? null
        : [...rows].sort((a, b) => {
            if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
            return Date.parse(a.dueAt) - Date.parse(b.dueAt);
          }),
    [rows],
  );

  const total = (sorted ?? []).reduce((t, r) => t + r.earning.netPaise, 0);
  const overdue = (sorted ?? []).filter((r) => r.overdue);

  return (
    <div className="mx-auto max-w-detail px-4 py-4 md:px-6 md:py-6">
      <Link
        href="/earnings"
        className="inline-flex items-center gap-1 text-small font-medium text-ink-muted hover:text-ink"
      >
        <IoArrowBackOutline className="size-4" aria-hidden="true" />
        Earnings
      </Link>

      <h1 className="mt-3 text-title font-semibold text-ink">
        Pending payments
      </h1>
      <p className="mt-1 text-small text-ink-muted">
        CFC settles earnings from a completed job within {SETTLEMENT_DAYS}{" "}
        days — it is released to your wallet by the office, so the exact
        moment varies. Anything not yet released is here.
      </p>

      {failed ? (
        <div className="mt-4 rounded-card border border-border bg-surface">
          <ErrorState
            title="Could not load pending payments"
            description="Check your connection and try again."
            action={{ label: "Try again", onClick: load }}
          />
        </div>
      ) : sorted === null ? (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-block-xs w-full rounded-card" />
          <Skeleton className="h-block-xs w-full rounded-card" />
        </div>
      ) : sorted.length === 0 ? (
        <div className="mt-4 rounded-card border border-border bg-surface">
          <EmptyState
            icon={<IoCheckmarkCircleOutline />}
            title="Nothing pending"
            description="Every job you have completed has been settled. Anything you finish today appears here until CFC releases it."
          />
        </div>
      ) : (
        <>
          {/* The total, so a pro knows what is owed without adding up rows. */}
          <section className="mt-4 rounded-card bg-structure p-5">
            <p className="text-small text-on-structure-muted">
              Owed to you, not yet released
            </p>
            <p className="mt-1 tabular text-display font-semibold text-on-structure">
              {formatCurrency(total)}
            </p>
            <p className="mt-1 text-caption text-on-structure-faint">
              across {sorted.length} completed job
              {sorted.length === 1 ? "" : "s"}
            </p>
          </section>

          {/* Overdue is CFC's failure, not the pro's, and it gets the support
              route rather than a warning to be scrolled past. */}
          {overdue.length > 0 && (
            <section className="mt-4 rounded-card border border-critical-line bg-critical-subtle p-4">
              <p className="flex items-start gap-2 text-small font-semibold text-critical-ink">
                <IoWarningOutline
                  className="mt-px size-4 shrink-0"
                  aria-hidden="true"
                />
                {overdue.length === 1
                  ? `1 payment is past the ${SETTLEMENT_DAYS}-day window`
                  : `${overdue.length} payments are past the ${SETTLEMENT_DAYS}-day window`}
              </p>
              <p className="mt-1 text-caption text-critical-ink">
                This should have been settled by now. Contact support with the
                job date and amount and they can trace it.
              </p>
              <Button variant="secondary" className="mt-3" asChild>
                <Link href="/support">Contact support</Link>
              </Button>
            </section>
          )}

          <ul className="mt-4 space-y-3">
            {sorted.map((row) => (
              <li key={row.earning.bookingId}>
                <PendingRow row={row} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function PendingRow({ row }: { row: PendingSettlement }) {
  return (
    <article
      className={cn(
        "rounded-card border bg-surface p-4",
        row.overdue ? "border-critical-line" : "border-border",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-small font-medium text-ink">
            {new Date(row.earning.completedAt).toLocaleDateString("en-IN", {
              weekday: "short",
              day: "numeric",
              month: "short",
            })}
            {", "}
            {new Date(row.earning.completedAt).toLocaleTimeString("en-IN", {
              hour: "numeric",
              minute: "2-digit",
            })}
          </p>
          <p className="mt-px truncate text-caption text-ink-muted">
            {row.earning.bookingId}
          </p>
        </div>
        <p className="shrink-0 tabular text-body font-semibold text-ink">
          {formatCurrency(row.earning.netPaise)}
        </p>
      </div>

      {/* "Due by", never a countdown — nothing credits this automatically
          when the date arrives. See the file header. */}
      <div className="mt-3 flex items-center gap-2 border-t border-border pt-3">
        {row.overdue ? (
          <Badge tone="critical">Overdue — was due {formatDate(row.dueAt)}</Badge>
        ) : (
          <Badge tone="clock">
            <IoTimeOutline className="size-3" aria-hidden="true" />
            Due by {formatDate(row.dueAt)}
          </Badge>
        )}
      </div>
    </article>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}
