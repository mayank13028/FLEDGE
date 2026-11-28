/**
 * ProgressBar — accessible progress indicator that always shows % as text.
 * Light brand fills include a 1px ink/text border so they are never the only boundary on white.
 */
import { clsx } from "clsx";

const FILL_VARIANTS = {
  primary: "bg-primary",
  ai:      "bg-ai-bg border-r border-ink",
  success: "bg-success-text",
  premium: "bg-premium border-r border-ink",
};

export function ProgressBar({
  value = 0,
  label,
  tone = "primary",
  className,
}) {
  const pct = Math.min(100, Math.max(0, Math.round(value)));

  return (
    <div className={clsx("flex flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        {label ? (
          <span className="font-medium text-text">{label}</span>
        ) : (
          <span className="sr-only">Progress</span>
        )}
        <span className="font-semibold text-text tabular-nums">{pct}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ? `${label}: ${pct}%` : `${pct}%`}
        className="h-2 w-full overflow-hidden rounded-full bg-border-soft border border-border"
      >
        <div
          className={clsx(
            "h-full transition-[width] duration-300",
            FILL_VARIANTS[tone] ?? FILL_VARIANTS.primary
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
