import { getWalletBalance, getWalletTransactions, type WalletFilter } from "@cfc/mocks";
import { createResource } from "./create-resource";

/**
 * The wallet — balance and its filtered statement. Single call site each
 * before this store existed, so the win here is revisit speed (Wallet →
 * elsewhere → back to Wallet skips the reload) rather than deduplication.
 * See `ZUSTAND-MIGRATION-PLAN.md` Phase 4.
 *
 * `getWalletTransactions(filter)` gets one resource per filter, same
 * reasoning as bookings' per-tab resources — four known filters, a closed
 * set, not worth a generic keyed-cache abstraction.
 */
const TRANSACTIONS_BY_FILTER: Record<WalletFilter, ReturnType<typeof createResource<Awaited<ReturnType<typeof getWalletTransactions>>>>> = {
  all: createResource(() => getWalletTransactions("all")),
  topup: createResource(() => getWalletTransactions("topup")),
  booking: createResource(() => getWalletTransactions("booking")),
  refund: createResource(() => getWalletTransactions("refund")),
};

/** Same unconditional-hook-order rule as `useBookingsResource`. */
export function useWalletTransactionsResource(filter: WalletFilter) {
  const all = TRANSACTIONS_BY_FILTER.all();
  const topup = TRANSACTIONS_BY_FILTER.topup();
  const booking = TRANSACTIONS_BY_FILTER.booking();
  const refund = TRANSACTIONS_BY_FILTER.refund();
  return { all, topup, booking, refund }[filter];
}

export const useWalletBalanceResource = createResource(getWalletBalance);

/** Call after `addMoney` resolves. */
export function invalidateWalletCaches(): void {
  for (const filter of Object.keys(TRANSACTIONS_BY_FILTER) as WalletFilter[]) {
    TRANSACTIONS_BY_FILTER[filter].getState().clear();
  }
  useWalletBalanceResource.getState().clear();
}
