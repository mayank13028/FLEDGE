/**
 * Card — elevated surface container.
 * Variants: "default" (border), "flat" (no border/shadow), "premium" (premium border + ink text).
 */
import { clsx } from "clsx";

export function Card({ variant = "default", className, children, ...props }) {
  return (
    <div
      className={clsx(
        "rounded-xl bg-surface",
        variant === "default" && "border border-border shadow-xs",
        variant === "flat" && "",
        variant === "premium" && "border border-premium text-ink shadow-xs",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
