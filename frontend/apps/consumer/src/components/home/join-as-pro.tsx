import { IoArrowForwardOutline, IoBriefcaseOutline, IoCheckmarkCircle } from "react-icons/io5";
import { PRO_APP_URL } from "@/lib/links";

/**
 * "Join as a Pro" recruitment banner — ported from the mobile app's
 * `JoinAsProBanner` exactly: a solid teal card, white heading, three
 * checkmark benefits, a white pill "Apply now" CTA, and a briefcase icon at
 * the right. Shared between the home page and `/browse`.
 */
const BENEFITS = [
  "Growth your business with Cityfamilycare-CFC",
  "Increase your personal income up to ₹50k",
  "Work at your own available schedule",
] as const;

export function JoinAsPro() {
  return (
    // The Pro app, not the consumer's own /register — crosses origins, so a
    // plain <a> rather than next/link.
    <a
      href={PRO_APP_URL}
      className="mt-20 flex items-center gap-4 rounded-card bg-action p-6"
    >
      <div className="min-w-0 flex-1">
        <p className="text-title font-extrabold tracking-tight text-on-action">
          Join as a Pro
        </p>

        <ul className="mt-2 space-y-1">
          {BENEFITS.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2">
              <IoCheckmarkCircle
                className="mt-1 size-4 shrink-0 text-on-action"
                aria-hidden="true"
              />
              <span className="text-caption leading-relaxed text-on-action">
                {benefit}
              </span>
            </li>
          ))}
        </ul>

        <span className="mt-4 inline-flex items-center gap-1 rounded-pill bg-canvas px-4 py-2 text-caption font-bold text-action">
          Apply now
          <IoArrowForwardOutline className="size-3" aria-hidden="true" />
        </span>
      </div>

      <IoBriefcaseOutline
        className="size-12 shrink-0 text-on-action opacity-90"
        aria-hidden="true"
      />
    </a>
  );
}
