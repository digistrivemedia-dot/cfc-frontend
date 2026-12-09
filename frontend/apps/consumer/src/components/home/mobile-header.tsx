"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { IoNotificationsOutline, IoSearchOutline } from "react-icons/io5";
import { getConsumerProfile } from "@cfc/mocks";
import type { ConsumerProfile } from "@cfc/types";
import { initials } from "@cfc/ui";
import { useSession } from "@/lib/session";
import { addressLabel, useSelectedAddress } from "@/lib/selected-address";

/**
 * The home header on a phone-width browser — matches the native app's
 * `HomeHeader`: logo+wordmark, bell, location, avatar in one row, search as
 * its own row below. Shown only below `cfc-md` (900px); `AppHeader` carries
 * the desktop bar above that, same breakpoint the shell already switches on
 * (see `apps/consumer/tailwind.config.js`).
 *
 * Signed-out visitors get the same two rows, logo + "Log in" in place of the
 * bell/location/avatar — there is no account to show notifications, a saved
 * address or a photo for. Both the signed-in and marketing home pages render
 * this same component rather than carrying their own header markup.
 */
export function MobileHomeHeader() {
  const { signedIn } = useSession();
  const [profile, setProfile] = React.useState<ConsumerProfile | null>(null);
  const { selected } = useSelectedAddress();

  React.useEffect(() => {
    if (signedIn !== true) return;
    let live = true;
    getConsumerProfile()
      .then((p) => {
        if (live) setProfile(p);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [signedIn]);

  return (
    <div className="cfc-md:hidden border-b border-border bg-surface px-4 pt-3 pb-2">
      <div className="flex items-center gap-2">
        <Link href="/home" className="flex min-w-0 shrink-0 items-center gap-2">
          <Image
            src="/logo-mark.png"
            alt=""
            width={28}
            height={Math.round(28 * (1076 / 1462))}
          />
          <span className="truncate text-small font-extrabold text-ink">
            CityFamilyCare
          </span>
        </Link>

        {signedIn === true ? (
          <>
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="ml-auto flex size-touch shrink-0 items-center justify-center rounded-control text-ink-muted"
            >
              <IoNotificationsOutline className="size-5" aria-hidden="true" />
            </Link>

            <Link href="/addresses" className="min-w-0 shrink-0 text-right leading-tight">
              <span className="block text-caption font-bold text-ink">
                {selected ? addressLabel(selected) : "Add address"}
              </span>
            </Link>

            <Link href="/profile" className="shrink-0">
              <span className="flex size-8 items-center justify-center rounded-full border border-border bg-canvas text-caption font-bold text-ink">
                {profile ? initials(profile.name) : ""}
              </span>
            </Link>
          </>
        ) : (
          <Link
            href="/login"
            className="ml-auto shrink-0 rounded-control bg-action px-3 py-2 text-caption font-bold text-on-action"
          >
            Log in
          </Link>
        )}
      </div>

      <Link
        href="/search"
        className="mt-3 flex h-touch items-center gap-2 rounded-control bg-neutral-subtle px-3 text-small text-ink-muted"
      >
        <IoSearchOutline className="size-4" aria-hidden="true" />
        Search for a service
      </Link>
    </div>
  );
}
