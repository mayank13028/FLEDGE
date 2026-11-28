import { clsx } from "clsx";

/**
 * Asymmetric wing-like curved divider between two tonal bands.
 *
 * Props:
 *   from / topTone    — colour of the band above  (token name: navy, navy-dark, primary-tint, white, muted, ai, cream, premium, cta)
 *   to   / bottomTone — colour of the band below
 *   flip              — mirrors horizontally (curve rises on left instead of right)
 *   className         — extra classes on the outer div
 *
 * The SVG fills with the BOTTOM band colour so the shape slides seamlessly
 * into the next section. Height is clamped 40–80 px; the outer div is painted
 * with the TOP colour so there is never a gap.
 */

const TONE_COLORS = {
  navy:          "var(--navy)",
  "navy-dark":   "var(--navy-dark)",
  "primary-tint":"var(--primary-tint)",
  white:         "var(--surface)",
  muted:         "var(--surface-muted)",
  ai:            "var(--ai-bg)",
  cream:         "var(--premium-tint)",
  premium:       "var(--ink)",
  cta:           "var(--cta)",
};

function resolve(tone) {
  return TONE_COLORS[tone] ?? "var(--surface)";
}

export function FeatherDivider({
  variant = "sweep",
  from,
  to,
  topTone,
  bottomTone,
  flip = false,
  className,
}) {
  const topColor    = resolve(from ?? topTone ?? "navy");
  const bottomColor = resolve(to  ?? bottomTone ?? "white");

  return (
    <div
      aria-hidden="true"
      data-variant={variant}
      className={clsx("relative z-10 w-full overflow-hidden leading-none select-none", className)}
      style={{
        backgroundColor: topColor,
        marginTop: "-1px",
        marginBottom: "-1px",
      }}
    >
      {/* viewBox 1440×80; wing curve: low on the left, high on the right */}
      <svg
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        style={{ display: "block", width: "100%", height: "clamp(40px, 5vw, 80px)" }}
        className={clsx(flip && "-scale-x-100")}
      >
        {/*
          Wing path:
            Start bottom-left (0,80), rise to left anchor (0,55),
            sweep with a long Bézier — low on left, high on right —
            ending at top-right corner (1440,10), drop to bottom-right (1440,80).
        */}
        <path
          d="M0,80 L0,55 C320,70 760,8 1440,10 L1440,80 Z"
          fill={bottomColor}
        />
      </svg>
    </div>
  );
}
