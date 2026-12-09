import {
  IoPricetagOutline,
  IoRibbonOutline,
  IoShieldCheckmarkOutline,
} from "react-icons/io5";
import { cn } from "@cfc/ui";
import { SectionHeader } from "./section-header";

/**
 * "Why CFC" — three trust pillars in a row, ported from the mobile app's
 * `WhyCfcSection` exactly: a tinted icon well (the icon itself always the
 * brand teal; only the well's background alternates teal/blue/teal), a bold
 * title, a muted caption, all centred. Shared between the home page and
 * `/browse`.
 */
const PILLARS = [
  {
    icon: IoShieldCheckmarkOutline,
    title: "Verified Pros",
    caption: "Background checked",
    tint: "teal",
  },
  {
    icon: IoRibbonOutline,
    title: "30-Day Warranty",
    caption: "On every professional service",
    tint: "blue",
  },
  {
    icon: IoPricetagOutline,
    title: "Upfront Pricing",
    caption: "No hidden charges",
    tint: "teal",
  },
] as const;

export function WhyCfc() {
  return (
    <section className="mt-8">
      <SectionHeader title="Why CFC" />
      <div className="flex gap-3">
        {PILLARS.map(({ icon: Icon, title, caption, tint }) => (
          <div key={title} className="flex flex-1 flex-col items-center">
            <span
              className={cn(
                "mb-2 flex size-tile items-center justify-center rounded-control text-action",
                tint === "blue" ? "bg-clock-subtle" : "bg-action-subtle",
              )}
            >
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <p className="line-clamp-2 text-center text-small font-bold text-ink">
              {title}
            </p>
            <p className="mt-1 line-clamp-2 text-center text-caption text-ink-muted">
              {caption}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
