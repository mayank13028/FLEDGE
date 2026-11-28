/**
 * Input — bare input element with consistent styling.
 * Field — label + Input + optional hint/error wrapper.
 */
import { cloneElement, useId } from "react";
import { clsx } from "clsx";

export function Input({ error, className, ...props }) {
  return (
    <input
      className={clsx(
        "w-full rounded-md border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted",
        "transition-colors focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:opacity-50 disabled:cursor-not-allowed",
        "min-h-[44px]",
        error
          ? "border-risk-text focus-visible:outline-risk-text"
          : "border-border hover:border-text-muted",
        className
      )}
      aria-invalid={error ? "true" : undefined}
      {...props}
    />
  );
}

/**
 * Field — wraps a form control with label, hint, and error.
 * Pass the Input (or any control) as children.
 * Field clones the child to inject id + aria-describedby + error.
 */
export function Field({ label, hint, error, children, className, required }) {
  const autoId = useId();
  const childId = children?.props?.id ?? autoId;
  const descId = hint || error ? `${autoId}-desc` : undefined;

  const child = children
    ? cloneElement(children, {
        id: childId,
        ...(descId ? { "aria-describedby": descId } : {}),
        error,
      })
    : null;

  return (
    <div className={clsx("flex flex-col gap-1", className)}>
      {label && (
        <label htmlFor={childId} className="text-sm font-medium text-text">
          {label}
          {required && (
            <span className="text-risk-text ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {child ?? children}
      {(hint || error) && (
        <p
          id={descId}
          className={clsx("text-xs", error ? "text-risk-text" : "text-text-muted")}
          role={error ? "alert" : undefined}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
