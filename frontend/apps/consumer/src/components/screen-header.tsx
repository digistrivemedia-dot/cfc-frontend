"use client";

import { useRouter } from "next/navigation";
import type { IconType } from "react-icons";
import { IoArrowBackOutline } from "react-icons/io5";

/**
 * Back arrow, centred title, and an optional trailing action icon —
 * matching mobile's `ScreenHeader`. Used by Register, OTP and Forgot
 * Password (no action icon) and All Services (a filter icon). Login has no
 * header at all on mobile (it shows `BrandMark` instead), so this is never
 * used there.
 */
export function ScreenHeader({
  title,
  backHref,
  actionIcon: ActionIcon,
  onAction,
  actionLabel,
}: {
  title: string;
  backHref: string;
  actionIcon?: IconType | undefined;
  onAction?: (() => void) | undefined;
  actionLabel?: string | undefined;
}) {
  const router = useRouter();
  return (
    <div className="flex items-center gap-2 pb-4 pt-2">
      <button
        type="button"
        aria-label="Go back"
        onClick={() => router.push(backHref)}
        className="flex size-touch shrink-0 items-center justify-center rounded-control text-ink transition-opacity hover:opacity-70"
      >
        <IoArrowBackOutline className="size-6" aria-hidden="true" />
      </button>
      <h1 className="flex-1 truncate text-center text-title font-extrabold tracking-tight text-ink">
        {title}
      </h1>
      {/* Mirrors the back button's width so the title stays centred, whether
          or not an action icon fills it. */}
      <div className="flex size-touch shrink-0 items-center justify-center">
        {ActionIcon && (
          <button
            type="button"
            aria-label={actionLabel}
            onClick={onAction}
            className="flex size-touch items-center justify-center rounded-control text-ink transition-opacity hover:opacity-70"
          >
            <ActionIcon className="size-6" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
