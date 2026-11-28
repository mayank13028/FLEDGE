import { clsx } from "clsx";

const TONE_VARS = {
  navy:    "var(--navy)",
  white:   "var(--surface)",
  muted:   "var(--surface-muted)",
  ai:      "var(--ai-bg)",
  cream:   "var(--premium-tint)",
  premium: "var(--ink)",
  cta:     "var(--cta)",
};

export function FeatherDivider({
  topTone = "navy",
  bottomTone = "white",
  flip = false,
  className,
}) {
  const topColor = TONE_VARS[topTone] ?? TONE_VARS.navy;
  const bottomColor = TONE_VARS[bottomTone] ?? TONE_VARS.white;

  return (
    <div
      aria-hidden="true"
      className={clsx("w-full overflow-hidden leading-none select-none", className)}
      style={{ backgroundColor: topColor }}
    >
      <svg
        viewBox="0 0 1440 48"
        preserveAspectRatio="none"
        className={clsx("block w-full h-7 sm:h-11", flip && "-scale-x-100")}
      >
        <path
          d="M0,48 L0,20 Q360,0 720,24 T1440,12 L1440,48 Z"
          fill={bottomColor}
        />
      </svg>
    </div>
  );
}
