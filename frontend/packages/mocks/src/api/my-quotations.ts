import type { QuotationDetail } from "@cfc/types";
import { quotations } from "../fixtures/quotations";
import { applyScenario, latency } from "../control";
import { fetchJson, isLive } from "../http";

/**
 * Customer 22, 23, 24 — the quotations waiting on this customer.
 *
 * The flow matters here. A pro raises a quotation, **the admin approves it**,
 * and only then does it reach the customer. So a customer never sees a
 * `pending` quotation: that status means "waiting on the admin", and showing
 * it would invite them to accept something CFC has not yet agreed to.
 *
 * What they see:
 *
 *   approved            waiting on them — the only actionable state
 *   customer_accepted   already accepted, showing the balance due
 *   customer_declined   declined, kept as a record
 *   rejected            CFC turned it down, so there is nothing to decide
 *
 * The **15-minute window is an admin rule** ("pro cannot wait longer",
 * Admin 4/5). No customer-side deadline is documented, so none is shown — a
 * countdown here would be a pressure tactic we invented.
 */

/** The customer's own quotations. Filtered to what has cleared admin review. */
export async function getMyQuotations() {
  if (isLive("getMyQuotations")) {
    return fetchJson<QuotationDetail[]>("/consumer/quotations");
  }
  await latency();
  const rows = quotations.filter((q) => q.status !== "pending");
  const sorted = [...rows].sort(
    (a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt),
  );
  return applyScenario(sorted, []);
}

export async function getMyQuotation(id: string) {
  if (isLive("getMyQuotation")) {
    // Null for not-found, which the screen handles: a pending quotation has
    // not cleared review, so to the customer it does not exist yet.
    return fetchJson<QuotationDetail>(`/consumer/quotations/${id}`).catch(
      () => null,
    );
  }
  await latency();
  const found = quotations.find((q) => q.id === id || q.jobRef === id);
  // A `pending` quotation has not cleared admin review, so as far as the
  // customer is concerned it does not exist yet.
  if (found && found.status === "pending") return applyScenario(null, null);
  return applyScenario(found ?? null, null);
}

/**
 * The 50% advance, per the agreement.
 *
 * "Customer advance on quote accept: **50%**, balance on completion."
 *
 * Rounded to the nearest rupee, with the balance taking the remainder so the
 * two halves always sum to the total. Rounding both independently is how a
 * customer ends up owing one paisa more than the quotation said.
 */
export function splitQuotation(totalPaise: number): {
  advancePaise: number;
  balancePaise: number;
} {
  const advancePaise = Math.round(totalPaise / 200) * 100;
  return { advancePaise, balancePaise: totalPaise - advancePaise };
}

/** Customer 23 — accept, paying the advance. */
/**
 * Customer 23 — approve the extra work.
 *
 * **Takes no payment.** The 50% advance is gone: the customer pays the whole
 * quotation when the job is finished, with the booking. The old signature took
 * a `paymentMethod` that defaulted to `"cash"` and debited a wallet, which no
 * longer describes anything that happens.
 *
 * Returns the approved quotation, because it carries `startOtp` — the code the
 * customer now reads out to the professional standing in front of them.
 */
export async function acceptQuotation(
  id: string,
): Promise<QuotationDetail | void> {
  if (isLive("acceptQuotation")) {
    // §4.3 — this returned `Promise<void>` with no payment step, but the
    // agreement requires a **50% advance on accept**. The method is now
    // required, and online methods answer 503 until Razorpay has keys rather
    // than marking a quote accepted with no advance behind it.
    return fetchJson<QuotationDetail>(`/consumer/quotations/${id}/accept`, {
      method: "POST",
    });
  }
  await latency();
  const found = quotations.find((q) => q.id === id);
  if (!found) return;
  found.status = "customer_accepted";
  found.minutesRemaining = null;
}

/** Customer 23 — decline. The visit is still chargeable; the work is not. */
export async function declineQuotation(id: string): Promise<void> {
  if (isLive("declineQuotation")) {
    await fetchJson<unknown>(`/consumer/quotations/${id}/decline`, {
      method: "POST",
    });
    return;
  }
  await latency();
  const found = quotations.find((q) => q.id === id);
  if (!found) return;
  found.status = "customer_declined";
  found.minutesRemaining = null;
}

/**
 * Customer 23 — "Ask a question".
 *
 * There is no message thread on a quotation in the data model, and inventing
 * one would imply a reply the platform cannot deliver. This records the
 * question and returns; the screen tells the customer support will call.
 */
export async function askQuotationQuestion(
  id: string,
  question: string,
): Promise<void> {
  if (isLive("askQuotationQuestion")) {
    await fetchJson<unknown>(`/consumer/quotations/${id}/question`, {
      body: { question },
    });
    return;
  }
  await latency();
  void id;
  void question;
}

/**
 * Customer — approve a shop's counter-price on one material line.
 *
 * Only reachable once the quotation itself is `customer_accepted` — a
 * material line has no shop proposals before then.
 */
export async function approveMaterialPriceProposal(
  quotationId: string,
  lineId: string,
): Promise<QuotationDetail | void> {
  if (isLive("approveMaterialPriceProposal")) {
    return fetchJson<QuotationDetail>(
      `/consumer/quotations/${quotationId}/materials/${lineId}/accept-price`,
      { method: "POST" },
    );
  }
  await latency();
  void quotationId;
  void lineId;
}

/** Customer — decline a shop's counter-price. The line stays open for others. */
export async function declineMaterialPriceProposal(
  quotationId: string,
  lineId: string,
): Promise<QuotationDetail | void> {
  if (isLive("declineMaterialPriceProposal")) {
    return fetchJson<QuotationDetail>(
      `/consumer/quotations/${quotationId}/materials/${lineId}/decline-price`,
      { method: "POST" },
    );
  }
  await latency();
  void quotationId;
  void lineId;
}

/** How many quotations are waiting on the customer. Drives a nav badge. */
export async function getPendingQuotationCount(): Promise<number> {
  if (isLive("getPendingQuotationCount")) {
    return fetchJson<number>("/consumer/quotations/count");
  }
  await latency();
  const n = quotations.filter((q) => q.status === "approved").length;
  return applyScenario(n, 0);
}

export type { QuotationDetail };
