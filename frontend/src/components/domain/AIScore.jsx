/**
 * AIScore — displays the AI evaluation total score (0–100).
 * Shows score/100 and % as text, with a colour-coded bar.
 * Props: score (number), size ("sm"|"md")
 */
import { clsx } from "clsx";

function scoreColor(score) {
  if (score >= 70) return "bg-success-text";
  if (score >= 45) return "bg-ai-bg border-r border-ink";
  return "bg-border";
}

function scoreTextColor(score) {
  if (score >= 70) return "text-success-text";
  if (score >= 45) return "text-primary";
  return "text-text-muted";
}

export function AIScore({ score, size = "md", className }) {
  const pct = Math.min(100, Math.max(0, Math.round(score ?? 0)));
  const barColor = scoreColor(pct);
  const textColor = scoreTextColor(pct);

  return (
    <div
      className={clsx("flex flex-col gap-1.5", className)}
      role="meter"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`AI score: ${pct} out of 100`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <span
            className={clsx(
              "font-semibold tabular-nums",
              textColor,
              size === "sm" ? "text-lg" : "text-2xl"
            )}
          >
            {pct}
          </span>
          <span className="text-xs text-text-muted">/100</span>
        </div>
        <span className="text-xs font-medium text-text-muted tabular-nums">
          {pct}%
        </span>
      </div>
      {/* Bar */}
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-border-soft border border-border"
        aria-hidden="true"
      >
        <div
          className={clsx("h-full transition-[width] duration-500", barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
