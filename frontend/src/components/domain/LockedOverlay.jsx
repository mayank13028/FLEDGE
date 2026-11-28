/**
 * LockedOverlay — blurred Premium startup card overlay.
 * Wraps any content with a blur + upgrade CTA.
 *
 * Props:
 *   locked: boolean — when false, renders children as-is.
 *   onUpgrade: fn — called when the CTA button is clicked.
 *   askRange: "under_10_lakh" | "10_lakh_to_1_crore" | "1_crore_and_above"
 *   tagline: string (backend sends "Startup seeking investment")
 *   stage: string
 *   sector: string
 */
import { clsx } from "clsx";
import { Lock } from "lucide-react";

const ASK_LABELS = {
  under_10_lakh:        "< ₹10 L",
  "10_lakh_to_1_crore": "₹10 L – ₹1 Cr",
  "1_crore_and_above":  "> ₹1 Cr",
};

export function LockedOverlay({
  locked,
  children,
  onUpgrade,
  askRange,
  tagline,
  sector,
  stage,
  className,
}) {
  if (!locked) return children ?? null;

  return (
    <div className={clsx("relative overflow-hidden rounded-xl", className)}>
      {/* Blurred peek — render a placeholder card shape behind the overlay */}
      <div aria-hidden="true" className="select-none pointer-events-none">
        {children}
      </div>

      {/* Overlay */}
      <div
        className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-xl px-6 text-center"
        style={{ backdropFilter: "blur(12px)", backgroundColor: "rgba(18,53,78,0.72)" }}
      >
        {/* Premium badge */}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-premium/20 border border-premium/40 px-3 py-1 text-xs font-medium text-premium">
          <Lock size={11} aria-hidden="true" />
          Premium startup
        </span>

        {/* Teaser metadata */}
        <div className="flex flex-col gap-0.5">
          <p className="text-sm text-white/90 font-medium leading-snug max-w-[18ch]">
            {tagline ?? "Startup seeking investment"}
          </p>
          <p className="text-xs text-white/55 mt-1">
            {[sector, stage, askRange ? ASK_LABELS[askRange] : null]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        {/* CTA */}
        <button
          onClick={onUpgrade}
          className={clsx(
            "mt-1 rounded-md bg-premium px-4 py-2 text-sm font-medium text-[#12354e]",
            "hover:bg-[#d4b47c] active:bg-[#b8954f]",
            "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-premium",
            "min-h-[44px]",
            "transition-colors"
          )}
        >
          Upgrade to Premium
        </button>
      </div>
    </div>
  );
}
