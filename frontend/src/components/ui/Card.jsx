/**
 * Card — elevated surface container.
 * Variants: "default" (border), "flat" (no border/shadow), "premium" (gold accent border).
 */
import { clsx } from "clsx";

export function Card({ variant = "default", className, children, ...props }) {
  return (
    <div
      className={clsx(
        "rounded-xl bg-surface",
        variant === "default" && "border border-border shadow-[0_1px_4px_0_rgba(52,69,76,0.08)]",
        variant === "flat" && "",
        variant === "premium" && "border border-premium shadow-[0_1px_4px_0_rgba(197,165,110,0.18)]",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
