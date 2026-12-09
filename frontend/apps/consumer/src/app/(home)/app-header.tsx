"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CreditCard, Headset, Receipt, Settings, User } from "lucide-react";
import { IoChevronDownOutline, IoGiftOutline, IoLogOutOutline, IoLocationOutline, IoMicOutline, IoSearchOutline, IoCartOutline } from "react-icons/io5";
import { getConsumerProfile } from "@cfc/mocks";
import type { ConsumerProfile } from "@cfc/types";
import { initials } from "@cfc/ui";
import { useSession } from "@/lib/session";
import { useCart } from "@/lib/cart";
import { AddressMenu } from "@/components/address-menu";
import { HeaderSearch } from "./header-search";
import { useDismissable, useScrollState } from "./use-landing";

/**
 * The signed-in app bar — one component, rendered by every screen behind a
 * sign-in.
 *
 * Before this there were two: this markup living inline on the signed-in home,
 * and a separate Tailwind-built `ConsumerTopBar` on the other forty screens.
 * They had the same job and looked different, so moving from the home screen
 * into a category visibly changed the product. The Tailwind one has been
 * deleted rather than left beside this, so there is nothing to drift from.
 *
 * The sticky-shadow and account-menu behaviour are React state now
 * (`useScrollState`, `useDismissable`) rather than `initCFCApp()` binding by
 * id — the same two hooks the marketing header already uses. `initCFCApp()`
 * still runs (via `AppShell`) for the rail and referral-copy behaviour on the
 * signed-in home page, which this header does not own.
 *
 * Styled by `styles/landing/` under `.cfc-page`, so it must sit inside that
 * wrapper — again, `AppShell` handles it.
 */
export function AppHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const { signedIn, signOut } = useSession();
  const { count } = useCart();
  const { stuck } = useScrollState();
  const { ref: acctRef, open: acctOpen, setOpen: setAcctOpen } = useDismissable<HTMLDivElement>();

  /* The account control shows the REAL customer.

     Name, initials and phone were hardcoded to "Aarthi Subramanian" / "AS",
     while /profile read `getConsumerProfile()` and showed a different person
     entirely. Two parts of the same app naming the customer differently is
     the kind of thing a client notices immediately.

     Fetched here the way every other screen does it rather than through a new
     provider - the mock holds the profile as module state, so an edit on
     Customer 34 already propagates to this header on its next read. */
  const [profile, setProfile] = React.useState<ConsumerProfile | null>(null);
  React.useEffect(() => {
    if (signedIn !== true) {
      setProfile(null);
      return;
    }
    let live = true;
    getConsumerProfile()
      .then((p) => {
        if (live) setProfile(p);
      })
      .catch(() => {
        // The header must still render. It falls back to a neutral avatar.
      });
    return () => {
      live = false;
    };
  }, [signedIn]);

  const avatar = profile ? initials(profile.name) : "";

  return (
    <header className={stuck ? "appbar stuck" : "appbar"} id="appbar">
      <div className="wrap appbar-in">
        <Link className="logo" href="/" aria-label="CityFamilyCare home">
          <span className="logo-mark">
            <Image src="/logo-mark.png" alt="" width={20} height={Math.round(20 * (1076 / 1462))} />
          </span>
          <span className="logo-text">
            <span className="logo-name">CityFamilyCare<sup>CFC</sup></span>
            {/* The tagline the marketing header carries (`.logo-tag`). Without
                it the same brand appeared two different ways depending on
                which side of sign-in you were on. */}
            <span className="logo-tag">Verified home services</span>
          </span>
        </Link>

        {/* The address control.

            Was a hand-written button whose text came from the stored service
            AREA, with a vanilla-JS panel in interactions.js whose "save" only
            rewrote this button's own text. `AddressMenu` reads the customer's
            real saved addresses and owns the selection every other screen
            reads. */}
        <AddressMenu />

        {/* The search box was markup here with its behaviour in
            `home/interactions.js`, which crashed on every pick: it called an
            `add()` that no longer existed. It is a component now - see
            `header-search.tsx` for the three faults that fixes.

            It also carried `id="askInput"` and `id="sug"`, the same ids
            `hero-search.tsx` uses on the landing page. Two elements with one
            id is invalid, and the legacy script looked elements up BY id, so
            whichever rendered first won. The component's ids are its own. */}
        <HeaderSearch />

        <div className="appbar-actions">
          {/* Notifications belong to an ACCOUNT.

              This rendered unconditionally, complete with the unread dot, and
              pointed a signed-out visitor at /notifications - a route behind
              `RequireAccount`, so the only thing the dot could lead to was a
              sign-in wall. It is the same fault as the hardcoded name: a
              personal control offered to somebody who has no account.

              Removing it also buys back width the header genuinely needs. The
              signed-out bar carries a 76px "Sign in" button where the
              signed-in one has a 40px avatar, and that 36px was coming out of
              the address label - "Add your address" needs 111px and had 78. */}
          {signedIn === true && (
            <Link className="icon-btn" href="/notifications" aria-label="Notifications">
              <Bell className="ic" aria-hidden="true" />
              <span className="pip dot" aria-hidden="true"></span>
            </Link>
          )}
          {/* A Link, not a button. This was `<button id="cartBtn">` bound by
              interactions.js to a slide-out drawer - and that drawer was
              removed, so nothing was listening: the cart icon did nothing on
              every screen in the app. `/cart` is the real basket route. */}
          <Link className="icon-btn" href="/cart" id="cartBtn" aria-label="Open cart">
            <IoCartOutline className="ic" aria-hidden="true" />
            {/* The real basket count. This was static markup - `0` with a
                `hide` class - and interactions.js never touched it, so the
                badge showed nothing however many services were added. */}
            {count > 0 && (
              <span className="pip" id="cartPip">
                {count}
              </span>
            )}
          </Link>
          {/* The account control follows the SESSION.

              This block used to render unconditionally: a signed-out visitor
              saw "Aarthi Subramanian" and a full account menu in the header
              while the page below them said "Sign in to book". Two parts of
              the same screen disagreeing about who you are.

              `signedIn` is null until localStorage has been read, which on the
              server is always. Rendering the signed-out button during that
              window would flash "Sign in" at a customer who IS signed in, so
              the control is held back until the answer is known. */}
          {signedIn === true && (
            <div ref={acctRef} className="contents">
              <button
                className="acct-btn"
                type="button"
                id="acctBtn"
                aria-haspopup="menu"
                aria-expanded={acctOpen}
                aria-label={
                  profile ? `Account menu for ${profile.name}` : "Account menu"
                }
                onClick={() => setAcctOpen((v) => !v)}
              >
                <span className="avatar">{avatar}</span>
                <IoChevronDownOutline className="ic" aria-hidden="true" />
              </button>

              <div className={acctOpen ? "menu open" : "menu"} id="acctMenu" role="menu">
                {/* The identity block doubles as the way INTO the profile.

                    There was no "My profile" entry anywhere in this menu, so
                    /profile - the screen carrying the customer's details,
                    their stats and the route to every sub-screen - could only
                    be reached by typing the URL. */}
                <Link className="menu-id" href="/profile" role="menuitem">
                  <span className="avatar">{avatar}</span>
                  <div>
                    <b>{profile ? profile.name : "My account"}</b>
                    <span>
                      {profile ? displayPhone(profile.phone) : "View profile"}
                    </span>
                  </div>
                </Link>
                <hr />
                <Link href="/profile" role="menuitem"><User className="ic" aria-hidden="true" />My profile</Link>
                <Link href="/bookings" role="menuitem"><Receipt className="ic" aria-hidden="true" />My bookings</Link>
                <Link href="/addresses" role="menuitem"><IoLocationOutline className="ic" aria-hidden="true" />Saved addresses</Link>
                <Link href="/wallet" role="menuitem"><CreditCard className="ic" aria-hidden="true" />Wallet</Link>
                <Link href="/refer" role="menuitem"><IoGiftOutline className="ic" aria-hidden="true" />Refer and earn</Link>
                <hr />
                <Link href="/support" role="menuitem"><Headset className="ic" aria-hidden="true" />Help centre</Link>
                <Link href="/settings" role="menuitem"><Settings className="ic" aria-hidden="true" />Settings</Link>
                <button
                  className="menu-item out"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    signOut();
                    router.push("/");
                  }}
                >
                  <IoLogOutOutline className="ic" aria-hidden="true" />Log out
                </button>
              </div>
            </div>
          )}

          {signedIn === false && (
            <Link href="/login" className="btn btn-primary btn-sm">
              Sign in
            </Link>
          )}
        </div>
      </div>

      {/* Mobile's own Bookings and Profile tabs have no search at all — just
          their own title. This row is otherwise on every (app) screen, so
          it is suppressed here by route rather than left to grow a second
          header variant. */}
      {pathname !== "/bookings" && pathname !== "/profile" && (
        <div className="mobile-search-row">
          <div className="app-search mobile-row">
            <IoSearchOutline className="ic" aria-hidden="true" />
            <input id="askInputM" type="text" autoComplete="off" aria-label="Search for a home service" placeholder="Search for a service" />
            <button className="mic" type="button" id="micBtnM" aria-label="Search by voice">
              <IoMicOutline className="ic" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

/** "+919876543210" reads as "+91 98765 43210" - the same masking /profile uses. */
function displayPhone(e164: string): string {
  const digits = e164.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return e164;
}
