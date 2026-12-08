"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { IoLocationOutline } from "react-icons/io5";
import {
  MATERIAL_REQUEST_STATUS_LABEL,
  type MaterialRequestDetail,
  type MaterialRequestStatus,
} from "@cfc/types";
import { Badge, cn, DataTable, type Column } from "@cfc/ui";
import { getMaterialRequests } from "@cfc/mocks";

/**
 * The queue screens (4, 5, 6) are one list filtered three ways, so they share
 * this component rather than repeating a table three times. Each screen passes
 * the statuses it covers and its own empty message.
 *
 * `DataTable` collapses to the card layout below its breakpoint, which is what
 * makes these usable on a phone — a shop owner reads this standing at a counter.
 */

export interface RequestListProps {
  statuses: MaterialRequestStatus[];
  title: string;
  description: string;
  emptyMessage: string;
}

/** Tone per status, so a queue is scannable without reading the labels. */
const STATUS_TONE: Record<
  MaterialRequestStatus,
  "neutral" | "warning" | "success" | "danger"
> = {
  pending: "warning",
  accepted: "success",
  ready: "success",
  collected: "neutral",
};

export function StatusBadge({ status }: { status: MaterialRequestStatus }) {
  const tone = STATUS_TONE[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-1 text-xs font-medium",
        tone === "warning" && "bg-clock-subtle text-clock-ink",
        tone === "success" && "bg-live-subtle text-live-ink",
        tone === "danger" && "bg-critical-subtle text-critical-ink",
        tone === "neutral" && "bg-neutral-subtle text-neutral",
      )}
    >
      {MATERIAL_REQUEST_STATUS_LABEL[status]}
    </span>
  );
}

export function RequestList({
  statuses,
  title,
  description,
  emptyMessage,
}: RequestListProps) {
  const router = useRouter();
  const [rows, setRows] = React.useState<MaterialRequestDetail[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    setError(null);
    setRows(null);
    void getMaterialRequests({ pageSize: 100 })
      .then((page) => {
        setRows(page.items.filter((row) => statuses.includes(row.status)));
      })
      .catch(() => setError("Could not load requests."));
    // `statuses` is a literal defined at each call site, so its identity is
    // stable for the lifetime of the screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(load, [load]);

  const isEmpty = rows !== null && !error && rows.length === 0;

  const columns: Column<MaterialRequestDetail>[] = [
    {
      id: "jobRef",
      header: "Job",
      cell: (row) => (
        <span className="font-medium text-ink">{row.jobRef}</span>
      ),
    },
    {
      id: "serviceName",
      header: "Service",
      cell: (row) => <span className="text-ink-muted">{row.serviceName}</span>,
    },
    {
      id: "area",
      header: "Area",
      cell: (row) => <span className="text-ink-muted">{row.area}</span>,
    },
    {
      id: "lineCount",
      header: "Items",
      cell: (row) => (
        <span className="tabular-nums text-ink-muted">{row.lineCount}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <section>
      <header className="mb-5">
        {isEmpty ? (
          <p className="text-sm text-ink-muted">{emptyMessage}</p>
        ) : (
          <>
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              {title}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">{description}</p>
          </>
        )}
      </header>

      <DataTable
        columns={columns}
        rows={rows ?? []}
        rowKey={(row) => row.id}
        loading={rows === null && !error}
        error={error}
        onRetry={load}
        caption={title}
        empty={null}
        onRowClick={(row) => router.push(`/requests/${row.id}`)}
        card={{
          title: (row) => (
            <span className="font-medium text-ink">{row.jobRef}</span>
          ),
          badge: (row) => <StatusBadge status={row.status} />,
          lines: [
            (row) => <span className="text-ink">{row.serviceName}</span>,
            (row) => (
              <span className="flex items-center gap-2 text-ink-muted">
                <IoLocationOutline className="size-4 shrink-0" aria-hidden="true" />
                {row.area}
              </span>
            ),
          ],
          trailing: (row) => (
            <Badge tone="neutral">
              {row.lineCount} {row.lineCount === 1 ? "item" : "items"}
            </Badge>
          ),
        }}
      />
    </section>
  );
}
