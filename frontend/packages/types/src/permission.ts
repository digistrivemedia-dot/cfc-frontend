import { ADMIN_SECTIONS, type AdminSection, type SubAdmin } from "./admin-user";
import type { Role } from "./primitives";

type SubAdminRole = SubAdmin["role"];

/**
 * Permissions.
 *
 * Admin screens are gated across seven roles. Conditional rendering is never
 * scattered through components — a screen asks `can(actor, "bookings.view_all")`
 * and the answer lives here.
 *
 * Two layers, because they answer different questions:
 *
 *   `canOpen(actor, section)` — may they reach this part of the panel at all?
 *   That drives the sidebar and the route guard, and it is what Admin 49
 *   assigns per person.
 *
 *   `can(actor, permission)` — may they do this particular thing once inside?
 *   Exporting, overriding a status, approving a payout. A sub admin who can
 *   open Payments still should not be able to approve one.
 *
 * Adding a screen means adding its permissions to this list, not adding a role
 * check to a component.
 */

export const PERMISSIONS = [
  "bookings.view_all",
  "bookings.export",
  "bookings.override_status",
  /** Approving a quotation commits CFC to a price. */
  "quotations.approve",
  /** Verifying KYC, blocking a pro, issuing a warning. */
  "pros.approve_kyc",
  "pros.block",
  /** Money leaving the platform. */
  "payments.approve_payout",
  "payments.issue_refund",
  /** Changing what things cost, or what CFC takes. */
  "services.edit_pricing",
  "services.edit_commission",
  /** Sending to every device at once. */
  "support.send_broadcast",
  /** Platform configuration. */
  "settings.edit_platform",
  /** Creating, editing or revoking a sub admin or area admin login. */
  "settings.manage_admins",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * Which sections each role may open.
 *
 * Revised 2026-12: a sub admin and an area admin now get the full panel, same
 * as the Super Admin. What used to separate the three roles was *which*
 * sections each could reach; now it is only two things — whether a login can
 * delegate another one (`settings.manage_admins`, below), and whether an area
 * admin's data is confined to its pincodes (`areaScope`, below). Both roles
 * open every section; `settings.manage_admins` decides what they can do once
 * Settings is open, not whether they can open it.
 */
const ROLE_SECTIONS: Record<Role, readonly AdminSection[]> = {
  super_admin: ADMIN_SECTIONS,
  sub_admin: ADMIN_SECTIONS,
  area_admin: ADMIN_SECTIONS,
  customer: [],
  pro: [],
  associate_partner: [],
  major_partner: [],
  merchant: [],
};

/**
 * Who can do what.
 *
 * A sub admin holds every permission a Super Admin does, full stop — "exactly
 * like admin" was the request. An area admin holds the same list; its data is
 * confined by `areaScope` instead, which is a narrower question than
 * permission ("may you approve a payout at all") and applies on top of it.
 *
 * `settings.manage_admins` is the one permission that is **not** shared: it
 * is what creates, edits and revokes a sub admin or area admin login, and
 * `canCreateRole` below is the finer rule on top of it — holding this
 * permission answers "may you reach the admin-management screen", not "which
 * role may you create there".
 */
const FULL_ADMIN_PERMISSIONS: readonly Permission[] = [
  "bookings.view_all",
  "bookings.export",
  "bookings.override_status",
  "quotations.approve",
  "pros.approve_kyc",
  "pros.block",
  "payments.approve_payout",
  "payments.issue_refund",
  "services.edit_pricing",
  "services.edit_commission",
  "support.send_broadcast",
  "settings.edit_platform",
  "settings.manage_admins",
];

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  super_admin: FULL_ADMIN_PERMISSIONS,
  sub_admin: FULL_ADMIN_PERMISSIONS,
  // Everything a sub admin has, minus the ability to delegate a login — an
  // area admin creates no one. `settings.manage_admins` is the only line
  // item this list drops relative to a sub admin's.
  area_admin: FULL_ADMIN_PERMISSIONS.filter((p) => p !== "settings.manage_admins"),
  customer: [],
  pro: [],
  associate_partner: [],
  major_partner: [],
  merchant: [],
};

/**
 * Which role a holder of `role` may create a login for.
 *
 * The Super Admin is not here — it is the one account that is never created
 * through this flow (§0.2, it comes from `.env`). A sub admin may delegate an
 * area admin and nothing wider than that; an area admin delegates no one, so
 * it is simply absent from this table and `canCreateRole` returns `false` for
 * every role it is asked about.
 */
const CREATABLE_ROLES: Partial<Record<Role, readonly SubAdminRole[]>> = {
  super_admin: ["sub_admin", "area_admin"],
  sub_admin: ["area_admin"],
};

export function canCreateRole(actor: Actor, role: SubAdminRole): boolean {
  return (CREATABLE_ROLES[actor.role] ?? []).includes(role);
}

/** The signed-in user, as far as the UI is concerned. */
export interface Actor {
  id: string;
  name: string;
  role: Role;
  /** Set for area_admin. The pincodes whose data they may see. */
  pincodes?: string[];
  /**
   * Sections granted to this specific person in Admin 49.
   *
   * Narrows the role's own list — it can never widen it, so a sub admin cannot
   * be granted Settings by editing a record. Undefined means "whatever the
   * role allows", which is how the Super Admin and the presets behave.
   */
  sections?: readonly AdminSection[] | undefined;
}

export function can(actor: Actor, permission: Permission): boolean {
  return ROLE_PERMISSIONS[actor.role].includes(permission);
}

/**
 * May this actor open this section at all?
 *
 * The per-person grant intersects the role's list rather than replacing it, so
 * a bad row in the admin table cannot hand out access the role never had.
 */
export function canOpen(actor: Actor, section: AdminSection): boolean {
  if (!ROLE_SECTIONS[actor.role].includes(section)) return false;
  return actor.sections ? actor.sections.includes(section) : true;
}

/** Every section this actor may open, in the order they are declared. */
export function openableSections(actor: Actor): AdminSection[] {
  return ADMIN_SECTIONS.filter((s) => canOpen(actor, s));
}

/** True if the actor may open the screen at all, in any form. */
export function canViewBookings(actor: Actor): boolean {
  return can(actor, "bookings.view_all");
}

/**
 * The pincodes the actor is confined to, or null for unrestricted.
 * A screen applies this to its query rather than filtering rows after fetch.
 *
 * Keyed on role alone, not on a permission: every role now holds
 * `bookings.view_all` and the rest of the full permission list, so the thing
 * that actually confines an area admin is this, applied on top.
 */
export function areaScope(actor: Actor): string[] | null {
  return actor.role === "area_admin" ? (actor.pincodes ?? []) : null;
}
