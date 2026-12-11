"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  IoArrowBackOutline,
  IoCheckmarkCircleOutline,
  IoDownloadOutline,
  IoPricetagOutline,
  IoLocationOutline,
  IoCubeOutline,
  IoCarOutline,
  IoPersonOutline,
} from "react-icons/io5";
import type { MaterialRequestDetail } from "@cfc/types";
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  formatCurrency,
  Input,
  Skeleton,
  Textarea,
  toast,
} from "@cfc/ui";
import {
  acceptMaterialRequest,
  getMaterialRequest,
  markMaterialRequestCollected,
  markMaterialRequestReady,
  proposeMaterialRequestPrice,
  rejectMaterialRequest,
} from "@cfc/mocks";
import { StatusBadge } from "@/components/request-list";
import { buildInvoicePdf, downloadInvoicePdf } from "@/lib/invoice";
import { useProfileResource } from "@/stores/profile-store";
import { invalidateRequestsCaches } from "@/stores/requests-store";

/**
 * Request detail (screen 7) — where the work happens.
 *
 * Every open line starts ticked. A shop confirms by exception: unticking the
 * one item that is out of stock is one tap, whereas ticking five items that
 * are all present is five.
 *
 * **Claiming is per line, and concurrent.** A line another shop already holds
 * is shown struck through and cannot be ticked — there is nothing to decide
 * about it. A line nobody holds yet stays open to every shop in the area until
 * one of them claims it, including this one, even after this shop has
 * claimed others. There is no "CFC will place it elsewhere": the remainder
 * simply stays open.
 */

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;

  const [request, setRequest] = React.useState<MaterialRequestDetail | null>(
    null,
  );
  const [error, setError] = React.useState<string | null>(null);
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    new Set(),
  );
  /** Lines where the shop is asking for a different price instead of claiming. */
  const [proposingIds, setProposingIds] = React.useState<Set<string>>(
    new Set(),
  );
  /** The shop's counter-price per unit, in rupees as typed, keyed by line. */
  const [proposedPrices, setProposedPrices] = React.useState<
    Record<string, string>
  >({});
  const [proposingBusyId, setProposingBusyId] = React.useState<string | null>(
    null,
  );
  const [isRejecting, setRejecting] = React.useState(false);
  const [rejectReason, setRejectReason] = React.useState("");
  const [isBusy, setBusy] = React.useState(false);
  const { data: profile, ensure: ensureProfile } = useProfileResource();
  const [isDownloading, setDownloading] = React.useState(false);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [previewError, setPreviewError] = React.useState(false);

  const load = React.useCallback(() => {
    setError(null);
    void getMaterialRequest(id)
      .then((row) => {
        setRequest(row);
        setSelectedIds(
          new Set(row.lines.filter((l) => l.claim === "open").map((l) => l.id)),
        );
        setProposingIds(new Set());
      })
      .catch(() => setError("Could not load this request."));
  }, [id]);

  React.useEffect(load, [load]);

  // Only the invoice needs the shop's own profile (logo, QR, address) — loaded
  // alongside rather than gated on status, since it is one cheap request and
  // the status can change (ready -> collected) without a full page reload.
  React.useEffect(() => { void ensureProfile(); }, [ensureProfile]);

  /**
   * Built the moment both the request and the profile are in, for a
   * "collected" request — not on a click. The old flow needed a tap to build
   * the preview and a second to download it; this builds it the instant
   * there is something to show, so downloading is the only tap left.
   */
  React.useEffect(() => {
    if (!request || request.status !== "collected" || !profile) return;
    let cancelled = false;
    setPreviewError(false);
    void buildInvoicePdf(request, profile)
      .then((doc) => {
        if (cancelled) return;
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return doc.output("bloburl").toString();
        });
      })
      .catch(() => {
        if (!cancelled) setPreviewError(true);
      });
    return () => {
      cancelled = true;
    };
    // `request` changes identity on every reload/claim action, which is
    // exactly when the preview should regenerate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, profile]);

  // Revoked on unmount — nothing else holds a reference to it once the panel
  // showing it is gone.
  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const onDownloadInvoice = async () => {
    if (!request || !profile) return;
    setDownloading(true);
    try {
      await downloadInvoicePdf(request, profile);
    } catch {
      toast.error("Could not generate the invoice.");
    } finally {
      setDownloading(false);
    }
  };

  const isPending = request?.status === "pending";
  const canMarkReady = request?.status === "accepted";
  const canMarkCollected = request?.status === "ready";

  const openLines = React.useMemo(
    () => (request?.lines ?? []).filter((l) => l.claim === "open"),
    [request],
  );
  const hasSelection = selectedIds.size > 0;

  /** A line's counter-price per unit in paise, as the shop typed it. */
  const proposedUnitPaise = React.useCallback(
    (lineId: string): number => {
      const typed = proposedPrices[lineId];
      if (typed === undefined || typed.trim() === "") return 0;
      const rupees = Number(typed);
      return Number.isFinite(rupees) && rupees >= 0
        ? Math.round(rupees * 100)
        : 0;
    },
    [proposedPrices],
  );

  /** What the shop is charging, across the lines it is claiming or already holds. */
  const supplyingTotal = (request?.lines ?? [])
    .filter((line) => (isPending ? selectedIds.has(line.id) : line.claim === "you"))
    .reduce(
      (sum, line) =>
        sum +
        line.quantity * (isPending ? line.costPaise : (line.merchantCostPaise ?? 0)),
      0,
    );

  const mineCount = (request?.lines ?? []).filter((l) => l.claim === "you").length;

  /**
   * Claiming at the listed price needs nothing typed — `costPaise` is always
   * there. Only a line the shop is proposing a different price for can lack
   * one, and those are excluded from this count rather than blocking it.
   */
  const onAccept = async () => {
    setBusy(true);
    try {
      const lineIds = [...selectedIds];
      const result = await acceptMaterialRequest(
        id,
        lineIds,
        Object.fromEntries(
          lineIds.map((lineId) => [
            lineId,
            request?.lines.find((l) => l.id === lineId)?.costPaise ?? 0,
          ]),
        ),
      );
      setRequest(result);
      invalidateRequestsCaches();
      if (result.lostLineIds.length > 0) {
        toast.error(
          `${result.lostLineIds.length} ${result.lostLineIds.length === 1 ? "item was" : "items were"} just taken by another shop.`,
        );
      }
      if (result.claimedLineIds.length > 0) {
        toast.success(
          `Claimed ${result.claimedLineIds.length} of ${lineIds.length}.`,
        );
      }
    } catch {
      toast.error("Could not claim those items.");
    } finally {
      setBusy(false);
    }
  };

  const startProposing = (lineId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(lineId);
      return next;
    });
    setProposingIds((prev) => new Set(prev).add(lineId));
  };

  const cancelProposing = (lineId: string) => {
    setProposingIds((prev) => {
      const next = new Set(prev);
      next.delete(lineId);
      return next;
    });
    setProposedPrices((prev) => ({ ...prev, [lineId]: "" }));
    setSelectedIds((prev) => new Set(prev).add(lineId));
  };

  /**
   * Sends the counter-price. Unlike the big claim button this does not win
   * the line — it only parks a request the customer has to approve, so a
   * success toast says that rather than "claimed".
   */
  const onPropose = async (lineId: string) => {
    const pricePaise = proposedUnitPaise(lineId);
    if (pricePaise <= 0) {
      toast.error("Enter a price first.");
      return;
    }
    setProposingBusyId(lineId);
    try {
      const result = await proposeMaterialRequestPrice(id, lineId, pricePaise);
      setRequest(result);
      invalidateRequestsCaches();
      setProposingIds((prev) => {
        const next = new Set(prev);
        next.delete(lineId);
        return next;
      });
      toast.success("Sent. Waiting on the customer's decision.");
    } catch {
      toast.error("Could not send that price request.");
    } finally {
      setProposingBusyId(null);
    }
  };

  const onReject = async () => {
    setBusy(true);
    try {
      await rejectMaterialRequest(id, rejectReason.trim());
      setRejecting(false);
      invalidateRequestsCaches();
      toast.success("Request declined.");
      load();
    } catch {
      toast.error("Could not decline this request.");
    } finally {
      setBusy(false);
    }
  };

  const onMarkReady = async () => {
    setBusy(true);
    try {
      const next = await markMaterialRequestReady(id);
      setRequest(next);
      invalidateRequestsCaches();
      toast.success("Marked ready for pickup.");
    } catch {
      toast.error("Could not update this request.");
    } finally {
      setBusy(false);
    }
  };

  const onMarkCollected = async () => {
    setBusy(true);
    try {
      const next = await markMaterialRequestCollected(id);
      setRequest(next);
      invalidateRequestsCaches();
      toast.success("Marked collected.");
    } catch {
      toast.error("Could not update this request.");
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="space-y-4">
        <BackLink />
        <p className="rounded-lg border border-critical-line bg-critical-subtle p-6 text-sm text-critical-ink">
          {error}
        </p>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  const isCollected = request.status === "collected";

  return (
    <div
      className={
        isCollected ? "lg:grid lg:grid-cols-action lg:items-start lg:gap-6" : undefined
      }
    >
      <div className="min-w-0 space-y-6 pb-24 lg:pb-0">
        <BackLink />

      <header>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            {request.jobRef}
          </h1>
          <StatusBadge status={request.status} />
        </div>

        <p className="mt-1 text-sm text-ink">{request.serviceName}</p>

        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Area</dt>
            <IoLocationOutline className="size-4 shrink-0" aria-hidden="true" />
            <dd>{request.area}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Professional</dt>
            <IoPersonOutline className="size-4 shrink-0" aria-hidden="true" />
            <dd>{request.proName}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Customer</dt>
            <IoPersonOutline className="size-4 shrink-0" aria-hidden="true" />
            <dd>
              {request.customerName}
              <span className="ml-1 text-ink-faint">
                ({request.customerId})
              </span>
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Booking ID</dt>
            <IoPricetagOutline className="size-4 shrink-0" aria-hidden="true" />
            <dd>{request.bookingId}</dd>
          </div>
        </dl>
      </header>

      {request.proNotes ? (
        <section className="rounded-lg border border-border bg-neutral-subtle p-4">
          <h2 className="text-sm font-medium text-ink">Note from the pro</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">
            {request.proNotes}
          </p>
        </section>
      ) : null}

      <section aria-labelledby="items">
        <h2
          id="items"
          className="mb-3 text-base font-semibold tracking-tight text-ink"
        >
          Materials required
        </h2>

        {isPending ? (
          <p className="mb-3 text-sm text-ink-muted">
            Every open item is ticked to claim at the pro&apos;s listed price.
            Untick anything you do not have in stock, or offer a different
            price instead — that needs the customer&apos;s approval first.
            Struck-through items have already been taken by another shop.
          </p>
        ) : null}

        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border">
          {request.lines.map((line) => {
            const isProposingThis = proposingIds.has(line.id);
            const isSelectable =
              isPending && line.claim === "open" && !isProposingThis;
            const isTicked = selectedIds.has(line.id);
            const struckThrough = isPending
              ? line.claim !== "open"
              : line.claim !== "you";

            return (
              <li key={line.id} className="bg-surface">
                <label
                  className={`flex items-start gap-3 p-4 ${
                    isSelectable ? "cursor-pointer hover:bg-neutral-subtle" : "cursor-default"
                  }`}
                >
                  {isSelectable ? (
                    <Checkbox
                      checked={isTicked}
                      onCheckedChange={(checked) => {
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (checked === true) next.add(line.id);
                          else next.delete(line.id);
                          return next;
                        });
                      }}
                      aria-label={`${line.description} in stock`}
                      className="mt-px"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`mt-1 size-1 shrink-0 rounded-full ${
                        struckThrough ? "bg-ink-faint" : "bg-live-ink"
                      }`}
                    />
                  )}

                  <span className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm font-medium ${
                          struckThrough ? "text-ink-faint line-through" : "text-ink"
                        }`}
                      >
                        {line.description}
                      </span>
                      <span className="mt-px block text-sm text-ink-muted">
                        {line.quantity} {line.unit}
                      </span>
                      {!isPending && line.claim === "other" ? (
                        <span className="mt-1 block text-xs text-ink-faint">
                          Already taken by another shop
                        </span>
                      ) : null}
                      {!isPending && line.claim === "open" ? (
                        <span className="mt-1 block text-xs text-ink-faint">
                          Still open — no shop has claimed it yet
                        </span>
                      ) : null}
                      {isPending && line.claim === "other" ? (
                        <span className="mt-1 block text-xs text-ink-faint">
                          Already taken by another shop
                        </span>
                      ) : null}
                    </span>

                    {/* Line total, from the pro's listed price while claiming it as-is. */}
                    <span
                      className={`shrink-0 text-sm font-semibold tabular-nums ${
                        struckThrough ? "text-ink-faint line-through" : "text-ink"
                      }`}
                    >
                      {isPending
                        ? isTicked
                          ? formatCurrency(line.quantity * line.costPaise)
                          : "—"
                        : line.claim === "you"
                          ? formatCurrency(line.quantity * (line.merchantCostPaise ?? 0))
                          : "—"}
                    </span>
                  </span>
                </label>

                {isPending && line.claim === "open" ? (
                  <div className="flex items-center justify-between gap-3 border-t border-border bg-neutral-subtle px-4 py-2 text-xs">
                    <span className="text-ink-muted">Pro&apos;s price</span>
                    <span className="tabular-nums font-medium text-ink">
                      {formatCurrency(line.costPaise)} / {line.unit}
                    </span>
                  </div>
                ) : null}

                {isPending && line.claim === "open" && line.priceProposal ? (
                  <p className="border-t border-border bg-clock-subtle px-4 py-3 text-xs leading-relaxed text-clock-ink">
                    {line.priceProposal.mine
                      ? `You asked ${formatCurrency(line.priceProposal.pricePaise)} — waiting on the customer's decision. Claiming this at the listed price above will still win it immediately.`
                      : "Another shop has asked for a different price on this item. It is still yours to claim at the listed price above until the customer decides."}
                  </p>
                ) : isPending && line.claim === "open" && isProposingThis ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border bg-neutral-subtle px-4 py-3">
                    <label
                      htmlFor={`propose-${line.id}`}
                      className="text-sm text-ink-muted"
                    >
                      Ask the customer for
                    </label>
                    <span className="flex items-center gap-2">
                      <span className="text-sm text-ink-muted">₹</span>
                      <Input
                        id={`propose-${line.id}`}
                        inputMode="decimal"
                        placeholder="0"
                        autoFocus
                        value={proposedPrices[line.id] ?? ""}
                        onChange={(event) => {
                          const next = event.target.value.replace(/[^0-9.]/g, "");
                          setProposedPrices((prev) => ({ ...prev, [line.id]: next }));
                        }}
                        className="w-line-xs"
                        aria-label={`Your price per ${line.unit} for ${line.description}`}
                      />
                    </span>
                    {/* Only once a price is actually typed — nothing to send before then. */}
                    {proposedUnitPaise(line.id) > 0 ? (
                      <Button
                        size="sm"
                        disabled={proposingBusyId === line.id}
                        onClick={() => void onPropose(line.id)}
                      >
                        Send request
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={proposingBusyId === line.id}
                      onClick={() => cancelProposing(line.id)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : isPending && line.claim === "open" ? (
                  <div className="border-t border-border px-4 py-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => startProposing(line.id)}
                    >
                      Request price change
                    </Button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>

        <dl className="mt-3 space-y-2 rounded-lg border border-border bg-neutral-subtle p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-ink-muted">
              {isPending ? "Items you are claiming" : "Items you supplied"}
            </dt>
            <dd className="tabular-nums text-ink-muted">
              {isPending ? selectedIds.size : mineCount} of{" "}
              {request.lines.length}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
            <dt className="font-medium text-ink">Your total</dt>
            <dd className="text-base font-semibold tabular-nums text-ink">
              {formatCurrency(supplyingTotal)}
            </dd>
          </div>

          <p className="pt-1 text-xs leading-relaxed text-ink-muted">
            You set these prices. CFC settles with you directly — nothing is
            collected through this app.
          </p>
        </dl>
      </section>

      {/* Sticky on a phone so the action is reachable without scrolling back;
          inline from `lg`, where the whole screen is already visible.
          Nothing to action once collected — the invoice panel takes over. */}
      {isPending || canMarkReady || canMarkCollected ? (
        <div className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-border bg-surface p-4 lg:static lg:border-0 lg:p-0">
          {isPending ? (
            <>
              <Button
                variant="secondary"
                className="flex-1"
                disabled={isBusy}
                onClick={() => setRejecting(true)}
              >
                Decline
              </Button>
              <Button
                className="flex-1"
                disabled={isBusy || !hasSelection}
                onClick={() => void onAccept()}
              >
                <IoCheckmarkCircleOutline className="size-4" aria-hidden="true" />
                Claim {selectedIds.size} of {openLines.length}
              </Button>
            </>
          ) : canMarkReady ? (
            <Button
              className="w-full"
              disabled={isBusy}
              onClick={() => void onMarkReady()}
            >
              <IoCubeOutline className="size-4" aria-hidden="true" />
              Mark ready for pickup
            </Button>
          ) : (
            <Button
              className="w-full"
              disabled={isBusy}
              onClick={() => void onMarkCollected()}
            >
              <IoCarOutline className="size-4" aria-hidden="true" />
              Mark collected
            </Button>
          )}
        </div>
      ) : null}

      <Dialog open={isRejecting} onOpenChange={setRejecting}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Decline this request?</DialogTitle>
            <DialogDescription>
              You will not see this request again. Other shops in the area can
              still supply it.
            </DialogDescription>
          </DialogHeader>

          <Textarea
            value={rejectReason}
            onChange={(event) => setRejectReason(event.target.value)}
            placeholder="Out of stock until Friday"
            aria-label="Reason for declining (optional)"
            rows={3}
          />

          <DialogFooter>
            <Button variant="secondary" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
            <Button variant="critical" disabled={isBusy} onClick={() => void onReject()}>
              Decline request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>

      {isCollected && (
        <InvoicePanel
          jobRef={request.jobRef}
          previewUrl={previewUrl}
          previewError={previewError}
          isDownloading={isDownloading}
          onDownload={() => void onDownloadInvoice()}
        />
      )}
    </div>
  );
}

/**
 * Right-docked on `lg` (the same `grid-cols-action` slot as Pro's earnings
 * page), stacked below on a phone. Builds automatically the moment the
 * request is collected — a shop that only ever wants to download it should
 * not have had to tap once to see it and again to save it.
 */
function InvoicePanel({
  jobRef,
  previewUrl,
  previewError,
  isDownloading,
  onDownload,
}: {
  jobRef: string;
  previewUrl: string | null;
  previewError: boolean;
  isDownloading: boolean;
  onDownload: () => void;
}) {
  return (
    <aside className="mt-4 lg:sticky lg:top-4 lg:mt-0">
      <section className="overflow-hidden rounded-lg border border-border bg-surface">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold text-ink">
          Invoice
        </h2>

        {previewError ? (
          <p className="p-4 text-sm text-critical-ink">
            Could not generate the invoice.
          </p>
        ) : previewUrl ? (
          <iframe
            src={previewUrl}
            title={`Invoice preview for ${jobRef}`}
            className="h-document w-full border-0"
          />
        ) : (
          <div className="space-y-2 p-4">
            <Skeleton className="h-4 w-line-md" />
            <Skeleton className="h-document w-full" />
          </div>
        )}

        <div className="border-t border-border p-4">
          <Button
            className="w-full"
            disabled={!previewUrl || isDownloading}
            onClick={onDownload}
          >
            <IoDownloadOutline className="size-4" aria-hidden="true" />
            {isDownloading ? "Downloading…" : "Download invoice"}
          </Button>
        </div>
      </section>
    </aside>
  );
}

function BackLink() {
  return (
    <Link
      href="/requests"
      className="inline-flex items-center gap-2 text-sm text-action hover:underline"
    >
      <IoArrowBackOutline className="size-4" aria-hidden="true" />
      All requests
    </Link>
  );
}
