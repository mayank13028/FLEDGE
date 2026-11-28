/**
 * Button
 * variant: "primary" | "secondary" | "ghost" | "cta" | "premium" | "outline-light"
 * size: "sm" | "md" | "lg"
 * loading: boolean
 * All other props forwarded to <button>
 */
import { clsx } from "clsx";

const BASE =
  "inline-flex items-center justify-center gap-2 font-medium rounded-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50 disabled:cursor-not-allowed select-none min-h-[44px] min-w-[44px]";

const VARIANTS = {
  primary:
    "bg-primary text-white hover:bg-primary-dark active:bg-primary-dark",
  secondary:
    "border border-border text-text bg-surface hover:bg-surface-muted active:bg-border-soft",
  ghost:
    "text-text hover:bg-surface-muted active:bg-border-soft",
  cta:
    "bg-cta text-ink border border-ink hover:bg-premium active:bg-premium",
  premium:
    "bg-premium text-ink border border-ink hover:bg-premium-tint active:bg-premium-tint",
  "outline-light":
    "border border-white/20 text-white bg-transparent hover:bg-white/10 active:bg-white/15 focus-visible:outline-white",
};

const SIZES = {
  sm: "px-3 py-1.5 text-sm min-h-[44px]",
  md: "px-4 py-2 text-sm",
  lg: "px-6 py-2.5 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  children,
  className,
  ...props
}) {
  return (
    <button
      disabled={disabled || loading}
      className={clsx(BASE, VARIANTS[variant], SIZES[size], className)}
      {...props}
    >
      {loading && (
        <svg
          className="animate-spin h-4 w-4 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle
            className="opacity-25"
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeWidth="4"
          />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
          />
        </svg>
      )}
      {children}
    </button>
  );
}
