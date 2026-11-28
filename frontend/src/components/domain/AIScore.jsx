/**
 * AIScore — displays the AI evaluation total score (0–100).
 * Shows score/100, a colour-coded bar, and optional category.
 * Props: score (number), category ("normal"|"premium"), size ("sm"|"md")
 */
import { clsx } from "clsx";

function scoreColor(score) {
  if (score >= 70) return "bg-success";
  if (score >= 45) return "bg-ai";
  return "bg-pending";
}

function scoreTextColor(score) {
  if (score >= 70) return "text-[#008a76]";
  if (score >= 45) return "text-ai";
  return "text-pending";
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
      <div className="flex items-baseline gap-1.5">
        <span className={clsx("font-semibold tabular-nums", textColor, size === "sm" ? "text-lg" : "text-2xl")}>
          {pct}
        </span>
        <span className="text-xs text-pending">/100</span>
      </div>
      {/* Bar */}
      <div className="h-1.5 w-full rounded-full bg-[#edf0ef]" aria-hidden="true">
        <div
          className={clsx("h-full rounded-full transition-[width] duration-500", barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
