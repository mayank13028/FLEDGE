import { clsx } from "clsx";

export function Logo({ size = 36, withWordmark = true, reversed = false, className }) {
  const strokeMain = reversed ? "#ffffff" : "var(--primary)";

  return (
    <span
      className={clsx("inline-flex items-center gap-2.5 select-none", className)}
      aria-label="FLEDGE"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M14 42V12"
          stroke={strokeMain}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 26L31 21"
          stroke={strokeMain}
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 12L38 6"
          stroke="var(--premium)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {withWordmark && (
        <span
          aria-hidden="true"
          className={clsx(
            "font-medium tracking-wide text-base leading-none",
            reversed ? "text-white" : "text-primary"
          )}
        >
          FLEDGE
        </span>
      )}
    </span>
  );
}
