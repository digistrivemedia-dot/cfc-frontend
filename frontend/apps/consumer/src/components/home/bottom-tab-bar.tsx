"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IoCalendarOutline,
  IoGridOutline,
  IoHome,
  IoPersonCircleOutline,
} from "react-icons/io5";
import { cn } from "@cfc/ui";
import { useSession } from "@/lib/session";

/**
 * The mobile app's 4-tab bottom bar, ported to the web shell to match its
 * actual look — a filled grey block floating above the screen edge, not a
 * white strip with a border line. The active tab gets its own filled,
 * rounded block behind the icon and label (blue on Home, teal elsewhere);
 * every other tab is plain dark ink. Icons never swap between an outline and
 * a filled variant on activation — mobile uses the same glyph throughout and
 * lets the fill carry the active state.
 *
 * Fixed to the viewport below `cfc-md` (900px) — the same breakpoint the
 * shell's desktop header already switches on — and hidden above it, where
 * `AppHeader`'s normal top-bar nav does the job instead.
 *
 * `CartBar` already reserves clearance for a tab bar at this breakpoint (see
 * its own comments) — this is that bar.
 */
const TABS = [
  { href: "/home", label: "Home", icon: IoHome, home: true },
  { href: "/browse", label: "Services", icon: IoGridOutline, home: false },
  { href: "/bookings", label: "Bookings", icon: IoCalendarOutline, home: false },
  { href: "/profile", label: "Profile", icon: IoPersonCircleOutline, home: false },
] as const;

export function BottomTabBar() {
  const pathname = usePathname();
  const { signedIn } = useSession();

  // Self-gated rather than left to callers: `(home)/layout.tsx` wraps both
  // the signed-out marketing page (its own `.mbar` action bar already lives
  // there) and the signed-in home, so rendering unconditionally would stack
  // a second bottom bar — with tabs like Bookings/Profile — under a visitor
  // who hasn't signed in yet.
  if (!signedIn) return null;

  return (
    <div
      className="cfc-md:hidden fixed inset-x-0 bottom-0 z-sticky px-4"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
    >
      <nav aria-label="Main" className="flex gap-1 rounded-card bg-neutral-strong p-1">
        {TABS.map(({ href, label, icon: Icon, home }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} className="flex flex-1">
              <span
                className={cn(
                  "flex flex-1 flex-col items-center justify-center gap-1 rounded-control py-2",
                  active && (home ? "bg-clock" : "bg-action"),
                )}
              >
                <Icon
                  className={cn("size-5", active ? "text-on-action" : "text-ink")}
                  aria-hidden="true"
                />
                <span
                  className={cn(
                    "text-caption font-bold",
                    active ? "text-on-action" : "text-ink",
                  )}
                >
                  {label}
                </span>
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
