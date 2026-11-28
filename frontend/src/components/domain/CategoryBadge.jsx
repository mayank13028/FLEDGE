/**
 * CategoryBadge — displays startup category.
 * "Normal" badge: --accent fill + --ink text.
 * "Premium" badge: --premium border + --ink text.
 * category: "normal" | "premium"
 */
import { clsx } from "clsx";

const CONFIG = {
  normal: {
    label: "Normal",
    className: "bg-accent text-ink border border-ink/40",
  },
  premium: {
    label: "Premium",
    className: "bg-premium-tint text-ink border border-premium",
  },
};

export function CategoryBadge({ category, className }) {
  const cfg = CONFIG[category] ?? CONFIG.normal;
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium leading-none",
        cfg.className,
        className
      )}
      aria-label={`Category: ${cfg.label}`}
    >
      {category === "premium" && (
        <svg viewBox="0 0 12 12" width="10" height="10" fill="currentColor" aria-hidden="true">
          <path d="M6 1l1.545 3.13 3.455.503-2.5 2.437.59 3.44L6 8.883 2.91 10.51l.59-3.44L1 4.633l3.455-.503L6 1z" />
        </svg>
      )}
      {cfg.label}
    </span>
  );
}
