import { clsx } from "clsx";

const TONES = {
  navy:          "bg-navy text-white",
  "navy-dark":   "bg-navy-dark text-white",
  "primary-tint":"bg-primary-tint text-text",
  white:         "bg-surface text-text",
  muted:         "bg-surface-muted text-text",
  ai:            "bg-ai-bg text-navy",
  cream:         "bg-premium-tint text-ink",
  premium:       "bg-ink text-white",
  cta:           "bg-cta text-ink",
};

export function Section({
  tone = "white",
  id,
  as: Tag = "section",
  className,
  innerClassName,
  children,
}) {
  return (
    <Tag id={id} className={clsx("w-full", TONES[tone] ?? TONES.white, className)}>
      <div className={clsx("mx-auto max-w-6xl px-4 sm:px-6", innerClassName)}>
        {children}
      </div>
    </Tag>
  );
}
