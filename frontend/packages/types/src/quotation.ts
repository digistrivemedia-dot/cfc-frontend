import type { Id, Paise, Timestamp } from "./primitives";

/**
 * Quotation flow: Pro submits → **straight to the customer** → customer
 * accepts → the work starts → the customer pays in full on completion.
 *
 * ## The flow changed, and two gates were removed
 *
 * It used to be: pro submits, **an admin approves within 15 minutes**, then the
 * customer accepts and pays a **50% advance**. Both of those are gone on the
 * client's instruction.
 *
 * - **No approval gate.** A quotation reaches the customer the moment the pro
 *   raises it. The admin's 15 minutes are now an *edit window*: the office can
 *   change the figures or cancel it outright while it runs, and a window that
 *   lapses changes nothing except that they no longer can.
 * - **No advance.** The customer pays the whole amount when the job is
 *   finished, alongside the booking itself.
 *
 * The consequence worth stating: **`customer_accepted` is the lock.** Once the
 * customer has agreed, the figures are frozen even if the admin's window is
 * still open. What the customer saw is what they pay — the alternative is
 * billing someone for a number they never read.
 */

export const QUOTATION_STATUSES = [
  /**
   * With the customer, awaiting their decision.
   *
   * Also the admin's edit window while `decisionBy` is in the future. This
   * used to mean "waiting on the office" and was hidden from the customer
   * entirely; it now means the opposite — it is *their* decision that is
   * outstanding.
   */
  "pending",
  /**
   * @deprecated Legacy. Nothing produces this any more.
   *
   * Kept because quotations approved under the old flow still carry it, and
   * they must stay acceptable rather than becoming unreachable rows. Treated
   * exactly like `pending` everywhere a customer may act.
   */
  "approved",
  /** Cancelled by the office, with a reason. */
  "rejected",
  "customer_accepted",
  "customer_declined",
] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];

export const QUOTATION_STATUS_LABEL: Record<QuotationStatus, string> = {
  // Not "Pending review" — nobody is reviewing it. The customer is deciding.
  pending: "With the customer",
  approved: "Approved",
  rejected: "Cancelled by office",
  customer_accepted: "Customer accepted",
  customer_declined: "Customer declined",
};

export interface QuotationMaterialLine {
  description: string;
  costPaise: Paise;
}

/**
 * A shop's counter-price for one material line, awaiting the customer's
 * decision. Only exists once the quotation is `customer_accepted` — that is
 * when a material request first goes out to shops for them to counter-offer
 * on (`@cfc/types` merchant module).
 */
export interface QuotationMaterialPriceProposal {
  /** The material request line this is for — stable across accept/decline calls. */
  lineId: Id;
  description: string;
  /** What the pro originally priced this at. */
  costPaise: Paise;
  /** What the shop is asking for instead. */
  proposedPricePaise: Paise;
}

/**
 * A shop that has claimed material lines on this quotation — who to pay
 * directly, and how much. Only ever non-empty once `customer_accepted`, for
 * the same reason `materialPriceProposals` is: there is no shop in the
 * picture until a material request exists to be claimed.
 *
 * `payablePaise` is the shop's **own** price for just the lines it claimed —
 * never CFC's original estimate, since that money was never CFC's to begin
 * with once a shop takes the line (see `@cfc/types` merchant module doc).
 */
export interface QuotationMaterialSupplier {
  merchantId: Id;
  shopName: string;
  /** The shop's own uploaded logo. Null if it hasn't uploaded one. */
  logoUrl: string | null;
  /** The shop's own uploaded payment QR. Null if it hasn't uploaded one. */
  qrCodeUrl: string | null;
  payablePaise: Paise;
}

export interface QuotationListItem {
  id: Id;
  jobRef: string;
  proName: string;
  customerName: string;
  serviceName: string;
  totalPaise: Paise;
  status: QuotationStatus;
  submittedAt: Timestamp;
  /** Minutes remaining in the 15-minute approval window. Null once resolved. */
  minutesRemaining: number | null;
}

export interface QuotationDetail extends QuotationListItem {
  proNotes: string;
  materials: QuotationMaterialLine[];
  laborPaise: Paise;
  beforePhotoUrls: string[];
  customerAreaHistory: number;
  rejectionReason?: string | undefined;

  /**
   * The code the customer reads out so the professional can start the quoted
   * work. Customer-facing projections only — never the pro's.
   *
   * Null until they confirm, and null again once the pro has entered it, so a
   * screenshot taken during the visit is worthless afterwards.
   */
  startOtp?: string | null | undefined;
  /** Whether the pro has entered that code. */
  workStarted?: boolean | undefined;

  /**
   * Whether the office can still change these figures.
   *
   * True only while the quotation is undecided **and** inside the admin's
   * 15-minute edit window. Shown to the customer because approving while it is
   * true is what locks the amount, and that is worth knowing before they tap
   * rather than after.
   */
  officeMayStillEdit?: boolean | undefined;

  /**
   * Shops' pending counter-prices on the material lines, for this customer to
   * approve or decline. Empty once the quotation itself is not yet accepted —
   * there is nothing for a shop to counter-offer on until then.
   */
  materialPriceProposals?: QuotationMaterialPriceProposal[] | undefined;

  /**
   * Shops to pay directly for the materials they've claimed. Empty before
   * acceptance and before any shop has claimed anything — see the module
   * doc on `QuotationMaterialSupplier`.
   */
  materialSuppliers?: QuotationMaterialSupplier[] | undefined;
  /**
   * What CFC/the pro is still owed for this quotation — `totalPaise` less
   * every claimed line's original estimate (not the shop's own price, which
   * the customer pays the shop, not CFC). Equal to `totalPaise` until a shop
   * claims something.
   */
  cfcPayablePaise?: Paise | undefined;
}
