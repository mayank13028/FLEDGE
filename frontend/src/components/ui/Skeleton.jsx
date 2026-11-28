/**
 * Skeleton — animated placeholder for loading states.
 * Use width/height classes via className.
 */
import { clsx } from "clsx";

export function Skeleton({ className, ...props }) {
  return (
    <div
      className={clsx(
        "animate-pulse rounded-md bg-border-soft",
        className
      )}
      aria-hidden="true"
      {...props}
    />
  );
}

/** SkeletonText — a stack of text-line skeletons */
export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={clsx("flex flex-col gap-2", className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={clsx("h-4", i === lines - 1 ? "w-3/5" : "w-full")}
        />
      ))}
    </div>
  );
}
