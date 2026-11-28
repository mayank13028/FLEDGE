/**
 * Badge — inline label chip.
 * variant: "default" | "primary" | "success" | "risk" | "pending" | "ai" | "premium" | "normal"
 */
import { clsx } from "clsx";

const VARIANTS = {
  default:  "bg-surface-muted text-text border border-border",
  primary:  "bg-primary-tint text-primary border border-primary/30",
  success:  "bg-success-tint text-success-text border border-success-text/30",
  risk:     "bg-risk-tint text-risk-text border border-risk-text/30",
  pending:  "bg-surface-muted text-text-muted border border-border",
  ai:       "bg-ai-bg text-ink border border-ink/40",
  premium:  "bg-premium-tint text-ink border border-premium",
  normal:   "bg-accent text-ink border border-ink/40",
};

export function Badge({ variant = "default", className, children }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium leading-none",
        VARIANTS[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
