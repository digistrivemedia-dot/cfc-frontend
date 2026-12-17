import type { Id, Paise, Timestamp } from "./primitives";

/**
 * What a pro actually earns from a job, itemised.
 *
 * One shape, computed in one place, so the job-completed screen (Pro 19), the
 * earnings screen (Pro 22) and the transaction history (Pro 23) cannot disagree
 * about a number. This is the pro's income; three screens assembling it
 * separately is three screens that will eventually assemble it differently.
 *
 * ## The rule that matters
 *
 * Two deductions come off the pro's gross, both independently computed on it
 * (never compounded on each other):
 *
 * - **GST**, fixed at `PRO_GST_BPS` (18%).
 * - **The platform fee**, at whatever rate the admin has set
 *   (`Settings.platformFeeBps`) at the moment the job settles.
 *
 * `net = gross - gstPaise - cfcFeePaise`. There used to be a first-20-jobs
 * commission-free offer; it is gone — every job is charged from job 1.
 */
export interface ProEarning {
  /** The job this settles. */
  bookingId: Id;
  /** What the customer paid for the pro's work, before deductions. */
  grossPaise: Paise;
  /** GST, fixed at `PRO_GST_BPS` of the gross. */
  gstPaise: Paise;
  /** CFC's platform fee, at the admin-configured rate. */
  cfcFeePaise: Paise;
  /**
   * The platform-fee rate actually applied, in basis points.
   *
   * Carried rather than recomputed, so a historical settlement keeps the rate
   * it was actually charged at even after the admin changes the setting.
   */
  cfcFeeBps: number;
  /** What the job is worth to the pro. `gross - gst - cfcFee`. */
  netPaise: Paise;
  /** When the job completed. Settlement follows — see `SETTLEMENT_DAYS`. */
  completedAt: Timestamp;
}

/** GST on a pro's settlement: 18%, fixed — not admin-configurable. */
export const PRO_GST_BPS = 1800;

/**
 * How long after completing a job before its money is due to be settled.
 *
 * **Five calendar days, and nothing happens on its own when they elapse.**
 * This is the figure quoted to the pro, not a timer: a completed job's money
 * reaches their wallet when an admin releases it (`settlementQueue` /
 * `settlePro` on the server), which they may do earlier or later. So every
 * screen that shows this must read as an expectation — "within 5 days" — and
 * never as "credited automatically after 5 days", which is the one thing it
 * is not.
 *
 * The previous model credited the wallet at completion with a 48-hour hold and
 * no human in the loop at all.
 */
export const SETTLEMENT_DAYS = 5;

/**
 * One pro's outstanding settlement, as the admin queue shows it.
 *
 * `pendingPaise` is what CFC owes across every completed job this pro has not
 * been paid for in full — the sum of each job's `netPaise` less whatever has
 * already been released. `maturedPaise` is the part of that which is already
 * past `SETTLEMENT_DAYS`; the rest is owed but not yet due, and is shown
 * apart so an operator working the queue can tell "late" from "early".
 */
export interface ProSettlementQueueRow {
  proId: Id;
  proName: string;
  /** Everything owed and not yet released. What Transfer defaults to. */
  pendingPaise: Paise;
  /** The portion already past `SETTLEMENT_DAYS`. Never more than `pendingPaise`. */
  maturedPaise: Paise;
  /** How many completed jobs make up `pendingPaise`. */
  jobCount: number;
  /** The oldest unsettled job's completion, so a queue can sort by who waited longest. */
  oldestCompletedAt: Timestamp;
  /** Already in the wallet and withdrawable. Context, not part of this transfer. */
  walletAvailablePaise: Paise;
}

/** The result of releasing money to a pro's wallet. */
export interface SettlementTransferResult {
  proId: Id;
  /** What actually reached the wallet. */
  creditedPaise: Paise;
  /** Jobs fully or partly covered by this transfer. */
  jobsCovered: number;
  /** Still owed after this transfer — non-zero when the amount was edited down. */
  remainingPaise: Paise;
}

/**
 * A period's earnings, for Pro 22.
 *
 * `jobCount` is here because the headline figures are meaningless without it —
 * ₹8,000 across four jobs and across forty are different weeks.
 */
export interface EarningsSummary {
  grossPaise: Paise;
  gstPaise: Paise;
  cfcFeePaise: Paise;
  netPaise: Paise;
  jobCount: number;
}

/** The four ranges Pro 22 offers. `all` has no lower bound — every job ever
 * settled — which is why `cutoffFor` (`services/earnings.ts`) returns
 * `undefined` rather than a `Date` for it. */
export const EARNINGS_PERIODS = ["today", "week", "month", "all"] as const;
export type EarningsPeriod = (typeof EARNINGS_PERIODS)[number];

export const EARNINGS_PERIOD_LABEL: Record<EarningsPeriod, string> = {
  today: "Today",
  week: "This week",
  month: "This month",
  all: "All time",
};
