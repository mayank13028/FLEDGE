/**
 * Badge — inline label chip.
 * variant: "default" | "primary" | "success" | "risk" | "pending" | "ai" | "premium"
 */
import { clsx } from "clsx";

const VARIANTS = {
  default:  "bg-[#f0f3f2] text-text",
  primary:  "bg-[#e6f1f8] text-primary",
  success:  "bg-[#e6f8f5] text-[#008a76]",
  risk:     "bg-[#fdf0ef] text-risk",
  pending:  "bg-[#f5f5f4] text-[#6b7280]",
  ai:       "bg-ai-bg text-[#005f6b]",
  premium:  "bg-[#f7f1e8] text-[#9a7a44]",
};

export function Badge({ variant = "default", className, children }) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium leading-none",
        VARIANTS[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
