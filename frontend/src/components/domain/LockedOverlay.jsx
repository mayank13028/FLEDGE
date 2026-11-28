/**
 * LockedOverlay — blurred Premium startup card overlay.
 * --premium-slate overlay over blurred content; centred --ink panel,
 * white heading, --premium button with --ink label.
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
      {/* Blurred content */}
      <div aria-hidden="true" className="select-none pointer-events-none blur-[2px]">
        {children}
      </div>

      {/* --premium-slate overlay */}
      <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-premium-slate/85 backdrop-blur-md p-4">
        {/* Centred --ink panel */}
        <div className="flex w-full max-w-xs flex-col items-center gap-3 rounded-xl bg-ink border border-premium/60 px-5 py-5 text-center shadow-md">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-premium-tint border border-premium px-2.5 py-0.5 text-xs font-medium text-ink">
            <Lock size={11} aria-hidden="true" />
            Premium startup
          </span>

          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-white leading-snug">
              {tagline ?? "Startup seeking investment"}
            </p>
            <p className="text-xs text-premium-tint">
              {[sector, stage, askRange ? ASK_LABELS[askRange] : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>

          <button
            type="button"
            onClick={onUpgrade}
            className="mt-1 inline-flex items-center justify-center min-h-[44px] w-full rounded-md bg-premium border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-premium-tint transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Upgrade to Premium
          </button>
        </div>
      </div>
    </div>
  );
}
