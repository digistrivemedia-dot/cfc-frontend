"use client";

import { cn } from "../lib/cn";
import { formatCurrency } from "../lib/format";

/**
 * A pro's settlement: gross → GST → platform fee → net.
 *
 * The admin-facing breakdown (Pro corrections 2 and 6 keep this out of the
 * Pro app itself — see `YouEarn` there). Two deductions come off the gross
 * independently, never compounded: GST, fixed at `PRO_GST_BPS`, and CFC's
 * platform fee, at whatever rate was actually applied on this job — which is
 * why `cfcFeeBps` is a prop rather than a constant. This is the view an admin
 * uses to answer "a pro says too much was deducted" against the exact figures
 * that job was settled on.
 *
 * `netPaise` is passed in, not computed, so this can never disagree with the
 * function that produced it.
 */

export interface MoneyBreakdownProps {
  /** What the customer paid for the pro's work, before deductions. */
  grossPaise: number;
  /** GST taken from the gross, fixed at `PRO_GST_BPS`. */
  gstPaise: number;
  /** CFC's platform fee, at the rate actually charged on this job. */
  cfcFeePaise: number;
  /** The platform-fee rate actually charged, in basis points — 1000 = 10%. */
  cfcFeeBps: number;
  /** What reaches the pro. Derived by the caller, never here. */
  netPaise: number;
  /** When the money arrives. "Settled by CFC within N days." */
  payoutNote?: string | undefined;
  /** Larger type for the net figure, on a screen where it is the headline. */
  emphasis?: boolean | undefined;
  className?: string | undefined;
}

export function MoneyBreakdown({
  grossPaise,
  gstPaise,
  cfcFeePaise,
  cfcFeeBps,
  netPaise,
  payoutNote,
  emphasis = false,
  className,
}: MoneyBreakdownProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-card border border-border bg-surface",
        className,
      )}
    >
      <dl className="divide-y divide-border-soft">
        <Row label="Job value" value={formatCurrency(grossPaise)} />
        <Row label="GST" value={`− ${formatCurrency(gstPaise)}`} />
        {/* Named with its rate, because "Platform fee ₹225" invites the
            question this line should already have answered. */}
        <Row
          label={`Platform fee (${(cfcFeeBps / 100).toFixed(0)}%)`}
          value={`− ${formatCurrency(cfcFeePaise)}`}
        />
      </dl>

      {/* Net, separated by a heavier rule. This is the figure a pro reads. */}
      <div className="border-t border-border bg-canvas px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <span
            className={cn(
              "text-small font-semibold text-ink",
              emphasis && "text-body",
            )}
          >
            You earn
          </span>
          <span
            className={cn(
              "shrink-0 tabular font-semibold text-ink",
              emphasis ? "text-display" : "text-title",
            )}
          >
            {formatCurrency(netPaise)}
          </span>
        </div>

        {payoutNote !== undefined && (
          <p className="mt-1 text-caption text-ink-muted">{payoutNote}</p>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <dt className="flex min-w-0 items-center gap-2 text-small text-ink-muted">
          <span className="truncate">{label}</span>
        </dt>
        <dd className="shrink-0 tabular text-body font-medium text-ink">
          {value}
        </dd>
      </div>
    </div>
  );
}
