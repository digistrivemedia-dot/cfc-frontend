import type { Id } from "./primitives";

/**
 * The sections of the admin panel a sub admin can be granted.
 *
 * Admin 49 says "assign permissions", and a permission has to name something
 * real to be assignable. These mirror the eleven nav sections, so granting one
 * maps to a sidebar item rather than to an abstraction nobody can picture.
 */
export const ADMIN_SECTIONS = [
  "bookings",
  "quotations",
  "pros",
  "customers",
  "services",
  "payments",
  "promotions",
  "merchants",
  "reports",
  "support",
  "settings",
] as const;

export type AdminSection = (typeof ADMIN_SECTIONS)[number];

/**
 * Sub admins and area admins delegated by a Super Admin.
 *
 * Both roles now get the Super Admin's full feature set — every section, every
 * permission — and differ only in two things: an area admin's data is confined
 * to its `pincodes`, and neither role may create a login a Super Admin could
 * (a sub admin may delegate an area admin; an area admin may delegate no one).
 */
export interface SubAdmin {
  id: Id;
  name: string;
  /** The login identity. Never the password — that is write-only; see `UpdateSubAdminInput`. */
  email: string;
  role: "sub_admin" | "area_admin";
  /**
   * Set for area_admin — the pincodes whose bookings, quotations and jobs they
   * may see. An array because one named locality can span more than one
   * pincode (§ the request that introduced this field, 2026-12).
   */
  pincodes?: string[] | undefined;
  /** Sections this admin may open. Narrows the role's own list, never widens it. */
  sections: AdminSection[];
  /** False once a Super Admin suspends them, without deleting the record. */
  active: boolean;
}
