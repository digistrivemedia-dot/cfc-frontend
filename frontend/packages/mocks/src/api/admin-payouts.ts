import type {
  Payout,
  ProSettlementQueueRow,
  SettlementTransferResult,
  WalletEntry,
} from "@cfc/types";
import { fetchJson } from "../http";

/**
 * Admin 16, 18 — the settlement queue, the payout queue and a pro's wallet.
 *
 * **Two queues, and they are not the same queue.** Settlement puts money
 * *into* a pro's wallet, released by an operator because a completed job no
 * longer pays itself. A payout takes money *out* of that wallet to a bank
 * account, after the pro asks for it.
 */

export interface AdminPayoutRow extends Payout {
  /**
   * How long the pro has been waiting on their withdrawal.
   *
   * On the row because a request is a pro waiting on CFC with nothing they
   * can do about it, and the longest wait is the one to clear first.
   */
  waitingHours: number;
  /** Why the last transfer attempt failed, if one did. Null otherwise. */
  failureReason?: string | null;
  paidAt?: string | null;
}

export async function getPayoutQueue(
  status: "all" | "pending" | "approved" | "paid" | "failed" = "pending",
): Promise<AdminPayoutRow[]> {
  return fetchJson<AdminPayoutRow[]>("/admin/payouts", { query: { status } });
}

/**
 * Admin 18 — approve, individually or in a **batch**.
 *
 * Takes a list, because approving fourteen payouts one request at a time is how
 * an operator ends up with seven approved and seven not after a dropped
 * connection. `skipped` reports any that were already decided, so a partial
 * result is visible rather than silently half-applied.
 */
export async function approvePayouts(
  payoutIds: string[],
): Promise<{ approved: string[]; skipped: string[] }> {
  return fetchJson("/admin/payouts/approve", { body: { payoutIds } });
}

/** A reason is required — the pro reads it, and their money has been sent back. */
export async function rejectPayout(
  payoutId: string,
  reason: string,
): Promise<{ ok: boolean }> {
  return fetchJson(`/admin/payouts/${payoutId}/reject`, { body: { reason } });
}

/**
 * Admin 18 — actually send an approved payout. **Money leaves CFC here.**
 *
 * Separate from approval because approving is reviewable and a transfer is
 * not. Answers 503 until RazorpayX is keyed, rather than marking a payout
 * paid against a transfer that never happened.
 */
export async function sendPayoutTransfer(
  payoutId: string,
): Promise<{ ok: boolean; providerPayoutId: string }> {
  return fetchJson(`/admin/payouts/${payoutId}/pay`, { method: "POST" });
}

export interface SettlementQueue {
  rows: ProSettlementQueueRow[];
  totalPendingPaise: number;
  /** The part already past the quoted window — what is late. */
  totalMaturedPaise: number;
  proCount: number;
  /**
   * Whether RazorpayX could pay a withdrawal afterwards.
   *
   * Releasing a settlement does not need it — that moves money inside CFC's
   * own books — so this is reported rather than enforced, and lets an
   * operator keep settling honestly while the keys are outstanding.
   */
  transferable: boolean;
}

/** Admin — every pro CFC owes money to, longest wait first. */
export async function getSettlementQueue(): Promise<SettlementQueue> {
  return fetchJson<SettlementQueue>("/admin/payouts/settlements/pending");
}

export interface UnsettledJobRow {
  bookingId: string;
  bookingReference: string;
  grossPaise: number;
  gstPaise: number;
  cfcFeePaise: number;
  netPaise: number;
  /** Already released against this job, from an earlier edited-down transfer. */
  creditedPaise: number;
  owedPaise: number;
  completedAt: string;
  dueAt: string;
  matured: boolean;
}

/** Admin — the individual jobs behind one pro's pending figure. */
export async function getUnsettledJobs(
  proId: string,
): Promise<UnsettledJobRow[]> {
  return fetchJson<UnsettledJobRow[]>(
    `/admin/payouts/settlements/${proId}/jobs`,
  );
}

/**
 * Admin — release money into a pro's wallet.
 *
 * `amountPaise` defaults on screen to everything owed but may be sent lower:
 * the remainder stays owed and comes back in the next batch, so an edited
 * figure **defers** money rather than writing it off. More than is owed is
 * refused by the server rather than clamped.
 */
export async function transferSettlement(
  proId: string,
  amountPaise: number,
): Promise<SettlementTransferResult> {
  return fetchJson<SettlementTransferResult>(
    `/admin/payouts/settlements/${proId}/transfer`,
    { body: { amountPaise } },
  );
}

export interface ProWallet {
  proId: string;
  proName: string;
  /** In the wallet and withdrawable now. */
  availablePaise: number;
  /** In the wallet but still dated forward. Legacy rows only. */
  heldPaise: number;
  /**
   * Earned on completed jobs and **not in the wallet** — CFC has not released
   * it. Never summed with the two above.
   */
  pendingSettlementPaise: number;
  entries: WalletEntry[];
}

export async function getProWallet(proId: string): Promise<ProWallet> {
  return fetchJson<ProWallet>(`/admin/payouts/wallet/${proId}`);
}

/**
 * Admin 16 — a manual wallet adjustment.
 *
 * Negative applies a penalty, positive credits a correction. **A new ledger
 * row, never an edit**: the ledger is append-only, so the original stays
 * visible beside the correction.
 *
 * The reason is required and audited. An unexplained adjustment to someone's
 * pay is the single most questionable row in this system.
 */
export async function adjustProWallet(
  proId: string,
  amountPaise: number,
  reason: string,
): Promise<{ availablePaise: number; heldPaise: number }> {
  return fetchJson(`/admin/payouts/wallet/${proId}/adjust`, {
    body: { amountPaise, reason },
  });
}
