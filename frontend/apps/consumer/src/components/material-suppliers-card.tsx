"use client";

import * as React from "react";
import { IoStorefrontOutline } from "react-icons/io5";
import type { QuotationMaterialSupplier } from "@cfc/types";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  formatCurrency,
} from "@cfc/ui";

/**
 * The shop(s) to pay directly for materials they've claimed.
 *
 * Trust-based, like any shop counter — there is no "I've paid" step, and CFC
 * is not involved in this money at all. A request can split across several
 * shops, so this renders one row per shop rather than assuming there is only
 * ever one.
 */
export function MaterialSuppliersCard({
  suppliers,
}: {
  suppliers: QuotationMaterialSupplier[];
}) {
  // The supplier whose QR is enlarged, or null. One dialog shared across
  // every row rather than one per supplier — only one can be open at a time.
  const [zoomed, setZoomed] = React.useState<QuotationMaterialSupplier | null>(
    null,
  );

  if (suppliers.length === 0) return null;

  return (
    <section className="mt-4 overflow-hidden rounded-card border border-border bg-surface shadow-sm">
      <h2 className="border-b border-border bg-neutral-subtle px-4 py-3 text-small font-semibold text-ink">
        Pay for materials directly
      </h2>
      <p className="px-4 pt-3 text-caption text-ink-muted">
        These shops are supplying the materials for this job. Pay each one
        directly — show this screen or scan their QR. CFC is not involved in
        this payment.
      </p>
      <ul className="divide-y divide-border-soft">
        {suppliers.map((supplier) => (
          <li key={supplier.merchantId} className="p-4">
            <div className="flex items-center gap-3">
              {supplier.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- a merchant-uploaded file, not a Next-optimizable static asset.
                <img
                  src={supplier.logoUrl}
                  alt={`${supplier.shopName} logo`}
                  className="size-tile shrink-0 rounded-control border border-border object-cover"
                />
              ) : (
                <span className="flex size-tile shrink-0 items-center justify-center rounded-control bg-action-subtle text-action">
                  <IoStorefrontOutline className="size-5" aria-hidden="true" />
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="truncate text-small font-semibold text-ink">
                  {supplier.shopName}
                </p>
                <p className="tabular text-title font-extrabold tracking-tight text-ink">
                  {formatCurrency(supplier.payablePaise)}
                </p>
              </div>

              {supplier.qrCodeUrl && (
                <button
                  type="button"
                  onClick={() => setZoomed(supplier)}
                  className="shrink-0 text-center"
                  aria-label={`Enlarge payment QR for ${supplier.shopName}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a merchant-uploaded file, not a Next-optimizable static asset. */}
                  <img
                    src={supplier.qrCodeUrl}
                    alt={`Payment QR for ${supplier.shopName}`}
                    className="size-tile-lg rounded-control border border-border object-contain"
                  />
                  <p className="mt-1 text-caption text-action underline">
                    Tap to enlarge
                  </p>
                </button>
              )}
            </div>

            {!supplier.qrCodeUrl && (
              <p className="mt-3 rounded-control bg-neutral-subtle p-3 text-caption text-ink-muted">
                This shop hasn&apos;t added a payment QR yet — pay them by cash or
                UPI directly.
              </p>
            )}
          </li>
        ))}
      </ul>

      <Dialog open={zoomed !== null} onOpenChange={(open) => !open && setZoomed(null)}>
        <DialogContent className="max-w-xs text-center">
          {zoomed && (
            <>
              <DialogHeader>
                <DialogTitle>{zoomed.shopName}</DialogTitle>
              </DialogHeader>
              {/* eslint-disable-next-line @next/next/no-img-element -- a merchant-uploaded file, not a Next-optimizable static asset. */}
              <img
                src={zoomed.qrCodeUrl ?? ""}
                alt={`Payment QR for ${zoomed.shopName}`}
                className="mx-auto size-qr-zoom rounded-control border border-border object-contain"
              />
              <p className="tabular mt-3 text-title font-extrabold tracking-tight text-ink">
                {formatCurrency(zoomed.payablePaise)}
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
