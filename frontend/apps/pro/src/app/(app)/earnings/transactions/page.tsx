"use client";

import * as React from "react";
import Link from "next/link";
import { IoArrowBackOutline, IoReceiptOutline } from "react-icons/io5";
import { getProEarnings } from "@cfc/mocks";
import type { ProEarning } from "@cfc/types";
import {
  DataTable,
  EmptyState,
  formatCurrency,
  type Column,
} from "@cfc/ui";
import { currentProId } from "@/lib/pro-session";

/**
 * Pro 23 — transaction history.
 *
 * Per-job breakdown: job value, GST, platform fee, and what the pro kept.
 * The client reversed the earlier call to hide the breakdown — a pro seeing
 * only the net figure had no way to check it against what the admin app
 * shows, which read as CFC hiding something rather than as simplicity.
 */

export default function ProTransactionsPage() {
  const proId = React.useMemo(() => currentProId(), []);
  const [rows, setRows] = React.useState<ProEarning[] | null>(null);
  const [failed, setFailed] = React.useState(false);

  const load = React.useCallback(() => {
    setFailed(false);
    setRows(null);
    let cancelled = false;
    void getProEarnings(proId)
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

  const columns = React.useMemo<Column<ProEarning>[]>(
    () => [
      {
        id: "job",
        header: "Job",
        cell: (row) => (
          <span className="block min-w-0">
            <span className="block truncate text-ink">
              {formatDay(row.completedAt)}
            </span>
            <span className="block truncate text-caption text-ink-muted">
              {row.bookingId}
            </span>
          </span>
        ),
      },
      {
        id: "gross",
        header: "Job value",
        align: "right",
        tabular: true,
        cell: (row) => (
          <span className="text-ink-muted">
            {formatCurrency(row.grossPaise)}
          </span>
        ),
      },
      {
        id: "gst",
        header: "GST",
        align: "right",
        tabular: true,
        cell: (row) => (
          <span className="text-ink-muted">
            −{formatCurrency(row.gstPaise)}
          </span>
        ),
      },
      {
        id: "fee",
        header: "Platform fee",
        align: "right",
        tabular: true,
        cell: (row) => (
          <span className="text-ink-muted">
            −{formatCurrency(row.cfcFeePaise)}
          </span>
        ),
      },
      {
        id: "net",
        header: "You earned",
        align: "right",
        tabular: true,
        cell: (row) => (
          <span className="font-semibold text-ink">
            {formatCurrency(row.netPaise)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="mx-auto max-w-screen-xl px-4 py-4 md:px-6 md:py-6 lg:px-8">
      <Link
        href="/earnings"
        className="inline-flex items-center gap-1 text-small font-medium text-ink-muted hover:text-ink"
      >
        <IoArrowBackOutline className="size-4" aria-hidden="true" />
        Earnings
      </Link>

      <h1 className="mt-3 text-title font-semibold text-ink">
        Transaction history
      </h1>
      <p className="mt-1 text-small text-ink-muted">
        Every completed job, and what reached you after GST and the platform
        fee.
      </p>

      <DataTable
        className="mt-4"
        columns={columns}
        rows={rows ?? []}
        rowKey={(row) => row.bookingId}
        caption="Transaction history"
        loading={rows === null && !failed}
        error={failed ? "Could not load your transactions." : null}
        onRetry={load}
        empty={
          <EmptyState
            icon={<IoReceiptOutline />}
            title="No transactions yet"
            description="Once you complete a job, its settlement appears here."
          />
        }
        card={{
          title: (row) => (
            <span className="block truncate font-semibold text-ink">
              {formatDay(row.completedAt)}
            </span>
          ),
          lines: [
            (row) => <span className="text-ink-muted">{row.bookingId}</span>,
            (row) => (
              <span className="text-ink-muted">
                Job value {formatCurrency(row.grossPaise)} · GST −
                {formatCurrency(row.gstPaise)} · Platform fee −
                {formatCurrency(row.cfcFeePaise)}
              </span>
            ),
          ],
          trailing: (row) => (
            <span className="block text-right">
              <span className="block tabular text-body font-semibold text-ink">
                {formatCurrency(row.netPaise)}
              </span>
              <span className="block text-caption text-ink-muted">
                you earned
              </span>
            </span>
          ),
        }}
      />

      {/* Stated once, at the foot, where a pro reconciling against their bank
          will look for it. */}
      {rows !== null && rows.length > 0 && (
        <p className="mt-4 text-caption text-ink-muted">
          GST and the CFC platform fee are both deducted before a job is
          credited. If a settlement looks wrong, contact support with the job
          reference — CFC can see the exact rate applied on that job.
        </p>
      )}
    </div>
  );
}

/** "Mon 8 Sep, 3:40 pm" — enough to find the job in memory. */
function formatDay(iso: string): string {
  const d = new Date(iso);
  return `${d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  })}, ${d.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}
