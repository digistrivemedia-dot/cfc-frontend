import type { Id, Paise, Timestamp } from "./primitives";

/**
 * Merchant (material supplier) domain.
 *
 * A merchant is a third-party shop that supplies the materials a quotation
 * lists. They are not CFC staff and not a Pro: they see the material lines of
 * a job, claim what they can supply, and mark their own claim ready for the
 * Pro to collect. No money moves through the merchant APP — a shop never
 * sees a job's labour cost or the customer's phone/address, and this app
 * itself has no payment flow. The customer's **name and id** are the one
 * exception, needed to identify who an invoice is for.
 *
 * **The claimed amount is settled between the customer and the shop, not
 * CFC.** Once a merchant claims a line, that money is carved out of what CFC
 * collects (`Booking.quotedWorkPaise`, `@cfc/types` quotation module) and the
 * customer pays the shop directly — their own price, shown their own
 * uploaded QR, trust-based like any shop counter, with no in-app
 * confirmation. Only a line nobody ever claims stays CFC-collected, exactly
 * as before.
 *
 * **Claiming is per line, and concurrent.** A request with five material
 * lines can be split across several shops: each line is claimed by exactly one
 * merchant, first to claim it, and the lines nobody has taken yet stay visible
 * to every other eligible shop until they are. A request disappears from a
 * shop's queue once either every line has been claimed by someone (by anyone)
 * or that shop has declined it — whichever first. There is no admin
 * re-routing step: the remainder simply stays open to the area's other shops.
 */

/* -------------------------------------------------------------------------- */
/* Requests                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * A merchant's own standing on a request — never the request's global state,
 * which no single shop can fully see (another shop's claims are not theirs to
 * know the details of).
 */
export const MATERIAL_REQUEST_STATUSES = [
  "pending",
  "accepted",
  "ready",
  "collected",
] as const;
export type MaterialRequestStatus = (typeof MATERIAL_REQUEST_STATUSES)[number];

export const MATERIAL_REQUEST_STATUS_LABEL: Record<
  MaterialRequestStatus,
  string
> = {
  pending: "Awaiting response",
  accepted: "Preparing",
  ready: "Ready for pickup",
  collected: "Collected",
};

/** Where a line of a material request stands, from one merchant's viewpoint. */
export type MaterialLineClaim = "open" | "you" | "other";

/** One line of a material request, claimed independently of the others. */
export interface MaterialRequestLine {
  id: Id;
  description: string;
  quantity: number;
  /** "m", "nos", "kg" — free text, as the Pro typed it. */
  unit: string;
  /**
   * Cost per unit as the approved quotation priced it — CFC's estimate, not a
   * figure a shop is bound by. Always shown, so a shop can see what it is
   * being asked to match.
   */
  costPaise: Paise;
  claim: MaterialLineClaim;
  /**
   * The claiming shop's own price per unit. Null until claimed.
   *
   * A shop prices against its own stock, so the quotation's figure is an
   * opening estimate rather than the settled amount.
   */
  merchantCostPaise: Paise | null;
  /**
   * A different price pending the customer's decision. Null when there is
   * none. `mine` is false for a proposal raised by another shop — shown only
   * as "pending", never whose it is, the same way another shop's own claim
   * (`claim: "other"`) never names them either. The line stays claimable at
   * `costPaise` by any shop in the meantime.
   */
  priceProposal?: { pricePaise: Paise; mine: boolean } | null | undefined;
  /** Set once the claiming shop marks its line ready. */
  readyAt: Timestamp | null;
  collectedAt: Timestamp | null;
}

export interface MaterialRequestListItem {
  id: Id;
  /** The booking this request's materials belong to. Shown on the invoice. */
  bookingId: Id;
  /** The job these materials belong to, as shown to the Pro and admin. */
  jobRef: string;
  serviceName: string;
  /** Area only — a merchant has no reason to see the customer's full address. */
  area: string;
  proName: string;
  /** Who the invoice is for. See the module doc — name and id only. */
  customerId: Id;
  customerName: string;
  lineCount: number;
  /** This merchant's own status on the request. See the module doc. */
  status: MaterialRequestStatus;
  receivedAt: Timestamp;
}

export interface MaterialRequestDetail extends MaterialRequestListItem {
  lines: MaterialRequestLine[];
  /** Free-text note the Pro left with the quotation. */
  proNotes: string;
}

/* -------------------------------------------------------------------------- */
/* Shop                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * A shop's standing with CFC. There is no self-service "pending" state: a
 * merchant account is created directly by an admin, already able to sign in
 * and receive requests, so the only thing an admin changes afterwards is
 * whether it is suspended.
 */
export const MERCHANT_APPROVAL_STATUSES = ["approved", "suspended"] as const;
export type MerchantApprovalStatus =
  (typeof MERCHANT_APPROVAL_STATUSES)[number];

export const MERCHANT_APPROVAL_STATUS_LABEL: Record<
  MerchantApprovalStatus,
  string
> = {
  approved: "Active",
  suspended: "Suspended",
};

/** A material category a shop supplies, from a fixed CFC-maintained list. */
export interface MerchantCategory {
  id: Id;
  name: string;
}

export interface MerchantProfile {
  id: Id;
  shopName: string;
  ownerName: string;
  phone: string;
  /** Full address: the shop's own, which the Pro needs in order to collect. */
  addressLine: string;
  area: string;
  city: string;
  pincode: string;
  categories: MerchantCategory[];
  openTime: string;
  closeTime: string;
  status: MerchantApprovalStatus;
  /** Accepting new requests. A shop closes itself during stock-taking. */
  acceptingRequests: boolean;
  /** Shown on invoices. Optional — null until the shop uploads one. */
  logoUrl: string | null;
  /** The shop's own payment QR, uploaded as an image. Optional. */
  qrCodeUrl: string | null;
}

/**
 * What a shop may change about its own profile — a subset of `MerchantProfile`
 * plus `categoryIds` rather than the resolved `categories`, since a patch sends
 * the raw ids the shop is editing, not the names the GET response resolves them
 * to.
 */
export interface MerchantProfilePatch
  extends Partial<
    Omit<MerchantProfile, "id" | "categories" | "status" | "logoUrl" | "qrCodeUrl">
  > {
  categoryIds?: Id[];
}

/** Counts behind the dashboard tiles — all scoped to this merchant's own claims. */
export interface MerchantDashboardSummary {
  pending: number;
  preparing: number;
  ready: number;
  /** Requests collected by a Pro today. */
  collectedToday: number;
}

/* -------------------------------------------------------------------------- */
/* Admin-side management                                                      */
/* -------------------------------------------------------------------------- */

/** What an admin submits to add a shop. Created already approved. */
export interface MerchantCreateInput {
  shopName: string;
  ownerName: string;
  phone: string;
  addressLine: string;
  area: string;
  city: string;
  pincode: string;
  categoryIds: Id[];
  openTime: string;
  closeTime: string;
}

export interface MerchantListItem {
  id: Id;
  shopName: string;
  ownerName: string;
  phone: string;
  area: string;
  status: MerchantApprovalStatus;
  acceptingRequests: boolean;
  createdAt: Timestamp;
}
