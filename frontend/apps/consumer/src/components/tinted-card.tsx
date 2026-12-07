import { cn } from "@cfc/ui";

/**
 * A card filled with a semantic wash instead of white-plus-border — mobile's
 * `Card variant="tinted"`. Used for notices and selected states (an applied
 * coupon, a pending quotation, a selected package) that want to read as
 * "highlighted", not as a plain content card.
 */
export function TintedCard({
  tone = "action",
  className,
  children,
}: {
  /** Which wash to fill with — matches the token names already in brand.css. */
  tone?: "action" | "clock" | "promo";
  className?: string | undefined;
  children: React.ReactNode;
}) {
  const toneClass = {
    action: "bg-action-subtle",
    clock: "bg-clock-subtle",
    promo: "bg-promo-subtle",
  }[tone];

  return (
    <div className={cn("rounded-card p-3", toneClass, className)}>
      {children}
    </div>
  );
}
